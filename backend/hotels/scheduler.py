"""
SmartStay.AI — Background Scheduler
=====================================
Uses django-apscheduler to run periodic tasks without Celery or Redis.
All job state is stored in the existing SQLite database.

Install:
    pip install django-apscheduler

Add to INSTALLED_APPS in settings.py:
    'django_apscheduler',

Then run migrations:
    python manage.py migrate

The scheduler starts automatically when Django starts via apps.py (AppConfig.ready).

Jobs:
  send_reminder_emails  — runs every night at 10:00 AM
                          finds all Upcoming bookings checking in tomorrow
                          and sends a 24-hour reminder email to each guest

  run_nightly_repricing — runs every night at 2:00 AM
                          retrains LSTM on latest booking data
                          and updates all room prices
"""

import logging
from datetime import date, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
from django_apscheduler.jobstores import DjangoJobStore
from django_apscheduler.models import DjangoJobExecution

logger = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────
# Job 1: 24-hour check-in reminder
# ─────────────────────────────────────────────────────────────

def send_reminder_emails():
    """
    Runs every morning at 10:00 AM.
    Finds every Upcoming booking with check_in = tomorrow
    and sends a personalised 24-hour reminder email.
    """
    from .models import Booking
    from .emails import send_checkin_reminder

    tomorrow   = date.today() + timedelta(days=1)
    reminders  = Booking.objects.filter(
        check_in=tomorrow,
        status="Upcoming",
    ).select_related("user", "room", "room__room_type")

    count = reminders.count()
    logger.info(f"[Scheduler] Sending {count} check-in reminder(s) for {tomorrow}")

    for booking in reminders:
        try:
            send_checkin_reminder(booking)
            logger.info(f"[Scheduler] Reminder sent → Booking #{booking.id} ({booking.user.email})")
        except Exception as e:
            logger.error(f"[Scheduler] Reminder failed for Booking #{booking.id}: {e}")


# ─────────────────────────────────────────────────────────────
# Job 2: Nightly LSTM repricing
# ─────────────────────────────────────────────────────────────

def run_nightly_repricing():
    """
    Runs every night at 2:00 AM.
    Retrains the LSTM on the latest 90-day booking data
    and updates current_price for all available rooms.
    """
    from .ai_logic import calculate_smart_pricing

    logger.info("[Scheduler] Starting nightly LSTM repricing...")
    try:
        calculate_smart_pricing(force_retrain=True)
        logger.info("[Scheduler] Nightly repricing complete.")
    except Exception as e:
        logger.error(f"[Scheduler] Nightly repricing failed: {e}")


# ─────────────────────────────────────────────────────────────
# Scheduler startup
# ─────────────────────────────────────────────────────────────

def start():
    """
    Called from HotelsConfig.ready() in apps.py.
    Starts the background scheduler and registers both jobs.
    Uses DjangoJobStore so job history is visible in Django admin.
    """
    scheduler = BackgroundScheduler()
    scheduler.add_jobstore(DjangoJobStore(), "default")

    # 24-hour reminder — every day at 10:00 AM
    scheduler.add_job(
        send_reminder_emails,
        trigger=CronTrigger(hour=10, minute=0),
        id="send_reminder_emails",
        name="24-hour check-in reminder emails",
        jobstore="default",
        replace_existing=True,
    )

    # Nightly LSTM repricing — every day at 2:00 AM
    scheduler.add_job(
        run_nightly_repricing,
        trigger=CronTrigger(hour=2, minute=0),
        id="nightly_repricing",
        name="Nightly LSTM repricing",
        jobstore="default",
        replace_existing=True,
    )

    logger.info("[Scheduler] Starting background scheduler...")
    scheduler.start()
    logger.info("[Scheduler] Scheduler started. Jobs: send_reminder_emails (10:00 AM), nightly_repricing (2:00 AM)")
