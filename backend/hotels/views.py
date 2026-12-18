import csv
import logging
import re
from datetime import datetime, date, timedelta

import stripe
from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db.models import Count, Sum, Avg
from django.db import transaction
from django.db.models.functions import TruncMonth
from django.http import HttpResponse
from django.utils import timezone
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import csrf_exempt

from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .ai_logic import calculate_smart_pricing, get_pricing_explanation
from .emails import send_booking_confirmation, send_booking_modified_email, send_cancellation_email
from .models import Amenity, Booking, Feedback, PriceHistory, Review, Room, RoomImage, RoomType
from .serializers import (
    AdminBookingSerializer,
    BookingSerializer,
    ReviewSerializer,
    RoomImageSerializer,
    RoomSerializer,
    UserBookingSerializer,
)

stripe.api_key = settings.STRIPE_SECRET_KEY
logger = logging.getLogger(__name__)


def _parse_iso_date(raw_value, field_name):
    if not raw_value:
        raise ValueError(f'{field_name} is required.')
    try:
        return datetime.strptime(raw_value, '%Y-%m-%d').date()
    except ValueError as exc:
        raise ValueError(f'{field_name} must use YYYY-MM-DD format.') from exc


def _parse_guest_count(raw_value):
    if raw_value in (None, ''):
        return None
    try:
        guest_count = int(raw_value)
    except (TypeError, ValueError) as exc:
        raise ValueError('Guests must be a whole number.') from exc
    if guest_count < 1:
        raise ValueError('Guests must be at least 1.')
    return guest_count


def _validate_booking_range(check_in_date, check_out_date):
    if check_in_date < date.today():
        return 'Check-in date cannot be in the past.'
    if check_out_date <= check_in_date:
        return 'Check-out must be after check-in.'
    return None


def _room_overlap_exists(room, check_in_date, check_out_date):
    return Booking.objects.filter(
        room=room,
        check_in__lt=check_out_date,
        check_out__gt=check_in_date,
    ).exclude(payment_status='failed').exclude(status='Cancelled').exists()


def _calculate_booking_total(room, check_in_date, check_out_date):
    nights = (check_out_date - check_in_date).days
    nightly_rate = room.current_price if room.current_price is not None else room.room_type.base_price
    return nightly_rate * nights

def _calculate_booking_nights(check_in_date, check_out_date):
    return (check_out_date - check_in_date).days


# ─────────────────────────────────────────────────────────────
# ROOMS
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def available_rooms(request):
    check_in  = request.GET.get('check_in')
    check_out = request.GET.get('check_out')
    guests    = request.GET.get('guests')

    rooms = Room.objects.all()

    try:
        guest_count = _parse_guest_count(guests)
        if guest_count:
            rooms = rooms.filter(room_type__capacity__gte=guest_count)
    except ValueError as exc:
        return Response({'error': str(exc)}, status=400)

    if check_in and check_out:
        try:
            check_in_date = _parse_iso_date(check_in, 'Check-in date')
            check_out_date = _parse_iso_date(check_out, 'Check-out date')
        except ValueError as exc:
            return Response({'error': str(exc)}, status=400)

        rooms = rooms.exclude(
            id__in=Booking.objects.filter(
                check_in__lt=check_out_date,
                check_out__gt=check_in_date,
            ).exclude(payment_status='failed').exclude(status='Cancelled').values_list('room', flat=True)
        )

    serializer = RoomSerializer(rooms, many=True, context={'request': request})
    return Response(serializer.data)


# ─────────────────────────────────────────────────────────────
# PAYMENT — Step 1: create intent + pending booking
# ─────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_payment_intent(request):
    try:
        total_price  = request.data.get('total_price')
        room_id      = request.data.get('room_id')
        check_in     = request.data.get('check_in')
        check_out    = request.data.get('check_out')
        guest_name   = request.data.get('guest_name', '')
        phone_number = request.data.get('phone_number', '')
        ic_or_passport = request.data.get('ic_or_passport', '')

        check_in_date  = _parse_iso_date(check_in, 'Check-in date')
        check_out_date = _parse_iso_date(check_out, 'Check-out date')
        validation_error = _validate_booking_range(check_in_date, check_out_date)
        if validation_error:
            return Response({'error': validation_error}, status=400)

        room = Room.objects.get(id=room_id)
        if _room_overlap_exists(room, check_in_date, check_out_date):
            return Response(
                {'error': 'These dates have already been booked. Please select different dates.'},
                status=400,
            )

        amount_in_sen = int(float(total_price) * 100)
        intent = stripe.PaymentIntent.create(
            amount=amount_in_sen,
            currency='myr',
            metadata={
                'user_id':      request.user.id,
                'room_id':      room_id,
                'check_in':     check_in,
                'check_out':    check_out,
                'guest_name':   guest_name,
                'phone_number': phone_number,
                'ic_or_passport': ic_or_passport,
                'total_price':  total_price,
            },
        )

        # Create a PENDING booking to reserve the dates while user pays.
        # stripe_webhook upgrades this to Upcoming once payment succeeds.
        Booking.objects.create(
            user=request.user,
            room=room,
            check_in=check_in_date,
            check_out=check_out_date,
            total_price=total_price,
            guest_name=guest_name,
            phone_number=phone_number,
            ic_or_passport=ic_or_passport,
            status='Pending',
            payment_status='pending',
            stripe_payment_intent_id=intent.id,
        )

        return Response({'clientSecret': intent.client_secret})

    except ValueError as exc:
        return Response({'error': str(exc)}, status=400)
    except Room.DoesNotExist:
        return Response({'error': 'Room not found.'}, status=404)
    except Exception as e:
        return Response({'error': str(e)}, status=400)


# ─────────────────────────────────────────────────────────────
# PAYMENT — Step 2: Stripe webhook (payment confirmed)
# ─────────────────────────────────────────────────────────────

@csrf_exempt
@api_view(['POST'])
@permission_classes([AllowAny])
def stripe_webhook(request):
    """
    Stripe POSTs here after every payment event.
    Verifies the stripe-signature header, then:
      payment_intent.succeeded     → Pending → Upcoming + confirmation email
      payment_intent.payment_failed → booking Cancelled
    """
    payload    = request.body
    sig_header = request.META.get('HTTP_STRIPE_SIGNATURE', '')

    try:
        event = stripe.Webhook.construct_event(
            payload, sig_header, settings.STRIPE_WEBHOOK_SECRET,
        )
    except ValueError:
        return Response({'error': 'Invalid payload'}, status=400)
    except stripe.error.SignatureVerificationError:
        return Response({'error': 'Invalid signature'}, status=400)

    if event['type'] == 'payment_intent.succeeded':
        intent_id = event['data']['object']['id']
        try:
            booking = Booking.objects.get(stripe_payment_intent_id=intent_id)
            booking.status         = 'Upcoming'
            booking.payment_status = 'paid'
            booking.save()
            send_booking_confirmation(booking)
            try:
                calculate_smart_pricing()
            except Exception as e:
                logger.exception("[Webhook] Repricing error: %s", e)
            logger.info("[Webhook] Booking #%s confirmed - %s", booking.id, intent_id)
        except Booking.DoesNotExist:
            logger.warning("[Webhook] No booking found for PaymentIntent %s", intent_id)

    elif event['type'] == 'payment_intent.payment_failed':
        intent_id = event['data']['object']['id']
        try:
            booking = Booking.objects.get(stripe_payment_intent_id=intent_id)
            booking.status         = 'Cancelled'
            booking.payment_status = 'failed'
            booking.save()
            logger.info("[Webhook] Booking #%s cancelled - payment failed", booking.id)
        except Booking.DoesNotExist:
            logger.warning("[Webhook] Payment failed but no booking for %s", intent_id)

    return Response({'status': 'ok'})


# ─────────────────────────────────────────────────────────────
# BOOKINGS
# ─────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_booking(request):
    """
    Fallback / walk-in booking path (no Stripe).
    The primary flow is create_payment_intent → stripe_webhook.
    """
    room_id      = request.data.get('room')
    check_in     = request.data.get('check_in')
    check_out    = request.data.get('check_out')
    total_price  = request.data.get('total_price')
    guest_name   = request.data.get('guest_name')
    phone_number = request.data.get('phone_number')
    ic_or_passport = request.data.get('ic_or_passport')

    try:
        check_in_date  = _parse_iso_date(check_in, 'Check-in date')
        check_out_date = _parse_iso_date(check_out, 'Check-out date')
        validation_error = _validate_booking_range(check_in_date, check_out_date)
        if validation_error:
            return Response({'error': validation_error}, status=400)

        room = Room.objects.get(id=room_id)
        if _room_overlap_exists(room, check_in_date, check_out_date):
            return Response(
                {'error': 'This suite is already booked for these dates. Please select different dates.'},
                status=400,
            )

        booking = Booking.objects.create(
            user=request.user,
            room=room,
            check_in=check_in_date,
            check_out=check_out_date,
            total_price=total_price,
            guest_name=guest_name,
            phone_number=phone_number,
            ic_or_passport=ic_or_passport,
            status='Upcoming',
            payment_status='paid',
        )

        calculate_smart_pricing()
        send_booking_confirmation(booking)

        return Response({'message': 'Booking successful!'}, status=status.HTTP_201_CREATED)

    except ValueError as exc:
        return Response({'error': str(exc)}, status=400)
    except Room.DoesNotExist:
        return Response({'error': 'Room not found.'}, status=404)
    except Exception as e:
        return Response({'error': str(e)}, status=400)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_bookings(request):
    today = date.today()

    # On-the-fly: mark any past Upcoming/Checked-In bookings as Completed
    # (catches any that the nightly scheduler missed, e.g. during downtime)
    Booking.objects.filter(
        user=request.user,
        status__in=['Upcoming', 'Checked In'],
        check_out__lt=today,
    ).update(status='Completed')

    bookings   = Booking.objects.filter(user=request.user).order_by('-created_at')
    serializer = UserBookingSerializer(bookings, many=True)
    return Response(serializer.data)

@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def cancel_booking(request, pk):
    try:
        booking = Booking.objects.get(id=pk, user=request.user)

        if booking.check_in > date.today():
            booking.status = 'Cancelled'
            booking.save()

            # Repricing — one fewer booking changes occupancy signal
            calculate_smart_pricing()

            # Cancellation confirmation email
            send_cancellation_email(booking)

            return Response({'message': 'Booking cancelled successfully.'})
        else:
            return Response(
                {'error': 'You cannot cancel a booking on or after the check-in date.'},
                status=400,
            )

    except Booking.DoesNotExist:
        return Response({'error': 'Booking not found or unauthorized.'}, status=404)


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def modify_booking(request, pk):
    """
    Allow guests to reschedule a future Upcoming booking.
    Dates must remain valid, non-overlapping, and the total price is recalculated
    from the room's current nightly rate.
    """
    try:
        booking = Booking.objects.select_related('room', 'room__room_type').get(id=pk, user=request.user)
    except Booking.DoesNotExist:
        return Response({'error': 'Booking not found or unauthorized.'}, status=404)

    if booking.status != 'Upcoming':
        return Response({'error': 'Only upcoming bookings can be modified.'}, status=400)

    if booking.check_in <= date.today():
        return Response({'error': 'You can only modify a booking before the check-in date.'}, status=400)

    check_in = request.data.get('check_in')

    try:
        check_in_date = _parse_iso_date(check_in, 'Check-in date')
        original_nights = _calculate_booking_nights(booking.check_in, booking.check_out)
        check_out_date = check_in_date + timedelta(days=original_nights)
        validation_error = _validate_booking_range(check_in_date, check_out_date)
        if validation_error:
            return Response({'error': validation_error}, status=400)
    except ValueError as exc:
        return Response({'error': str(exc)}, status=400)

    with transaction.atomic():
        room = Room.objects.select_for_update().get(id=booking.room_id)
        overlapping_booking = Booking.objects.filter(
            room=room,
            check_in__lt=check_out_date,
            check_out__gt=check_in_date,
        ).exclude(id=booking.id).exclude(payment_status='failed').exclude(status='Cancelled').exists()

        if overlapping_booking:
            return Response(
                {'error': 'This suite has already been booked for the selected dates. Please choose different dates.'},
                status=400,
            )

        previous_check_in = booking.check_in
        previous_check_out = booking.check_out
        previous_total_price = booking.total_price
        booking.check_in = check_in_date
        booking.check_out = check_out_date
        booking.total_price = _calculate_booking_total(room, check_in_date, check_out_date)
        booking.save()

    calculate_smart_pricing()
    send_booking_modified_email(booking, previous_check_in, previous_check_out, previous_total_price)
    return Response({
        'message': 'Booking dates updated successfully.',
        'booking': UserBookingSerializer(booking).data,
    })


# ─────────────────────────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
def register_user(request):
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''
    email    = (request.data.get('email') or '').strip()

    email_regex = r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.com$'
    if not username:
        return Response({'error': 'Username is required.'}, status=400)
    if not re.match(email_regex, email):
        return Response({'error': 'Please enter a valid email ending in .com'}, status=400)
    if len(password) < 8:
        return Response({'error': 'Password must be at least 8 characters long.'}, status=400)
    if not any(c.isdigit() for c in password):
        return Response({'error': 'Password must contain at least one number.'}, status=400)
    if not any(c.isupper() for c in password):
        return Response({'error': 'Password must contain at least one uppercase letter.'}, status=400)
    if User.objects.filter(username=username).exists():
        return Response({'error': 'Username already exists'}, status=400)
    if User.objects.filter(email__iexact=email).exists():
        return Response({'error': 'Email already exists'}, status=400)

    user     = User.objects.create_user(username=username, password=password, email=email)
    token, _ = Token.objects.get_or_create(user=user)
    return Response({'token': token.key, 'username': user.username})


@api_view(['POST'])
@permission_classes([AllowAny])
def login_user(request):
    login_id = (request.data.get('username') or '').strip()
    password = request.data.get('password')
    if not login_id or not password:
        return Response({'error': 'Username/email and password are required.'}, status=400)

    if '@' in login_id:
        user_obj = User.objects.filter(email=login_id).first()
        user     = authenticate(username=user_obj.username, password=password) if user_obj else None
    else:
        user = authenticate(username=login_id, password=password)

    if user:
        token, _ = Token.objects.get_or_create(user=user)
        return Response({
            'token':        token.key,
            'username':     user.username,
            'is_staff':     user.is_staff,
            'is_superuser': user.is_superuser,
        })
    return Response({'error': 'Invalid Username/Email or Password'}, status=400)


@api_view(['POST'])
@permission_classes([AllowAny])
def forgot_password(request):
    email = (request.data.get('email') or '').strip()
    if not email:
        return Response({'error': 'Email is required.'}, status=400)
    try:
        user  = User.objects.get(email=email)
        token = default_token_generator.make_token(user)
        uid   = urlsafe_base64_encode(force_bytes(user.pk))
        reset_link = f"{settings.FRONTEND_BASE_URL}/?reset=true&uid={uid}&token={token}"
        send_mail(
            subject='SmartStay.AI - Password Reset Request',
            message=(
                f"Hello {user.username},\n\nClick the link below to reset your password:\n\n"
                f"{reset_link}\n\nIf you did not request this, ignore this email."
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        return Response({'message': 'Password reset link sent to your email.'})
    except User.DoesNotExist:
        return Response({'message': 'If that account exists, an email has been sent.'})


@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password_confirm(request, uidb64, token):
    try:
        uid  = urlsafe_base64_decode(uidb64).decode()
        user = User.objects.get(pk=uid)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        user = None

    if user is not None and default_token_generator.check_token(user, token):
        new_password = request.data.get('password') or ''
        if len(new_password) < 8:
            return Response({'error': 'Password must be at least 8 characters long.'}, status=400)
        user.set_password(new_password)
        user.save()
        return Response({'message': 'Password has been reset successfully!'})
    return Response({'error': 'Invalid or expired reset link.'}, status=400)


# ─────────────────────────────────────────────────────────────
# HOTEL STATS
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def hotel_stats(request):
    total_rooms = Room.objects.count()
    today       = date.today()
    occupied    = Booking.objects.filter(
        check_in__lte=today, check_out__gt=today
    ).values('room').distinct().count()
    occupancy_rate = (occupied / total_rooms * 100) if total_rooms else 0
    return Response({
        'total_rooms':    total_rooms,
        'occupied_rooms': occupied,
        'occupancy_rate': round(occupancy_rate, 1),
        'is_high_demand': occupancy_rate >= 70,
    })


# ─────────────────────────────────────────────────────────────
# REVIEWS
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def get_room_reviews(request, room_id):
    reviews    = Review.objects.filter(room_id=room_id).order_by('-created_at')
    serializer = ReviewSerializer(reviews, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def submit_review(request):
    room_id = request.data.get('room_id')
    rating  = request.data.get('rating')
    comment = request.data.get('comment')
    try:
        room      = Room.objects.get(id=room_id)
        completed = Booking.objects.filter(user=request.user, room=room, status='Completed').count()
        if completed == 0:
            return Response({'error': 'You can only review a room after completing your stay.'}, status=403)
        existing = Review.objects.filter(user=request.user, room=room).count()
        if existing >= completed:
            return Response({'error': f'You have already reviewed this room {existing} time(s).'}, status=400)
        Review.objects.create(user=request.user, room=room, rating=rating, comment=comment)
        return Response({'message': 'Review submitted successfully!'}, status=201)
    except Room.DoesNotExist:
        return Response({'error': 'Room not found.'}, status=404)


# ─────────────────────────────────────────────────────────────
# RECOMMENDATIONS
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_recommended_rooms(request):
    today    = date.today()
    occupied = Booking.objects.filter(
        check_in__lte=today, check_out__gt=today
    ).exclude(payment_status='failed').exclude(
        status__in=['Cancelled', 'cancelled']
    ).values_list('room', flat=True)

    available_rooms = Room.objects.filter(status='available').exclude(id__in=occupied)
    user_bookings = (
        Booking.objects
        .filter(user=request.user)
        .exclude(payment_status__in=['failed', 'unpaid'])
        .exclude(status__in=['Pending', 'pending', 'Cancelled', 'cancelled'])
    )

    if user_bookings.exists():
        fav = (
            user_bookings.values('room__room_type')
            .annotate(times_booked=Count('room__room_type'))
            .order_by('-times_booked').first()
        )
        recommended = list(available_rooms.filter(
            room_type_id=fav['room__room_type']
        )[:3])
        if len(recommended) < 3:
            picked_ids = [room.id for room in recommended]
            recommended += list(
                available_rooms
                .exclude(id__in=picked_ids)
                .order_by('-room_type__capacity', 'room_number')[:3 - len(recommended)]
            )
    else:
        recommended = available_rooms.order_by('-room_type__capacity', 'room_number')[:3]
    serializer = RoomSerializer(recommended, many=True, context={'request': request})
    return Response(serializer.data)


# ─────────────────────────────────────────────────────────────
# ADMIN — BOOKINGS
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_all_bookings(request):
    if not (request.user.is_superuser or request.user.is_staff):
        return Response({'error': 'Unauthorized'}, status=403)

    # On-the-fly: auto-complete any past Upcoming/Checked-In bookings
    today = date.today()
    Booking.objects.filter(
        status__in=['Upcoming', 'Checked In'],
        check_out__lt=today,
    ).update(status='Completed')

    bookings   = Booking.objects.select_related('room', 'room__room_type').all().order_by('check_in')
    serializer = AdminBookingSerializer(bookings, many=True)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def update_booking_status(request, pk):
    if not (request.user.is_superuser or request.user.is_staff):
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        booking    = Booking.objects.get(id=pk)
        new_status = request.data.get('status')
        if new_status not in ['Upcoming', 'Checked In', 'Completed']:
            return Response({'error': 'Invalid status'}, status=400)
        booking.status = new_status
        booking.save()
        if new_status == 'Completed':
            calculate_smart_pricing()
        return Response({'message': f'Booking status updated to {new_status}'})
    except Booking.DoesNotExist:
        return Response({'error': 'Booking not found'}, status=404)

# ─────────────────────────────────────────────────────────────
# ADMIN — ANALYTICS
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_admin_analytics(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized. Admins only.'}, status=403)

    now              = timezone.now()
    this_month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    last_month_start = (this_month_start - timezone.timedelta(days=1)).replace(day=1)

    total_revenue       = Booking.objects.aggregate(Sum('total_price'))['total_price__sum'] or 0
    total_bookings      = Booking.objects.count()
    revenue_this_month  = Booking.objects.filter(created_at__gte=this_month_start).aggregate(Sum('total_price'))['total_price__sum'] or 0
    revenue_last_month  = Booking.objects.filter(created_at__gte=last_month_start, created_at__lt=this_month_start).aggregate(Sum('total_price'))['total_price__sum'] or 0
    bookings_this_month = Booking.objects.filter(created_at__gte=this_month_start).count()

    popular_rooms = (
        Booking.objects.values('room__room_type__name')
        .annotate(total=Count('id')).order_by('-total')[:5]
    )
    # Use check_in (plain DateField) for reliable monthly grouping — no timezone issues
    twelve_months_ago = (now - timezone.timedelta(days=365)).date()
    monthly_data = (
        Booking.objects
        .filter(check_in__gte=twelve_months_ago)
        .annotate(month=TruncMonth('check_in'))
        .values('month')
        .annotate(revenue=Sum('total_price'), bookings=Count('id'))
        .order_by('month')
    )
    monthly_chart = [
        {'month': r['month'].strftime('%b %Y'), 'revenue': float(r['revenue'] or 0), 'bookings': r['bookings']}
        for r in monthly_data if r['month'] is not None
    ]
    return Response({
        'total_revenue':       total_revenue,
        'total_bookings':      total_bookings,
        'popular_rooms':       list(popular_rooms),
        'revenue_this_month':  revenue_this_month,
        'revenue_last_month':  revenue_last_month,
        'bookings_this_month': bookings_this_month,
        'monthly_chart':       monthly_chart,
    })


# ─────────────────────────────────────────────────────────────
# ADMIN — ROOMS
# ─────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_staff_account(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        data = request.data
        username = (data.get('username') or '').strip()
        email = (data.get('email') or '').strip()
        password = data.get('password') or ''
        if not username or not email or not password:
            return Response({'error': 'Username, email, and password are required.'}, status=400)
        if User.objects.filter(username__iexact=username).exists():
            return Response({'error': 'Username already exists.'}, status=400)
        if User.objects.filter(email__iexact=email).exists():
            return Response({'error': 'Email already exists.'}, status=400)
        if len(password) < 8:
            return Response({'error': 'Password must be at least 8 characters long.'}, status=400)
        user = User.objects.create_user(
            username=username, email=email, password=password
        )
        user.is_staff = True
        user.save()
        return Response({'message': f"Staff account '{user.username}' created successfully!"})
    except Exception as e:
        return Response({'error': str(e)}, status=400)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def create_hotel_room(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        raw_price = request.data.get('price') or request.POST.get('price') or 0
        raw_name  = request.data.get('name')  or request.POST.get('name')
        room_type, created = RoomType.objects.get_or_create(
            name=raw_name,
            defaults={
                'view_type':   request.data.get('view_type', '')   or request.POST.get('view_type', ''),
                'description': request.data.get('description', '') or request.POST.get('description', ''),
                'bed_type':    request.data.get('bed_type', '')    or request.POST.get('bed_type', ''),
                'capacity':    request.data.get('capacity', 1)     or request.POST.get('capacity', 1),
                'base_price':  raw_price,
            }
        )
        if not created and raw_price:
            room_type.base_price = raw_price
            room_type.save()
        room = Room.objects.create(
            room_number=request.data.get('room_number') or request.POST.get('room_number'),
            room_type=room_type,
            current_price=raw_price,
        )
        if 'image' in request.FILES:
            room.image = request.FILES['image']
            room._updating_pricing = True
            room.save()
        amenity_ids = request.data.getlist('amenity_ids[]') or request.data.getlist('amenity_ids')
        if amenity_ids:
            room.room_type.amenities.set(Amenity.objects.filter(id__in=amenity_ids))
        return Response({'message': f"Room {room.room_number} created successfully!"})
    except Exception as e:
        return Response({'error': str(e)}, status=400)


@api_view(['PUT', 'PATCH'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def update_hotel_room(request, pk):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        room      = Room.objects.get(pk=pk)
        raw_name  = request.data.get('name')  or request.POST.get('name')
        raw_price = request.data.get('price') or request.POST.get('price')
        if raw_name:
            rt = room.room_type
            rt.name        = raw_name
            rt.view_type   = request.data.get('view_type')   or request.POST.get('view_type',   rt.view_type)
            rt.description = request.data.get('description') or request.POST.get('description', rt.description)
            rt.bed_type    = request.data.get('bed_type')    or request.POST.get('bed_type',    rt.bed_type)
            rt.capacity    = request.data.get('capacity')    or request.POST.get('capacity',    rt.capacity)
            if raw_price:
                rt.base_price = raw_price
            rt.save()
            room.room_type = rt
        if raw_price:
            room.current_price = raw_price
        if 'image' in request.FILES:
            room.image = request.FILES['image']
        room._updating_pricing = True
        room.save()
        amenity_ids = request.data.getlist('amenity_ids[]') or request.data.getlist('amenity_ids')
        if amenity_ids:
            room.room_type.amenities.set(Amenity.objects.filter(id__in=amenity_ids))
        return Response({'message': f"Room {room.room_number} updated successfully!"})
    except Exception as e:
        return Response({'error': str(e)}, status=400)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_hotel_room(request, pk):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        room        = Room.objects.get(id=pk)
        room_number = room.room_number
        room.delete()
        return Response({'message': f"Room {room_number} deleted successfully!"})
    except Room.DoesNotExist:
        return Response({'error': 'Room not found'}, status=404)
    except Exception as e:
        return Response({'error': str(e)}, status=400)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_all_rooms_admin(request):
    if not (request.user.is_superuser or request.user.is_staff):
        return Response({'error': 'Unauthorized'}, status=403)
    status_filter = request.query_params.get('status')
    rooms = Room.objects.select_related('room_type').prefetch_related('reviews', 'room_type__amenities').all()
    if status_filter:
        rooms = rooms.filter(status=status_filter)
    data = []
    for r in rooms:
        review_ratings = [rev.rating for rev in r.reviews.all()]
        avg_rating = round(sum(review_ratings) / len(review_ratings), 1) if review_ratings else None
        rt = r.room_type
        data.append({
            'id': r.id,
            'room_number': r.room_number,
            # Return full room_type object so the Edit form can pre-populate all fields
            'room_type': {
                'id':          rt.id,
                'name':        rt.name,
                'view_type':   rt.view_type   or '',
                'description': rt.description or '',
                'bed_type':    rt.bed_type    or '',
                'capacity':    rt.capacity    or 1,
                'amenities': [
                    {'id': a.id, 'name': a.name, 'icon': a.icon}
                    for a in rt.amenities.all()
                ],
            },
            'status': r.status,
            'current_price': str(r.current_price),
            'image': r.image.url if r.image else None,
            'avg_rating': avg_rating,
            'review_count': len(review_ratings),
        })
    return Response(data)


@api_view(['PATCH'])
@permission_classes([IsAuthenticated])
def update_room_status(request, pk):
    if not (request.user.is_superuser or request.user.is_staff):
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        room       = Room.objects.get(id=pk)
        new_status = request.data.get('status')
        if new_status not in ['available', 'booked', 'maintenance']:
            return Response({'error': 'Invalid status'}, status=400)
        room._updating_pricing = True
        room.status = new_status
        room.save()
        return Response({'message': f'Room {room.room_number} status updated to {new_status}.'})
    except Room.DoesNotExist:
        return Response({'error': 'Room not found'}, status=404)


# ─────────────────────────────────────────────────────────────
# ADMIN — REVIEWS
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_all_reviews_admin(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    reviews = Review.objects.select_related('user', 'room').order_by('-created_at')
    data = [
        {
            'id': rev.id, 'username': rev.user.username,
            'room_number': rev.room.room_number, 'room_type': rev.room.room_type.name,
            'rating': rev.rating, 'comment': rev.comment,
            'created_at': rev.created_at.strftime('%d %b %Y'),
        }
        for rev in reviews
    ]
    return Response(data)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_review_admin(request, pk):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        Review.objects.get(id=pk).delete()
        return Response({'message': 'Review deleted.'})
    except Review.DoesNotExist:
        return Response({'error': 'Review not found'}, status=404)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_room_status_summary(request):
    if not (request.user.is_superuser or request.user.is_staff):
        return Response({'error': 'Unauthorized'}, status=403)
    total       = Room.objects.count()
    available   = Room.objects.filter(status='available').count()
    booked      = Room.objects.filter(status='booked').count()
    maintenance = Room.objects.filter(status='maintenance').count()
    return Response({
        'total': total, 'available': available,
        'booked': booked, 'maintenance': maintenance,
        'occupancy_pct': round(booked / total * 100, 1) if total else 0,
    })


# ─────────────────────────────────────────────────────────────
# CSV EXPORTS
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def export_bookings_csv(request):
    if not (request.user.is_superuser or request.user.is_staff):
        return Response({'error': 'Unauthorized'}, status=403)
    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = 'attachment; filename="smartstay_bookings.csv"'
    writer = csv.writer(response)
    writer.writerow(['Booking ID', 'Guest Name', 'Phone', 'Room Number', 'Room Type',
                     'Check-In', 'Check-Out', 'Nights', 'Total (RM)', 'Status', 'Booked On'])
    for b in Booking.objects.select_related('room', 'room__room_type', 'user').order_by('-created_at'):
        nights = (b.check_out - b.check_in).days
        writer.writerow([
            f'#{str(b.id).zfill(5)}', b.guest_name, b.phone_number,
            b.room.room_number, b.room.room_type.name,
            b.check_in.strftime('%d %b %Y'), b.check_out.strftime('%d %b %Y'),
            nights, b.total_price, b.status,
            b.created_at.strftime('%d %b %Y %H:%M') if b.created_at else '',
        ])
    return response


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def export_revenue_csv(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    response = HttpResponse(content_type='text/csv')
    response['Content-Disposition'] = 'attachment; filename="smartstay_revenue_summary.csv"'
    writer = csv.writer(response)
    writer.writerow(['Revenue Summary Report'])
    writer.writerow([f'Generated: {date.today().strftime("%d %b %Y")}'])
    writer.writerow([])
    writer.writerow(['Month', 'Bookings', 'Revenue (RM)', 'Avg per Booking (RM)'])
    monthly = (
        Booking.objects.annotate(month=TruncMonth('created_at'))
        .values('month').annotate(total_rev=Sum('total_price'), total_count=Count('id'))
        .order_by('-month')
    )
    for row in monthly:
        avg = round(float(row['total_rev'] or 0) / row['total_count'], 2) if row['total_count'] else 0
        writer.writerow([
            row['month'].strftime('%B %Y') if row['month'] else 'Unknown',
            row['total_count'], row['total_rev'] or 0, avg,
        ])
    writer.writerow([])
    writer.writerow(['Room Type', 'Total Bookings', 'Total Revenue (RM)'])
    for row in Booking.objects.values('room__room_type__name').annotate(
            total_rev=Sum('total_price'), total_count=Count('id')).order_by('-total_rev'):
        writer.writerow([row['room__room_type__name'] or 'Unknown', row['total_count'], row['total_rev'] or 0])
    total_rev      = Booking.objects.aggregate(Sum('total_price'))['total_price__sum'] or 0
    total_bookings = Booking.objects.count()
    completed      = Booking.objects.filter(status='Completed').count()
    avg_overall    = round(float(total_rev) / total_bookings, 2) if total_bookings else 0
    writer.writerow([])
    writer.writerow(['OVERALL SUMMARY'])
    writer.writerow(['Total Revenue (RM)', total_rev])
    writer.writerow(['Total Bookings', total_bookings])
    writer.writerow(['Completed Stays', completed])
    writer.writerow(['Average Booking Value (RM)', avg_overall])
    return response


# ─────────────────────────────────────────────────────────────
# AVAILABILITY CHECK
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([AllowAny])
def check_room_availability(request, room_id):
    check_in  = request.query_params.get('check_in')
    check_out = request.query_params.get('check_out')
    if not check_in or not check_out:
        return Response({'error': 'check_in and check_out are required.'}, status=400)
    try:
        check_in_date  = datetime.strptime(check_in,  '%Y-%m-%d').date()
        check_out_date = datetime.strptime(check_out, '%Y-%m-%d').date()
    except ValueError:
        return Response({'error': 'Invalid date format. Use YYYY-MM-DD.'}, status=400)
    if check_in_date < date.today():
        return Response({'available': False, 'reason': 'Check-in date is in the past.'})
    if check_out_date <= check_in_date:
        return Response({'available': False, 'reason': 'Check-out must be after check-in.'})
    try:
        room = Room.objects.get(id=room_id)
    except Room.DoesNotExist:
        return Response({'error': 'Room not found.'}, status=404)
    if room.status == 'maintenance':
        return Response({'available': False, 'reason': 'This room is currently under maintenance.'})
    conflicts = Booking.objects.filter(
        room=room, check_in__lt=check_out_date, check_out__gt=check_in_date,
    ).exclude(status='Cancelled').exclude(payment_status='failed')
    if conflicts.exists():
        blocked = [{'check_in': str(b.check_in), 'check_out': str(b.check_out)} for b in conflicts]
        return Response({
            'available': False,
            'reason': 'Room already booked for selected dates.',
            'blocked_ranges': blocked,
        })
    return Response({'available': True})


# ─────────────────────────────────────────────────────────────
# AI PRICING STATUS & TRIGGER
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_ai_pricing_status(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        explanation = get_pricing_explanation()
        try:
            import apscheduler  # noqa: F401
            explanation['scheduler_active'] = True
        except Exception:
            explanation['scheduler_active'] = False
        explanation['server_time'] = timezone.localtime(timezone.now()).strftime('%Y-%m-%d %H:%M:%S')
        return Response(explanation)
    except Exception as e:
        return Response({'error': str(e)}, status=500)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def trigger_ai_repricing(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        calculate_smart_pricing(force_retrain=True)
        explanation = get_pricing_explanation()
        return Response({'message': 'AI repricing complete.', **explanation})
    except Exception as e:
        return Response({'error': str(e)}, status=500)


# ─────────────────────────────────────────────────────────────
# STAFF MANAGEMENT
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def list_staff_accounts(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    staff = User.objects.filter(is_staff=True, is_superuser=False).values(
        'id', 'username', 'email', 'is_active', 'date_joined', 'last_login'
    )
    data = [
        {
            'id': s['id'], 'username': s['username'], 'email': s['email'],
            'is_active': s['is_active'],
            'date_joined': s['date_joined'].strftime('%d %b %Y') if s['date_joined'] else '—',
            'last_login':  s['last_login'].strftime('%d %b %Y, %I:%M %p') if s['last_login'] else 'Never',
        }
        for s in staff
    ]
    return Response(data)


@api_view(['PUT'])
@permission_classes([IsAuthenticated])
def edit_staff_account(request, pk):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        s = User.objects.get(id=pk, is_staff=True, is_superuser=False)
        if 'email' in request.data:
            s.email = request.data['email']
        if request.data.get('new_password'):
            s.set_password(request.data['new_password'])
        if 'is_active' in request.data:
            s.is_active = request.data['is_active']
        s.save()
        return Response({'message': f"Staff account '{s.username}' updated successfully!"})
    except User.DoesNotExist:
        return Response({'error': 'Staff account not found.'}, status=404)
    except Exception as e:
        return Response({'error': str(e)}, status=400)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_staff_account(request, pk):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        s        = User.objects.get(id=pk, is_staff=True, is_superuser=False)
        username = s.username
        s.delete()
        return Response({'message': f"Staff account '{username}' deleted."})
    except User.DoesNotExist:
        return Response({'error': 'Staff account not found.'}, status=404)


# ─────────────────────────────────────────────────────────────
# AMENITIES
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def list_amenities(request):
    if not request.user.is_staff:
        return Response({'error': 'Unauthorized'}, status=403)
    return Response([{'id': a.id, 'name': a.name, 'icon': a.icon}
                     for a in Amenity.objects.all().order_by('name')])


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def create_amenity(request):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    name = request.data.get('name', '').strip()
    icon = request.data.get('icon', '✨').strip()
    if not name:
        return Response({'error': 'Name is required.'}, status=400)
    if Amenity.objects.filter(name__iexact=name).exists():
        return Response({'error': 'Amenity already exists.'}, status=400)
    a = Amenity.objects.create(name=name, icon=icon)
    return Response({'id': a.id, 'name': a.name, 'icon': a.icon})


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_amenity(request, pk):
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        Amenity.objects.get(id=pk).delete()
        return Response({'message': 'Amenity deleted.'})
    except Amenity.DoesNotExist:
        return Response({'error': 'Not found.'}, status=404)


# ─────────────────────────────────────────────────────────────
# PRICE HISTORY
# ─────────────────────────────────────────────────────────────

@api_view(['GET'])
def room_price_history(request, room_id):
    history = PriceHistory.objects.filter(room_id=room_id).order_by('recorded_at').values('price', 'recorded_at')
    return Response([
        {'price': float(h['price']), 'date': h['recorded_at'].strftime('%d %b %H:%M')}
        for h in history
    ])


# ─────────────────────────────────────────────────────────────
# FEEDBACK
# ─────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([AllowAny])
def submit_feedback(request):
    data     = request.data
    name     = data.get('name', '').strip()
    email    = data.get('email', '').strip()
    category = data.get('category', 'general')
    message  = data.get('message', '').strip()
    rating   = data.get('rating')
    if not all([name, email, message, rating]):
        return Response({'error': 'Please fill in all fields.'}, status=400)
    try:
        rating = int(rating)
        if not 1 <= rating <= 5:
            raise ValueError
    except (ValueError, TypeError):
        return Response({'error': 'Rating must be between 1 and 5.'}, status=400)
    Feedback.objects.create(
        user=request.user if request.user.is_authenticated else None,
        name=name, email=email, category=category, message=message, rating=rating,
    )
    return Response({'message': 'Thank you for your feedback!'}, status=201)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_all_feedback(request):
    if not request.user.is_staff:
        return Response({'error': 'Unauthorized'}, status=403)
    return Response(list(Feedback.objects.order_by('-created_at').values(
        'id', 'name', 'email', 'category', 'rating', 'message', 'created_at'
    )))


# ─────────────────────────────────────────────────────────────
# USER PROFILE
# ─────────────────────────────────────────────────────────────
@api_view(['GET', 'PUT'])
@permission_classes([IsAuthenticated])
def user_profile(request):
    user = request.user
    if request.method == 'GET':
        return Response({
            'username':       user.username,
            'email':          user.email,
            'date_joined':    user.date_joined.strftime('%B %Y'),
            'total_bookings': Booking.objects.filter(user=user).count(),
    })
    data = request.data
    email_changed = False
    new_email = None
    if 'email' in data:
        new_email = str(data['email']).strip()
        if new_email != user.email:
            try:
                from django.core.validators import validate_email
                validate_email(new_email)
            except Exception:
                return Response({'error': 'Please provide a valid email address.'}, status=400)
            if User.objects.exclude(pk=user.pk).filter(email__iexact=new_email).exists():
                return Response({'error': 'That email is already in use.'}, status=400)
            email_changed = True

    new_password = data.get('new_password')
    password_changed = False

    if email_changed or new_password:
        current_password = data.get('current_password')
        if not current_password:
            return Response({'error': 'Current password is required to update your email or password.'}, status=400)
        if not user.check_password(current_password):
            return Response({'error': 'Current password is incorrect.'}, status=400)

        if new_password:
            if len(new_password) < 8:
                return Response({'error': 'New password must be at least 8 characters long.'}, status=400)
            if user.check_password(new_password):
                return Response({'error': 'New password cannot be the same as the current password.'}, status=400)
            user.set_password(new_password)
            password_changed = True

        if email_changed:
            user.email = new_email

        user.save()

        if password_changed:
            from rest_framework.authtoken.models import Token
            Token.objects.filter(user=user).delete()
            new_token = Token.objects.create(user=user)
            return Response({'message': 'Profile updated!', 'new_token': new_token.key})

        return Response({'message': 'Profile updated!'})

    user.save()
    return Response({'message': 'Profile updated!'})


# ─────────────────────────────────────────────────────────────
# BOOKING CONFIRMATION (no-webhook flow)
# ─────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def confirm_booking(request):
    """
    Called by React immediately after stripe.confirmCardPayment() succeeds.
    Verifies the PaymentIntent status directly with Stripe (no webhook needed),
    then upgrades the Pending booking to Upcoming and sends the confirmation email.

    This replaces the webhook flow for local development where the Stripe CLI
    is not running. Safe for production too — Stripe is the source of truth.
    """
    payment_intent_id = request.data.get('payment_intent_id')

    if not payment_intent_id:
        return Response({'error': 'payment_intent_id is required.'}, status=400)

    try:
        # Verify directly with Stripe — never trust the client alone
        intent = stripe.PaymentIntent.retrieve(payment_intent_id)

        if intent.status != 'succeeded':
            return Response(
                {'error': f'Payment not completed. Status: {intent.status}'},
                status=400
            )

        # Find the Pending booking created by create_payment_intent
        try:
            booking = Booking.objects.get(
                stripe_payment_intent_id=payment_intent_id,
                user=request.user,
            )
        except Booking.DoesNotExist:
            return Response({'error': 'Booking not found for this payment.'}, status=404)

        if booking.status == 'Upcoming':
            # Already confirmed (e.g. webhook fired first) — idempotent, just succeed
            return Response({'message': 'Booking already confirmed.'})

        if booking.status == 'Cancelled':
            return Response({'error': 'This booking was cancelled.'}, status=400)

        # Upgrade Pending → Upcoming
        booking.status         = 'Upcoming'
        booking.payment_status = 'paid'
        booking.save()

        # Send confirmation email
        send_booking_confirmation(booking)

        # LSTM repricing
        try:
            calculate_smart_pricing()
        except Exception as e:
            logger.exception("[Confirm] Repricing error: %s", e)

        return Response({'message': 'Booking confirmed successfully!'})

    except stripe.error.StripeError as e:
        return Response({'error': f'Stripe error: {str(e)}'}, status=400)
    except Exception as e:
        return Response({'error': str(e)}, status=400)


# ─────────────────────────────────────────────────────────────
# ROOM IMAGES  (multi-image gallery)
# ─────────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def upload_room_images(request, room_id):
    """Upload one or more images for a room (superuser only)."""
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        room = Room.objects.get(pk=room_id)
    except Room.DoesNotExist:
        return Response({'error': 'Room not found'}, status=404)

    files = request.FILES.getlist('images')
    if not files:
        return Response({'error': 'No images provided.'}, status=400)

    created = []
    for idx, f in enumerate(files):
        img = RoomImage.objects.create(
            room    = room,
            image   = f,
            caption = request.data.get('caption', ''),
            order   = RoomImage.objects.filter(room=room).count(),
        )
        created.append(RoomImageSerializer(img, context={'request': request}).data)

    return Response({'uploaded': created}, status=201)


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def delete_room_image(request, image_id):
    """Delete a single RoomImage by its id (superuser only)."""
    if not request.user.is_superuser:
        return Response({'error': 'Unauthorized'}, status=403)
    try:
        img = RoomImage.objects.get(pk=image_id)
        img.image.delete(save=False)   # remove file from disk too
        img.delete()
        return Response({'message': 'Image deleted.'})
    except RoomImage.DoesNotExist:
        return Response({'error': 'Image not found'}, status=404)


@api_view(['GET'])
@permission_classes([AllowAny])
def get_room_images(request, room_id):
    """Return all images for a room."""
    images = RoomImage.objects.filter(room_id=room_id)
    serializer = RoomImageSerializer(images, many=True, context={'request': request})
    return Response(serializer.data)