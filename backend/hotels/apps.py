import logging

from django.apps import AppConfig


class HotelsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'hotels'

    def ready(self):
        """
        Called once when Django starts.
        Starts the APScheduler background thread that:
          - Auto-reprices rooms via LSTM (every 6h + midnight + 09:00 + 18:00)
          - Sends 24-hour check-in reminder emails (every morning at 10:00 AM)
        """
        import sys
        logger = logging.getLogger(__name__)

        # Only run scheduler in the main process (not during migrations, tests, etc.)
        if 'test' in sys.argv or 'pytest' in sys.argv:
            return
        if 'runserver' not in sys.argv and 'manage.py' not in str(sys.argv):
            return
        if sys.argv[1:2] == ['migrate']:
            return

        try:
            from apscheduler.schedulers.background import BackgroundScheduler
            from apscheduler.triggers.interval import IntervalTrigger
            from apscheduler.triggers.cron import CronTrigger

            scheduler = BackgroundScheduler(timezone='Asia/Kuala_Lumpur')

            # ── Job 1: LSTM repricing every 6 hours ──────────────────────
            scheduler.add_job(
                _run_repricing,
                trigger=IntervalTrigger(hours=6),
                id='lstm_repricing',
                name='LSTM AI Dynamic Pricing',
                replace_existing=True,
                max_instances=1,
                misfire_grace_time=300,
            )

            # ── Job 2: Midnight reset — reprice at start of every new day ─
            scheduler.add_job(
                _run_repricing,
                trigger=CronTrigger(hour=0, minute=5),
                id='midnight_repricing',
                name='Midnight LSTM Reprice',
                replace_existing=True,
                max_instances=1,
            )

            # ── Job 3: Peak repricing at 09:00 and 18:00 ─────────────────
            for hour in [9, 18]:
                scheduler.add_job(
                    _run_repricing,
                    trigger=CronTrigger(hour=hour, minute=0),
                    id=f'peak_repricing_{hour}h',
                    name=f'Peak Reprice {hour}:00',
                    replace_existing=True,
                    max_instances=1,
                )

            # ── Job 4: 24-hour check-in reminder emails at 10:00 AM ──────
            scheduler.add_job(
                _send_checkin_reminders,
                trigger=CronTrigger(hour=10, minute=0),
                id='checkin_reminders',
                name='24-Hour Check-In Reminder Emails',
                replace_existing=True,
                max_instances=1,
            )

            # ── Job 5: Auto-complete past bookings at midnight ────────────
            scheduler.add_job(
                _auto_complete_bookings,
                trigger=CronTrigger(hour=0, minute=10),
                id='auto_complete_bookings',
                name='Auto-Complete Past Bookings',
                replace_existing=True,
                max_instances=1,
            )

            scheduler.start()
            logger.info(
                "[SmartStay.AI] Scheduler started — "
                "LSTM repricing every 6h + midnight + 09:00 + 18:00 | "
                "Reminder emails at 10:00 AM (KL time)"
            )

        except ImportError:
            logger.warning("[SmartStay.AI] APScheduler not installed. Run: pip install apscheduler")
        except Exception as e:
            logger.exception("[SmartStay.AI] Scheduler failed to start: %s", e)


def _run_repricing():
    """
    Safe wrapper around calculate_smart_pricing().
    Catches all exceptions so a pricing error never crashes the server.
    """
    try:
        from hotels.ai_logic import calculate_smart_pricing
        calculate_smart_pricing()

        from django.utils import timezone
        now = timezone.localtime(timezone.now())
        logger.info("[SmartStay.AI] LSTM repricing completed at %s KL", now.strftime('%Y-%m-%d %H:%M:%S'))

    except Exception as e:
        logger.exception("[SmartStay.AI] Repricing error: %s", e)


def _send_checkin_reminders():
    try:
        from datetime import date, timedelta
        from hotels.models import Booking
        from hotels.emails import send_checkin_reminder

        tomorrow  = date.today() + timedelta(days=1)
        bookings  = Booking.objects.filter(
            check_in=tomorrow,
            status='Upcoming',
        ).select_related('user', 'room', 'room__room_type')

        count = bookings.count()
        logger.info("[SmartStay.AI] Sending %s check-in reminder(s) for %s", count, tomorrow)

        for booking in bookings:
            try:
                send_checkin_reminder(booking)
                logger.info("[SmartStay.AI] Reminder sent -> Booking #%s (%s)", booking.id, booking.user.email)
            except Exception as e:
                logger.exception("[SmartStay.AI] Reminder failed for Booking #%s: %s", booking.id, e)

    except Exception as e:
        logger.exception("[SmartStay.AI] Reminder job error: %s", e)

def _auto_complete_bookings():
    """
    Runs every day at 00:10 (KL time).
    Marks any Upcoming or Checked-In booking whose check_out date has
    already passed as Completed, and sets the room back to available.
    """
    try:
        from datetime import date
        from hotels.models import Booking

        today = date.today()
        past_bookings = Booking.objects.filter(
            status__in=['Upcoming', 'Checked In'],
            check_out__lt=today,
        ).select_related('room')

        count = past_bookings.count()
        if count == 0:
            return

        import logging
        log = logging.getLogger(__name__)
        log.info("[SmartStay.AI] Auto-completing %s past booking(s)...", count)

        for booking in past_bookings:
            booking.status = 'Completed'
            booking.save(update_fields=['status'])

            # Free the room back to available so it can be booked again
            room = booking.room
            if room.status == 'booked':
                room._updating_pricing = True
                room.status = 'available'
                room.save(update_fields=['status'])

            log.info(
                "[SmartStay.AI] Booking #%s (Room %s, check_out %s) -> Completed",
                booking.id, room.room_number, booking.check_out,
            )

    except Exception as e:
        import logging
        logging.getLogger(__name__).exception(
            "[SmartStay.AI] Auto-complete bookings error: %s", e
        )