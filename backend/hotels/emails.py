"""
SmartStay.AI — Email Templates
================================
All transactional emails in one place.

Functions:
  send_cancellation_email(booking)  — called by cancel_booking view
  send_checkin_reminder(booking)    — called nightly by the scheduler
  send_booking_confirmation(booking) — called by stripe webhook

Import in views.py:
  from .emails import send_cancellation_email, send_checkin_reminder, send_booking_confirmation
"""

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
import logging

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────
# Shared helpers
# ─────────────────────────────────────────────────────────────

def _base_header(title, subtitle, badge_color="#3b82f6", icon="🏨"):
    return f"""
    <tr>
      <td style="background:linear-gradient(135deg,#0f172a 0%,#1e3a5f 100%);
                 padding:36px 40px;text-align:center;">
        <div style="font-size:26px;font-weight:900;color:#ffffff;letter-spacing:-1px;">
          SMARTSTAY<span style="color:#3b82f6;">.AI</span>
        </div>
        <div style="margin-top:18px;font-size:44px;">{icon}</div>
        <div style="margin-top:10px;font-size:22px;font-weight:800;color:#ffffff;">{title}</div>
        <div style="margin-top:6px;color:#94a3b8;font-size:14px;">{subtitle}</div>
      </td>
    </tr>"""


def _detail_card(label, value, bg="#f8fafc", border="#e2e8f0", label_color="#94a3b8"):
    return f"""
    <div style="background:{bg};border-radius:10px;padding:14px 16px;
                border:1px solid {border};margin-bottom:12px;">
      <div style="font-size:10px;font-weight:700;color:{label_color};
                  text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;">{label}</div>
      <div style="font-size:14px;font-weight:700;color:#0f172a;">{value}</div>
    </div>"""


def _base_footer():
    return """
    <tr>
      <td style="background:#f8fafc;padding:24px 40px;text-align:center;
                 border-top:1px solid #e2e8f0;">
        <div style="font-size:13px;color:#64748b;line-height:1.8;">
          Questions? Reply to this email or call <strong>+60 12-345 6789</strong><br/>
          📍 Malacca, Malaysia &nbsp;·&nbsp; ✉️ smartai@gmail.com
        </div>
        <div style="margin-top:14px;font-size:11px;color:#94a3b8;">
          © 2026 SmartStay.AI — Powered by AI Dynamic Pricing 🤖
        </div>
      </td>
    </tr>"""


def _wrap_html(inner_rows):
    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:40px 0;">
    <tr><td align="center">
    <table width="580" cellpadding="0" cellspacing="0"
           style="background:#ffffff;border-radius:16px;overflow:hidden;
                  box-shadow:0 4px 24px rgba(0,0,0,0.08);">
      {inner_rows}
    </table>
    </td></tr>
  </table>
</body>
</html>"""


def _send(subject, text_body, html_body, to_email):
    try:
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[to_email],
        )
        msg.attach_alternative(html_body, "text/html")
        msg.send(fail_silently=False)
        logger.info("[Email] Sent '%s' -> %s", subject, to_email)
    except Exception as e:
        logger.exception("[Email] Failed to send '%s' -> %s: %s", subject, to_email, e)


# ─────────────────────────────────────────────────────────────
# 1. Booking Confirmation
# ─────────────────────────────────────────────────────────────

def send_booking_confirmation(booking):
    """Sent immediately after Stripe webhook confirms payment."""
    room           = booking.room
    guest_name     = booking.guest_name
    check_in_date  = booking.check_in
    check_out_date = booking.check_out
    total_price    = booking.total_price
    nights         = (check_out_date - check_in_date).days
    booking_id     = str(booking.id).zfill(5)

    subject   = f"Booking Confirmed — SmartStay.AI #{booking_id}"
    text_body = (
        f"Dear {guest_name},\n\nYour booking is confirmed!\n\n"
        f"  Booking ID : #{booking_id}\n"
        f"  Room       : {room.room_number} — {room.room_type.name}\n"
        f"  Check-in   : {check_in_date.strftime('%A, %d %B %Y')}\n"
        f"  Check-out  : {check_out_date.strftime('%A, %d %B %Y')}\n"
        f"  Duration   : {nights} night{'s' if nights != 1 else ''}\n"
        f"  Total Paid : RM {total_price}\n\n"
        f"Check-in: 3:00 PM  |  Check-out: 12:00 PM\n"
        f"Please bring a valid IC or passport.\n\n"
        f"Safe travels,\nThe SmartStay.AI Team"
    )

    rows = _base_header(
        "Booking Confirmed! ✓",
        "Your payment was successful. Have a wonderful stay.",
        icon="✅"
    )
    rows += f"""
    <tr>
      <td style="background:#eff6ff;padding:20px 40px;border-bottom:1px solid #e2e8f0;">
        <div style="font-size:17px;font-weight:800;color:#0f172a;">{room.room_type.name}</div>
        <div style="font-size:13px;color:#64748b;margin-top:2px;">
          Room {room.room_number} &nbsp;·&nbsp; {room.room_type.view_type or 'City View'}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 40px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="50%" style="padding-right:8px;vertical-align:top;">
              {_detail_card('📅 Check-In', check_in_date.strftime('%A, %d %B %Y'), '#f0fdf4', '#bbf7d0', '#16a34a')}
              {_detail_card('🌙 Duration', f"{nights} Night{'s' if nights != 1 else ''}")}
            </td>
            <td width="50%" style="padding-left:8px;vertical-align:top;">
              {_detail_card('🏁 Check-Out', check_out_date.strftime('%A, %d %B %Y'), '#fff7ed', '#fed7aa', '#ea580c')}
              {_detail_card('💳 Total Paid', f'RM {total_price}')}
            </td>
          </tr>
        </table>
        <div style="background:#0f172a;border-radius:12px;padding:18px 22px;margin-top:8px;
                    display:flex;justify-content:space-between;">
          <div>
            <div style="color:#94a3b8;font-size:11px;margin-bottom:4px;">Booking Reference</div>
            <div style="color:#ffffff;font-size:20px;font-weight:900;">SS-{booking_id}</div>
          </div>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:0 40px 28px;">
        <div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;
                    padding:14px 18px;font-size:13px;color:#92400e;line-height:1.8;">
          <strong>📋 What to bring:</strong> Valid IC or passport at check-in.<br/>
          <strong>⏰ Check-in:</strong> 3:00 PM &nbsp;·&nbsp; <strong>Check-out:</strong> 12:00 PM
        </div>
      </td>
    </tr>"""
    rows += _base_footer()

    _send(subject, text_body, _wrap_html(rows), booking.user.email)


# ─────────────────────────────────────────────────────────────
# 2. Cancellation Confirmation
# ─────────────────────────────────────────────────────────────

def send_cancellation_email(booking):
    """
    Sent immediately when a guest cancels a booking via cancel_booking view.
    Confirms the cancellation, shows what was cancelled, and invites re-booking.
    """
    room           = booking.room
    guest_name     = booking.guest_name
    check_in_date  = booking.check_in
    check_out_date = booking.check_out
    total_price    = booking.total_price
    nights         = (check_out_date - check_in_date).days
    booking_id     = str(booking.id).zfill(5)

    subject   = f"Booking Cancelled — SmartStay.AI #{booking_id}"
    text_body = (
        f"Dear {guest_name},\n\n"
        f"Your booking has been successfully cancelled.\n\n"
        f"  Booking ID : #{booking_id}\n"
        f"  Room       : {room.room_number} — {room.room_type.name}\n"
        f"  Check-in   : {check_in_date.strftime('%A, %d %B %Y')}\n"
        f"  Check-out  : {check_out_date.strftime('%A, %d %B %Y')}\n"
        f"  Duration   : {nights} night{'s' if nights != 1 else ''}\n"
        f"  Amount     : RM {total_price}\n\n"
        f"Refund Policy:\n"
        f"  Cancellations made more than 48 hours before check-in\n"
        f"  are eligible for a full refund within 5–10 business days.\n\n"
        f"We hope to welcome you again soon.\n\n"
        f"The SmartStay.AI Team"
    )

    rows = _base_header(
        "Booking Cancelled",
        "Your booking has been successfully cancelled.",
        icon="❌"
    )
    rows += f"""
    <tr>
      <td style="padding:28px 40px 0;">
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;
                    padding:18px 22px;margin-bottom:20px;">
          <div style="font-size:12px;font-weight:700;color:#dc2626;text-transform:uppercase;
                      letter-spacing:1px;margin-bottom:6px;">Cancelled Booking</div>
          <div style="font-size:17px;font-weight:800;color:#0f172a;">{room.room_type.name}</div>
          <div style="font-size:13px;color:#64748b;margin-top:2px;">
            Room {room.room_number} &nbsp;·&nbsp; REF: SS-{booking_id}
          </div>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:0 40px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="50%" style="padding-right:8px;vertical-align:top;">
              {_detail_card('📅 Check-In Was', check_in_date.strftime('%d %b %Y'))}
              {_detail_card('🌙 Duration', f"{nights} Night{'s' if nights != 1 else ''}")}
            </td>
            <td width="50%" style="padding-left:8px;vertical-align:top;">
              {_detail_card('🏁 Check-Out Was', check_out_date.strftime('%d %b %Y'))}
              {_detail_card('💸 Amount', f'RM {total_price}')}
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:20px 40px;">
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;
                    padding:16px 20px;font-size:13px;color:#15803d;line-height:1.8;">
          <strong>💚 Refund Policy</strong><br/>
          Cancellations made <strong>more than 48 hours</strong> before check-in are eligible
          for a <strong>full refund</strong> within 5–10 business days to your original
          payment method.<br/><br/>
          For refund enquiries, reply to this email or call <strong>+60 12-345 6789</strong>.
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:0 40px 28px;text-align:center;">
        <div style="font-size:14px;color:#64748b;margin-bottom:14px;">
          Changed your mind? Rooms are still available.
        </div>
        <a href="http://127.0.0.1:5173"
           style="display:inline-block;background:linear-gradient(135deg,#0f172a,#1e3a5f);
                  color:#ffffff;text-decoration:none;padding:13px 32px;border-radius:10px;
                  font-size:14px;font-weight:700;letter-spacing:0.5px;">
          Browse Available Rooms →
        </a>
      </td>
    </tr>"""
    rows += _base_footer()

    _send(subject, text_body, _wrap_html(rows), booking.user.email)


# ─────────────────────────────────────────────────────────────
# 3. 24-Hour Check-In Reminder
# ─────────────────────────────────────────────────────────────

def send_booking_modified_email(booking, previous_check_in, previous_check_out, previous_total_price):
    """Sent when a guest successfully reschedules an upcoming booking."""
    room = booking.room
    guest_name = booking.guest_name
    booking_id = str(booking.id).zfill(5)
    old_nights = (previous_check_out - previous_check_in).days
    new_nights = (booking.check_out - booking.check_in).days

    subject = f"Booking Updated — SmartStay.AI #{booking_id}"
    text_body = (
        f"Dear {guest_name},\n\n"
        f"Your booking has been updated successfully.\n\n"
        f"  Booking ID : #{booking_id}\n"
        f"  Room       : {room.room_number} — {room.room_type.name}\n"
        f"  Old Dates  : {previous_check_in.strftime('%A, %d %B %Y')} to {previous_check_out.strftime('%A, %d %B %Y')}\n"
        f"  New Dates  : {booking.check_in.strftime('%A, %d %B %Y')} to {booking.check_out.strftime('%A, %d %B %Y')}\n"
        f"  Duration   : {new_nights} night{'s' if new_nights != 1 else ''}\n"
        f"  Total Paid : RM {booking.total_price}\n\n"
        f"Your stay length remains {old_nights} night{'s' if old_nights != 1 else ''}.\n\n"
        f"Warm regards,\nThe SmartStay.AI Team"
    )

    rows = _base_header(
        "Booking Updated",
        "Your new dates are confirmed.",
        icon="🗓️"
    )
    rows += f"""
    <tr>
      <td style="padding:28px 40px 0;">
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:18px 22px;margin-bottom:20px;">
          <div style="font-size:12px;font-weight:700;color:#2563eb;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">Updated Booking</div>
          <div style="font-size:17px;font-weight:800;color:#0f172a;">{room.room_type.name}</div>
          <div style="font-size:13px;color:#64748b;margin-top:2px;">Room {room.room_number} &nbsp;·&nbsp; REF: SS-{booking_id}</div>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:0 40px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="50%" style="padding-right:8px;vertical-align:top;">
              {_detail_card('Old Check-In', previous_check_in.strftime('%d %b %Y'))}
              {_detail_card('Old Check-Out', previous_check_out.strftime('%d %b %Y'))}
            </td>
            <td width="50%" style="padding-left:8px;vertical-align:top;">
              {_detail_card('New Check-In', booking.check_in.strftime('%d %b %Y'), '#f0fdf4', '#bbf7d0', '#16a34a')}
              {_detail_card('New Check-Out', booking.check_out.strftime('%d %b %Y'), '#fff7ed', '#fed7aa', '#ea580c')}
            </td>
          </tr>
        </table>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px 18px;margin-top:8px;">
          <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;">Total Paid</div>
          <div style="font-size:18px;font-weight:900;color:#0f172a;">RM {booking.total_price}</div>
          <div style="font-size:12px;color:#64748b;margin-top:4px;">Previous total: RM {previous_total_price}</div>
        </div>
      </td>
    </tr>"""
    rows += _base_footer()

    _send(subject, text_body, _wrap_html(rows), booking.user.email)

def send_checkin_reminder(booking):
    """
    Sent ~24 hours before check-in by the nightly scheduler (scheduler.py).
    Reminds the guest of their booking details and what to bring.
    """
    room           = booking.room
    guest_name     = booking.guest_name
    check_in_date  = booking.check_in
    check_out_date = booking.check_out
    total_price    = booking.total_price
    nights         = (check_out_date - check_in_date).days
    booking_id     = str(booking.id).zfill(5)

    # Build amenity list if available
    amenities = room.room_type.amenities.all()
    amenity_html = ""
    if amenities.exists():
        items = "".join(
            f'<span style="display:inline-block;background:#eff6ff;color:#1e40af;'
            f'border-radius:20px;padding:4px 12px;font-size:12px;font-weight:600;'
            f'margin:3px;">{a.icon} {a.name}</span>'
            for a in amenities
        )
        amenity_html = f"""
        <tr>
          <td style="padding:0 40px 20px;">
            <div style="font-size:12px;font-weight:700;color:#94a3b8;text-transform:uppercase;
                        letter-spacing:1px;margin-bottom:10px;">Room Amenities</div>
            <div>{items}</div>
          </td>
        </tr>"""

    subject   = f"Your Check-In is Tomorrow! — SmartStay.AI #{booking_id}"
    text_body = (
        f"Dear {guest_name},\n\n"
        f"This is a friendly reminder that your check-in is TOMORROW!\n\n"
        f"  Booking ID : #{booking_id}\n"
        f"  Room       : {room.room_number} — {room.room_type.name}\n"
        f"  Check-in   : {check_in_date.strftime('%A, %d %B %Y')} at 3:00 PM\n"
        f"  Check-out  : {check_out_date.strftime('%A, %d %B %Y')} at 12:00 PM\n"
        f"  Duration   : {nights} night{'s' if nights != 1 else ''}\n\n"
        f"What to bring:\n"
        f"  • Valid IC or passport (required at check-in)\n"
        f"  • Your booking reference: SS-{booking_id}\n\n"
        f"Getting here:\n"
        f"  📍 SmartStay.AI Hotel, Malacca, Malaysia\n"
        f"  📞 +60 12-345 6789\n\n"
        f"We look forward to welcoming you!\n\n"
        f"The SmartStay.AI Team"
    )

    rows = _base_header(
        "Your Check-In is Tomorrow! 🎉",
        f"We can't wait to welcome you, {guest_name}.",
        icon="🗓️"
    )
    rows += f"""
    <tr>
      <td style="padding:28px 40px 0;">
        <div style="background:linear-gradient(135deg,#eff6ff,#dbeafe);border-radius:12px;
                    padding:20px 24px;border:1px solid #bfdbfe;margin-bottom:20px;">
          <div style="font-size:12px;font-weight:700;color:#1e40af;text-transform:uppercase;
                      letter-spacing:1px;margin-bottom:6px;">⏰ Check-in Tomorrow at 3:00 PM</div>
          <div style="font-size:19px;font-weight:800;color:#0f172a;">{room.room_type.name}</div>
          <div style="font-size:13px;color:#64748b;margin-top:3px;">
            Room {room.room_number}
            {f"&nbsp;·&nbsp; {room.room_type.view_type}" if room.room_type.view_type else ""}
            {f"&nbsp;·&nbsp; {room.room_type.bed_type}" if room.room_type.bed_type else ""}
          </div>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:0 40px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="50%" style="padding-right:8px;vertical-align:top;">
              {_detail_card('📅 Check-In', check_in_date.strftime('%A, %d %B %Y'), '#f0fdf4', '#bbf7d0', '#16a34a')}
              {_detail_card('🌙 Duration', f"{nights} Night{'s' if nights != 1 else ''}")}
            </td>
            <td width="50%" style="padding-left:8px;vertical-align:top;">
              {_detail_card('🏁 Check-Out', check_out_date.strftime('%A, %d %B %Y'), '#fff7ed', '#fed7aa', '#ea580c')}
              {_detail_card('👥 Guests', f"Up to {room.room_type.capacity} Guest{'s' if room.room_type.capacity != 1 else ''}")}
            </td>
          </tr>
        </table>
      </td>
    </tr>
    {amenity_html}
    <tr>
      <td style="padding:0 40px 20px;">
        <div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;
                    padding:16px 20px;font-size:13px;color:#92400e;line-height:1.9;">
          <strong>📋 Checklist for tomorrow</strong><br/>
          ✅ &nbsp;Valid IC or passport (required at reception)<br/>
          ✅ &nbsp;Booking reference: <strong>SS-{booking_id}</strong><br/>
          ✅ &nbsp;Arrive after <strong>3:00 PM</strong> — early check-in subject to availability<br/>
          ✅ &nbsp;Check-out by <strong>12:00 PM</strong> on {check_out_date.strftime('%d %b')}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:0 40px 28px;">
        <div style="background:#0f172a;border-radius:12px;padding:18px 22px;">
          <div style="color:#94a3b8;font-size:12px;margin-bottom:4px;">📍 Getting Here</div>
          <div style="color:#ffffff;font-size:14px;font-weight:600;line-height:1.7;">
            SmartStay.AI Hotel, Malacca, Malaysia<br/>
            <span style="color:#3b82f6;">📞 +60 12-345 6789</span>
            &nbsp;·&nbsp;
            <span style="color:#3b82f6;">✉️ smartai@gmail.com</span>
          </div>
        </div>
      </td>
    </tr>"""
    rows += _base_footer()

    _send(subject, text_body, _wrap_html(rows), booking.user.email)
