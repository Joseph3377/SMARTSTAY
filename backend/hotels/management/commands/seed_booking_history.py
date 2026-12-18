from __future__ import annotations

import calendar
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from hotels.models import Booking, Room


class Command(BaseCommand):
    help = "Seed the last 12 months of historical booking records for selected users."

    def add_arguments(self, parser):
        parser.add_argument(
            "--all-users",
            action="store_true",
            help="Seed booking history for every non-staff, non-superuser account instead of only users with zero bookings.",
        )
        parser.add_argument(
            "--bookings-per-user",
            type=int,
            default=12,
            help="Number of monthly history entries to create per selected user.",
        )

    @staticmethod
    def _shift_months(value, months):
        month_index = value.month - 1 + months
        year = value.year + month_index // 12
        month = month_index % 12 + 1
        day = min(value.day, calendar.monthrange(year, month)[1])
        return value.replace(year=year, month=month, day=day)

    def handle(self, *args, **options):
        months_of_history = max(1, options["bookings_per_user"])
        include_all_users = options["all_users"]

        rooms = list(Room.objects.select_related("room_type").order_by("room_number"))
        if not rooms:
            self.stderr.write(self.style.ERROR("No rooms found. Create rooms before seeding booking history."))
            return

        if include_all_users:
            users = User.objects.filter(is_staff=False, is_superuser=False).order_by("username")
        else:
            users = [
                user
                for user in User.objects.filter(is_staff=False, is_superuser=False).order_by("username")
                if Booking.objects.filter(user=user).count() == 0
            ]

        if not users:
            self.stdout.write(self.style.SUCCESS("No eligible users need booking history seeding."))
            return

        created_count = 0
        created_revenue = Decimal("0.00")
        now = timezone.now()
        month_anchor = now.replace(day=1, hour=10, minute=0, second=0, microsecond=0)
        if now.day < 20:
            month_anchor = self._shift_months(month_anchor, -1)

        with transaction.atomic():
            for user_index, user in enumerate(users):
                existing_count = Booking.objects.filter(user=user).count()
                if existing_count and not include_all_users:
                    continue

                user_label = (user.get_full_name() or user.username.replace("_", " ").title()).strip()

                for booking_index in range(months_of_history):
                    month_start = self._shift_months(month_anchor, -booking_index)
                    days_in_month = calendar.monthrange(month_start.year, month_start.month)[1]
                    created_day = min(5 + ((user_index + booking_index) % 8), days_in_month)
                    created_at = month_start.replace(
                        day=created_day,
                        hour=10 + (booking_index % 5),
                        minute=15,
                        second=0,
                        microsecond=0,
                    )
                    room = rooms[(user_index + booking_index) % len(rooms)]
                    nights = 2 + (booking_index % 3)
                    check_in = (created_at + timedelta(days=5 + (booking_index % 4))).date()
                    check_out = check_in + timedelta(days=nights)
                    status = "Completed"
                    payment_status = "paid"
                    nightly_rate = Decimal(str(room.current_price or room.room_type.base_price or Decimal("0.00")))
                    total_price = (nightly_rate * nights).quantize(Decimal("0.01"))

                    booking = Booking.objects.create(
                        user=user,
                        room=room,
                        check_in=check_in,
                        check_out=check_out,
                        total_price=total_price,
                        guest_name=user_label,
                        phone_number=f"01{user.id:02d}{booking_index + 1000000:07d}"[:20],
                        status=status,
                        payment_status=payment_status,
                    )
                    Booking.objects.filter(pk=booking.pk).update(created_at=created_at)
                    created_count += 1
                    created_revenue += total_price

                self.stdout.write(
                    f"Seeded booking history for {user.username} ({months_of_history} records across the last 12 months)"
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"Created {created_count} booking history records totaling RM {created_revenue:.2f}."
            )
        )
