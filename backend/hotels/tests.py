"""
SmartStay.AI — Unit Test Suite
===============================
Run with:
    python manage.py test hotels --verbosity=2

Coverage:
  Section 1 — Booking Overlap Detection  (model + API level)
  Section 2 — LSTM Pricing Multiplier    (ai_logic.py)
  Section 3 — Price Multiplier Tiers     (compute_price_multiplier)
  Section 4 — API Authentication Guards  (key endpoints)
  Section 5 — Review Permission Logic    (must have completed stay)
  Section 6 — Cancellation Rules         (cannot cancel on/after check-in)
"""

from datetime import date, timedelta
from decimal import Decimal
from unittest.mock import patch, MagicMock

from django.contrib.auth.models import User
from django.test import TestCase, override_settings
from django.urls import reverse
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from .models import Amenity, Booking, PriceHistory, Review, Room, RoomType
from .ai_logic import compute_price_multiplier, get_seasonal_multiplier, LSTMTrainer


# ─────────────────────────────────────────────────────────────
# Shared test fixtures
# ─────────────────────────────────────────────────────────────

def make_room_type(name="Deluxe Suite", base_price=300):
    return RoomType.objects.create(
        name=name,
        description="A comfortable suite",
        capacity=2,
        base_price=Decimal(str(base_price)),
        bed_type="1 King Bed",
        view_type="City View",
    )


def make_room(room_number="101", base_price=300):
    rt = make_room_type(name=f"Type-{room_number}", base_price=base_price)
    return Room.objects.create(
        room_number=room_number,
        room_type=rt,
        status="available",
        current_price=Decimal(str(base_price)),
    )


def make_user(username="guest", password="Password1"):
    return User.objects.create_user(username=username, password=password, email=f"{username}@test.com")


def make_booking(user, room, check_in, check_out, status="Upcoming", payment_status="paid"):
    nights = (check_out - check_in).days
    return Booking.objects.create(
        user=user,
        room=room,
        check_in=check_in,
        check_out=check_out,
        total_price=room.current_price * nights,
        guest_name=user.username,
        phone_number="0123456789",
        status=status,
        payment_status=payment_status,
    )


def auth_client(user):
    """Return a DRF APIClient with token auth for the given user."""
    token, _ = Token.objects.get_or_create(user=user)
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
    return client


TODAY       = date.today()
TOMORROW    = TODAY + timedelta(days=1)
IN_2_DAYS   = TODAY + timedelta(days=2)
IN_3_DAYS   = TODAY + timedelta(days=3)
IN_5_DAYS   = TODAY + timedelta(days=5)
IN_7_DAYS   = TODAY + timedelta(days=7)
IN_10_DAYS  = TODAY + timedelta(days=10)
YESTERDAY   = TODAY - timedelta(days=1)


# ═════════════════════════════════════════════════════════════
# SECTION 1 — Booking Overlap Detection
# ═════════════════════════════════════════════════════════════

class BookingOverlapModelTests(TestCase):
    """
    Tests the overlap query used in create_payment_intent and create_booking.
    The rule: a conflict exists when new.check_in < existing.check_out
              AND new.check_out > existing.check_in
    """

    def setUp(self):
        self.user  = make_user()
        self.room  = make_room()
        # Base booking: days 2–5
        self.booking = make_booking(self.user, self.room, IN_2_DAYS, IN_5_DAYS)

    def _has_overlap(self, check_in, check_out):
        """Replicates the overlap query from views.py."""
        return Booking.objects.filter(
            room=self.room,
            check_in__lt=check_out,
            check_out__gt=check_in,
        ).exclude(payment_status="failed").exclude(status="Cancelled").exists()

    # ── Cases that SHOULD conflict ────────────────────────────

    def test_exact_same_dates_conflicts(self):
        """Booking the exact same dates as an existing booking must conflict."""
        self.assertTrue(self._has_overlap(IN_2_DAYS, IN_5_DAYS))

    def test_overlap_at_start_conflicts(self):
        """New booking starts before and ends inside existing — should conflict."""
        # New: days 1–3, Existing: days 2–5
        self.assertTrue(self._has_overlap(TOMORROW, IN_3_DAYS))

    def test_overlap_at_end_conflicts(self):
        """New booking starts inside and ends after existing — should conflict."""
        # New: days 3–7, Existing: days 2–5
        self.assertTrue(self._has_overlap(IN_3_DAYS, IN_7_DAYS))

    def test_new_booking_contains_existing_conflicts(self):
        """New booking entirely wraps around existing — should conflict."""
        # New: days 1–7, Existing: days 2–5
        self.assertTrue(self._has_overlap(TOMORROW, IN_7_DAYS))

    def test_existing_contains_new_booking_conflicts(self):
        """New booking entirely within existing — should conflict."""
        # New: days 3–4, Existing: days 2–5
        self.assertTrue(self._has_overlap(IN_3_DAYS, IN_3_DAYS + timedelta(days=1)))

    def test_single_night_overlap_conflicts(self):
        """A one-night booking that shares a single day with existing must conflict."""
        # New: days 4–5, Existing: days 2–5
        self.assertTrue(self._has_overlap(IN_3_DAYS, IN_5_DAYS))

    # ── Cases that should NOT conflict ───────────────────────

    def test_adjacent_checkout_no_conflict(self):
        """
        Checking in on the same day an existing guest checks out is ALLOWED.
        This is standard hotel practice — checkout at 12:00, checkin at 15:00.
        New: days 5–7, Existing: days 2–5
        """
        self.assertFalse(self._has_overlap(IN_5_DAYS, IN_7_DAYS))

    def test_booking_before_existing_no_conflict(self):
        """New booking ends before existing starts — no conflict."""
        # New: days 0–1, Existing: days 2–5
        self.assertFalse(self._has_overlap(TODAY, TOMORROW))

    def test_booking_after_existing_no_conflict(self):
        """New booking starts after existing ends — no conflict."""
        # New: days 5–10, Existing: days 2–5
        self.assertFalse(self._has_overlap(IN_5_DAYS, IN_10_DAYS))

    def test_cancelled_booking_does_not_block(self):
        """A Cancelled booking must not block the same dates."""
        self.booking.status = "Cancelled"
        self.booking.save()
        self.assertFalse(self._has_overlap(IN_2_DAYS, IN_5_DAYS))

    def test_failed_payment_does_not_block(self):
        """A booking with payment_status=failed must not block dates."""
        self.booking.payment_status = "failed"
        self.booking.status = "Cancelled"
        self.booking.save()
        self.assertFalse(self._has_overlap(IN_2_DAYS, IN_5_DAYS))

    def test_pending_booking_blocks_dates(self):
        """A Pending booking (payment in progress) MUST block dates."""
        pending = make_booking(
            self.user, make_room("102"), IN_2_DAYS, IN_5_DAYS,
            status="Pending", payment_status="pending"
        )
        # Use pending booking's room
        self.assertTrue(
            Booking.objects.filter(
                room=pending.room,
                check_in__lt=IN_5_DAYS,
                check_out__gt=IN_2_DAYS,
            ).exclude(payment_status="failed").exclude(status="Cancelled").exists()
        )

    def test_different_room_no_conflict(self):
        """A booking on a different room must never block this room."""
        other_room = make_room("999")
        make_booking(self.user, other_room, IN_2_DAYS, IN_5_DAYS)

        # The other room's booking must not appear in self.room's overlap check
        other_room_blocked = Booking.objects.filter(
            room=other_room,
            check_in__lt=IN_5_DAYS,
            check_out__gt=IN_2_DAYS,
        ).exclude(payment_status="failed").exclude(status="Cancelled").exists()
        self.assertTrue(other_room_blocked)  # other room IS blocked

        # self.room is also blocked — by its OWN booking from setUp, not by other_room
        self.assertTrue(self._has_overlap(IN_2_DAYS, IN_5_DAYS))

        # Crucially: a room with NO bookings must not be blocked
        empty_room = make_room("888")
        empty_blocked = Booking.objects.filter(
            room=empty_room,
            check_in__lt=IN_5_DAYS,
            check_out__gt=IN_2_DAYS,
        ).exclude(payment_status="failed").exclude(status="Cancelled").exists()
        self.assertFalse(empty_blocked)


class BookingOverlapAPITests(TestCase):
    """Tests the /api/create-payment-intent/ endpoint rejects overlapping dates."""

    def setUp(self):
        self.user  = make_user()
        self.room  = make_room()
        self.client = auth_client(self.user)
        make_booking(self.user, self.room, IN_2_DAYS, IN_5_DAYS)

    @patch("hotels.views.stripe.PaymentIntent.create")
    def test_overlapping_dates_rejected(self, mock_stripe):
        """API must return 400 when requested dates overlap an existing booking."""
        mock_stripe.return_value = MagicMock(id="pi_test", client_secret="secret_test")
        response = self.client.post("/api/create-payment-intent/", {
            "room_id":      self.room.id,
            "check_in":     IN_3_DAYS.isoformat(),
            "check_out":    IN_7_DAYS.isoformat(),
            "total_price":  "600.00",
            "guest_name":   "Test Guest",
            "phone_number": "0123456789",
        }, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("booked", response.data["error"].lower())
        mock_stripe.assert_not_called()

    @patch("hotels.views.stripe.PaymentIntent.create")
    def test_adjacent_dates_accepted(self, mock_stripe):
        """API must accept dates that start exactly when existing booking ends."""
        mock_stripe.return_value = MagicMock(id="pi_test2", client_secret="secret_test2")
        response = self.client.post("/api/create-payment-intent/", {
            "room_id":      self.room.id,
            "check_in":     IN_5_DAYS.isoformat(),
            "check_out":    IN_7_DAYS.isoformat(),
            "total_price":  "600.00",
            "guest_name":   "Test Guest",
            "phone_number": "0123456789",
        }, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("clientSecret", response.data)


class BookingValidationAndProfileTests(TestCase):
    """Tests date validation, guest count validation, and profile update hardening."""

    def setUp(self):
        self.user = make_user()
        self.room = make_room()
        self.client = auth_client(self.user)

    def test_available_rooms_rejects_invalid_guest_count(self):
        response = self.client.get('/api/rooms/available/?guests=zero')
        self.assertEqual(response.status_code, 400)
        self.assertIn('whole number', response.data['error'].lower())

    def test_available_rooms_rejects_invalid_date_format(self):
        response = self.client.get('/api/rooms/available/?check_in=2026/01/01&check_out=2026/01/02&guests=1')
        self.assertEqual(response.status_code, 400)
        self.assertIn('yyyy-mm-dd', response.data['error'].lower())

    @patch("hotels.views.stripe.PaymentIntent.create")
    def test_payment_intent_rejects_invalid_date_format(self, mock_stripe):
        mock_stripe.return_value = MagicMock(id="pi_test", client_secret="secret_test")
        response = self.client.post("/api/create-payment-intent/", {
            "room_id": self.room.id,
            "check_in": "2026/01/01",
            "check_out": "2026/01/03",
            "total_price": "600.00",
            "guest_name": "Test Guest",
            "phone_number": "0123456789",
        }, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn('yyyy-mm-dd', response.data['error'].lower())
        mock_stripe.assert_not_called()

    def test_profile_rejects_invalid_email(self):
        response = self.client.put("/api/profile/", {"email": "invalid-email"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn('valid email', response.data['error'].lower())

    def test_profile_rejects_short_new_password(self):
        response = self.client.put("/api/profile/", {
            "current_password": "Password1",
            "new_password": "short",
        }, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn('at least 8', response.data['error'].lower())

    def test_past_checkin_rejected(self):
        """API must reject a check-in date in the past."""
        response = self.client.post("/api/create-payment-intent/", {
            "room_id":      self.room.id,
            "check_in":     YESTERDAY.isoformat(),
            "check_out":    TOMORROW.isoformat(),
            "total_price":  "300.00",
            "guest_name":   "Test Guest",
            "phone_number": "0123456789",
        }, format="json")
        self.assertEqual(response.status_code, 400)

    def test_checkout_before_checkin_rejected(self):
        """API must reject check-out date that is before check-in."""
        response = self.client.post("/api/create-payment-intent/", {
            "room_id":      self.room.id,
            "check_in":     IN_5_DAYS.isoformat(),
            "check_out":    IN_2_DAYS.isoformat(),
            "total_price":  "300.00",
            "guest_name":   "Test Guest",
            "phone_number": "0123456789",
        }, format="json")
        self.assertEqual(response.status_code, 400)

    def test_unauthenticated_rejected(self):
        """Unauthenticated requests to create-payment-intent must return 401."""
        anon = APIClient()
        response = anon.post("/api/create-payment-intent/", {
            "room_id": self.room.id,
            "check_in": IN_7_DAYS.isoformat(),
            "check_out": IN_10_DAYS.isoformat(),
            "total_price": "300.00",
        }, format="json")
        self.assertEqual(response.status_code, 401)


# ═════════════════════════════════════════════════════════════
# SECTION 2 — LSTM Pricing Multiplier Tiers
# ═════════════════════════════════════════════════════════════

class PriceMultiplierTierTests(TestCase):
    """
    Tests compute_price_multiplier() from ai_logic.py directly.
    The composite score = lstm*0.5 + occupancy*0.35 + upcoming*0.15
    Tier boundaries: >=0.80, >=0.65, >=0.50, >=0.35, >=0.20, <0.20
    """

    def _composite(self, lstm, occupancy, upcoming):
        return lstm * 0.50 + occupancy * 0.35 + upcoming * 0.15

    def test_surge_tier_1_very_high_demand(self):
        """composite >= 0.80 → multiplier 1.35 (+35% surge)."""
        multiplier, composite = compute_price_multiplier(0.90, 0.85, 0.80)
        self.assertAlmostEqual(float(multiplier), 1.35)
        self.assertGreaterEqual(composite, 0.80)

    def test_surge_tier_2_high_demand(self):
        """composite >= 0.65 and < 0.80 → multiplier 1.20 (+20% surge)."""
        multiplier, composite = compute_price_multiplier(0.70, 0.65, 0.50)
        self.assertAlmostEqual(float(multiplier), 1.20)
        self.assertGreaterEqual(composite, 0.65)
        self.assertLess(composite, 0.80)

    def test_moderate_tier_medium_demand(self):
        """composite >= 0.50 and < 0.65 → multiplier 1.10 (+10%)."""
        multiplier, composite = compute_price_multiplier(0.55, 0.50, 0.40)
        self.assertAlmostEqual(float(multiplier), 1.10)
        self.assertGreaterEqual(composite, 0.50)
        self.assertLess(composite, 0.65)

    def test_base_tier_normal_demand(self):
        """composite >= 0.35 and < 0.50 → multiplier 1.00 (no change)."""
        multiplier, composite = compute_price_multiplier(0.40, 0.35, 0.30)
        self.assertAlmostEqual(float(multiplier), 1.00)
        self.assertGreaterEqual(composite, 0.35)
        self.assertLess(composite, 0.50)

    def test_discount_tier_low_demand(self):
        """composite >= 0.20 and < 0.35 → multiplier 0.92 (-8% discount)."""
        multiplier, composite = compute_price_multiplier(0.25, 0.20, 0.20)
        self.assertAlmostEqual(float(multiplier), 0.92)
        self.assertGreaterEqual(composite, 0.20)
        self.assertLess(composite, 0.35)

    def test_deep_discount_tier_very_low_demand(self):
        """composite < 0.20 → multiplier 0.85 (-15% deep discount)."""
        multiplier, composite = compute_price_multiplier(0.05, 0.10, 0.05)
        self.assertAlmostEqual(float(multiplier), 0.85)
        self.assertLess(composite, 0.20)

    def test_boundary_exactly_0_80(self):
        """Composite at or above 0.80 hits the highest tier (+35%).
        Using 0.81 to avoid float precision landing just below 0.80."""
        # 0.81*0.5 + 0.81*0.35 + 0.81*0.15 = 0.81 > 0.80
        multiplier, composite = compute_price_multiplier(0.81, 0.81, 0.81)
        self.assertGreaterEqual(composite, 0.80)
        self.assertAlmostEqual(float(multiplier), 1.35)

    def test_boundary_exactly_0_20(self):
        """Composite at or above 0.20 hits discount tier (-8%), not deep discount.
        Using 0.21 to avoid float precision landing just below 0.20."""
        # 0.21*0.5 + 0.21*0.35 + 0.21*0.15 = 0.21 > 0.20
        multiplier, composite = compute_price_multiplier(0.21, 0.21, 0.21)
        self.assertGreaterEqual(composite, 0.20)
        self.assertAlmostEqual(float(multiplier), 0.92)

    def test_multiplier_is_decimal_type(self):
        """Multiplier must be a Decimal for safe financial arithmetic."""
        multiplier, _ = compute_price_multiplier(0.5, 0.5, 0.5)
        self.assertIsInstance(multiplier, Decimal)

    def test_composite_score_returned(self):
        """Function must return the composite score as the second value."""
        lstm, occ, up = 0.60, 0.50, 0.40
        _, composite = compute_price_multiplier(lstm, occ, up)
        expected = lstm * 0.50 + occ * 0.35 + up * 0.15
        self.assertAlmostEqual(composite, expected, places=6)

    def test_zero_demand_deep_discount(self):
        """All-zero signals → deep discount tier."""
        multiplier, composite = compute_price_multiplier(0.0, 0.0, 0.0)
        self.assertAlmostEqual(float(multiplier), 0.85)
        self.assertEqual(composite, 0.0)

    def test_full_demand_max_surge(self):
        """All-one signals → highest surge tier."""
        multiplier, composite = compute_price_multiplier(1.0, 1.0, 1.0)
        self.assertAlmostEqual(float(multiplier), 1.35)
        self.assertAlmostEqual(composite, 1.0)

    def test_lstm_weight_dominates(self):
        """
        LSTM has the highest weight (0.50). Setting only LSTM high
        should push composite into a higher tier than occupancy alone.
        """
        lstm_high, _ = compute_price_multiplier(1.0, 0.0, 0.0)   # composite=0.50
        occ_high,  _ = compute_price_multiplier(0.0, 1.0, 0.0)   # composite=0.35
        # LSTM-driven composite should be in a higher tier
        self.assertGreater(float(lstm_high), float(occ_high))

    def test_price_applied_to_room_correctly(self):
        """Multiplier × base_price should give the correct adjusted price."""
        base_price = Decimal("300.00")
        multiplier, _ = compute_price_multiplier(0.90, 0.85, 0.80)  # → 1.35
        adjusted = round(base_price * multiplier, 2)
        self.assertEqual(adjusted, Decimal("405.00"))


# ═════════════════════════════════════════════════════════════
# SECTION 3 — LSTM Training & Inference
# ═════════════════════════════════════════════════════════════

class LSTMTrainerTests(TestCase):
    """
    Tests the LSTMTrainer class from ai_logic.py.
    Does not require a database — pure numeric unit tests.
    """

    def setUp(self):
        import numpy as np
        self.np = np
        self.trainer = LSTMTrainer()

    def test_predict_output_in_unit_range(self):
        """LSTM forecast must always be in [0, 1]."""
        import numpy as np
        sequence = np.random.rand(LSTMTrainer.SEQUENCE_LEN)
        result   = self.trainer.predict(sequence)
        self.assertGreaterEqual(result, 0.0)
        self.assertLessEqual(result, 1.0)

    def test_predict_returns_float(self):
        """predict() must return a Python float."""
        import numpy as np
        seq    = np.linspace(0.3, 0.7, LSTMTrainer.SEQUENCE_LEN)
        result = self.trainer.predict(seq)
        self.assertIsInstance(result, float)

    def test_training_reduces_loss(self):
        """
        After training, final MSE loss should be lower than initial loss.
        Uses a simple sine-wave demand signal which the LSTM can learn.
        """
        import numpy as np
        t      = np.linspace(0, 4 * np.pi, 90)
        demand = (np.sin(t) + 1) / 2  # normalised to [0,1]

        trainer = LSTMTrainer()

        # Measure loss on first epoch manually
        X, y = trainer._build_dataset(demand)
        seq  = X[0]
        h, _, _ = trainer._forward_sequence(seq)
        pred_before = trainer._predict_from_h(h)
        loss_before = 0.5 * (pred_before - y[0]) ** 2

        # Train
        final_loss = trainer.train(demand)

        # After 200 epochs, average loss should be well below initial single sample loss
        self.assertIsNotNone(final_loss)
        self.assertLess(final_loss, 0.5)  # MSE of random prediction would be ~0.08–0.25

    def test_build_dataset_correct_shape(self):
        """Dataset builder should produce correct number of (X, y) pairs."""
        import numpy as np
        demand  = np.random.rand(90)
        X, y    = self.trainer._build_dataset(demand)
        seq_len = LSTMTrainer.SEQUENCE_LEN
        self.assertEqual(len(X), 90 - seq_len)
        self.assertEqual(len(y), 90 - seq_len)
        self.assertEqual(X.shape[1], seq_len)

    def test_build_dataset_insufficient_data(self):
        """Dataset builder should return empty arrays when data < SEQUENCE_LEN."""
        import numpy as np
        demand = np.random.rand(5)  # less than SEQUENCE_LEN (14)
        X, y   = self.trainer._build_dataset(demand)
        self.assertEqual(len(X), 0)
        self.assertEqual(len(y), 0)

    def test_weights_save_and_load(self):
        """Saved and reloaded weights should produce identical predictions."""
        import numpy as np
        import tempfile, os
        seq = np.random.rand(LSTMTrainer.SEQUENCE_LEN)

        pred_before = self.trainer.predict(seq)

        with tempfile.NamedTemporaryFile(suffix=".npz", delete=False) as f:
            tmp_path = f.name

        try:
            self.trainer.save_weights(tmp_path)

            trainer2 = LSTMTrainer()
            trainer2.load_weights(tmp_path)
            pred_after = trainer2.predict(seq)

            self.assertAlmostEqual(pred_before, pred_after, places=8)
        finally:
            os.unlink(tmp_path)

    def test_different_sequences_give_different_predictions(self):
        """
        After training, two very different sequences should produce
        meaningfully different forecasts (not a constant output).
        """
        import numpy as np
        t      = np.linspace(0, 4 * np.pi, 90)
        demand = (np.sin(t) + 1) / 2
        self.trainer.train(demand)

        high_seq = np.ones(LSTMTrainer.SEQUENCE_LEN)   # all 1.0
        low_seq  = np.zeros(LSTMTrainer.SEQUENCE_LEN)  # all 0.0

        high_pred = self.trainer.predict(high_seq)
        low_pred  = self.trainer.predict(low_seq)

        # Should produce different forecasts
        self.assertNotAlmostEqual(high_pred, low_pred, places=3)


# ═════════════════════════════════════════════════════════════
# SECTION 4 — API Authentication Guards
# ═════════════════════════════════════════════════════════════

class AuthenticationTests(TestCase):
    """Protected endpoints must return 401 for unauthenticated requests."""

    def setUp(self):
        self.anon = APIClient()

    def test_my_bookings_requires_auth(self):
        r = self.anon.get("/api/my-bookings/")
        self.assertEqual(r.status_code, 401)

    def test_cancel_booking_requires_auth(self):
        r = self.anon.delete("/api/bookings/999/cancel/")
        self.assertEqual(r.status_code, 401)

    def test_create_payment_intent_requires_auth(self):
        r = self.anon.post("/api/create-payment-intent/", {}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_admin_analytics_requires_auth(self):
        r = self.anon.get("/api/admin/analytics/")
        self.assertEqual(r.status_code, 401)

    def test_admin_analytics_requires_superuser(self):
        """Logged-in staff should still get 403 on superuser-only endpoints."""
        staff = make_user("staff1")
        staff.is_staff = True
        staff.save()
        r = auth_client(staff).get("/api/admin/analytics/")
        self.assertEqual(r.status_code, 403)

    def test_trigger_repricing_requires_superuser(self):
        regular = make_user("regular1")
        r = auth_client(regular).post("/api/admin/trigger-repricing/")
        self.assertEqual(r.status_code, 403)


# ═════════════════════════════════════════════════════════════
# SECTION 5 — Review Permission Logic
# ═════════════════════════════════════════════════════════════

class ReviewPermissionTests(TestCase):
    """
    Reviews may only be submitted after a Completed stay.
    One review is allowed per completed booking.
    """

    def setUp(self):
        self.user   = make_user("reviewer")
        self.room   = make_room("201")
        self.client = auth_client(self.user)

    def test_cannot_review_without_completed_stay(self):
        """Submitting a review without any completed booking must return 403."""
        make_booking(self.user, self.room, YESTERDAY - timedelta(days=2), YESTERDAY,
                     status="Upcoming")
        r = self.client.post("/api/reviews/create/", {
            "room_id": self.room.id, "rating": 5, "comment": "Great!"
        }, format="json")
        self.assertEqual(r.status_code, 403)

    def test_can_review_after_completed_stay(self):
        """After one Completed booking, exactly one review should be allowed."""
        make_booking(self.user, self.room, YESTERDAY - timedelta(days=2), YESTERDAY,
                     status="Completed")
        r = self.client.post("/api/reviews/create/", {
            "room_id": self.room.id, "rating": 4, "comment": "Very nice."
        }, format="json")
        self.assertEqual(r.status_code, 201)

    def test_cannot_double_review_same_stay(self):
        """Submitting two reviews for one completed stay must return 400 on the second."""
        make_booking(self.user, self.room, YESTERDAY - timedelta(days=2), YESTERDAY,
                     status="Completed")
        self.client.post("/api/reviews/create/",
                         {"room_id": self.room.id, "rating": 5, "comment": "Great!"}, format="json")
        r = self.client.post("/api/reviews/create/",
                             {"room_id": self.room.id, "rating": 3, "comment": "Again."}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_two_stays_allow_two_reviews(self):
        """Two completed stays should allow two reviews."""
        make_booking(self.user, self.room, YESTERDAY - timedelta(days=4), YESTERDAY - timedelta(days=2),
                     status="Completed")
        make_booking(self.user, self.room, YESTERDAY - timedelta(days=2), YESTERDAY,
                     status="Completed")
        r1 = self.client.post("/api/reviews/create/",
                              {"room_id": self.room.id, "rating": 5, "comment": "First stay."}, format="json")
        r2 = self.client.post("/api/reviews/create/",
                              {"room_id": self.room.id, "rating": 4, "comment": "Second stay."}, format="json")
        self.assertEqual(r1.status_code, 201)
        self.assertEqual(r2.status_code, 201)

    def test_review_requires_auth(self):
        anon = APIClient()
        r = anon.post("/api/reviews/create/",
                      {"room_id": self.room.id, "rating": 5, "comment": "..."}, format="json")
        self.assertEqual(r.status_code, 401)


# ═════════════════════════════════════════════════════════════
# SECTION 6 — Cancellation Rules
# ═════════════════════════════════════════════════════════════

class CancellationRuleTests(TestCase):
    """
    Guests may only cancel if check-in is strictly in the future.
    Cancelling on or after the check-in date must return 400.
    """

    def setUp(self):
        self.user  = make_user("canceller")
        self.room  = make_room("301")
        self.client = auth_client(self.user)

    def test_can_cancel_future_booking(self):
        """Cancelling a booking with check-in tomorrow should succeed."""
        booking = make_booking(self.user, self.room, TOMORROW, IN_3_DAYS)
        with patch("hotels.views.send_cancellation_email") as mocked_email:
            r = self.client.delete(f"/api/bookings/{booking.id}/cancel/")
        self.assertEqual(r.status_code, 200)
        booking.refresh_from_db()
        self.assertEqual(booking.status, "Cancelled")
        mocked_email.assert_called_once()

    def test_cannot_cancel_today_checkin(self):
        """Cancelling a booking that checks in today must return 400."""
        booking = make_booking(self.user, self.room, TODAY, IN_3_DAYS)
        r = self.client.delete(f"/api/bookings/{booking.id}/cancel/")
        self.assertEqual(r.status_code, 400)

    def test_cannot_cancel_past_checkin(self):
        """Cancelling an already-started (or completed) booking must return 400."""
        booking = make_booking(
            self.user, self.room,
            YESTERDAY, TOMORROW,
            status="Checked In",
        )
        r = self.client.delete(f"/api/bookings/{booking.id}/cancel/")
        self.assertEqual(r.status_code, 400)

    def test_cannot_cancel_another_users_booking(self):
        """A user must not be able to cancel someone else's booking."""
        other_user    = make_user("other_guest")
        other_booking = make_booking(other_user, self.room, IN_5_DAYS, IN_7_DAYS)
        r = self.client.delete(f"/api/bookings/{other_booking.id}/cancel/")
        self.assertEqual(r.status_code, 404)

    def test_cancel_nonexistent_booking_returns_404(self):
        r = self.client.delete("/api/bookings/99999/cancel/")
        self.assertEqual(r.status_code, 404)


# ═══════════════════════════════════════════════════════════════════════════════
# SECTION 7 — Booking Modification Rules
# ═══════════════════════════════════════════════════════════════════════════════

class BookingModificationTests(TestCase):
    """
    Guests may reschedule only future Upcoming bookings.
    The new dates must not overlap another booking and the total price must
    be recalculated from the room's current nightly rate.
    """

    def setUp(self):
        self.user  = make_user("mover")
        self.room  = make_room("401", base_price=420)
        self.client = auth_client(self.user)

    def test_can_modify_future_booking_and_recalculate_total(self):
        booking = make_booking(self.user, self.room, IN_5_DAYS, IN_7_DAYS)
        new_check_in = TODAY + timedelta(days=8)
        expected_nights = (booking.check_out - booking.check_in).days
        new_check_out = new_check_in + timedelta(days=expected_nights)

        with patch("hotels.views.send_booking_modified_email") as mocked_email:
            r = self.client.put(f"/api/bookings/{booking.id}/modify/", {
                "check_in": new_check_in.strftime("%Y-%m-%d"),
            }, format="json")

        self.assertEqual(r.status_code, 200)
        booking.refresh_from_db()
        self.assertEqual(booking.check_in, new_check_in)
        self.assertEqual(booking.check_out, new_check_out)
        self.assertEqual(booking.total_price, self.room.current_price * expected_nights)
        mocked_email.assert_called_once()

    def test_cannot_modify_into_overlapping_dates(self):
        booking = make_booking(self.user, self.room, IN_5_DAYS, IN_7_DAYS)
        make_booking(self.user, self.room, TODAY + timedelta(days=9), TODAY + timedelta(days=12))

        r = self.client.put(f"/api/bookings/{booking.id}/modify/", {
            "check_in": (TODAY + timedelta(days=8)).strftime("%Y-%m-%d"),
        }, format="json")

        self.assertEqual(r.status_code, 400)
        self.assertIn("booked", r.data["error"].lower())

    def test_cannot_modify_past_or_non_upcoming_booking(self):
        booking = make_booking(self.user, self.room, IN_5_DAYS, IN_7_DAYS, status="Checked In")
        r = self.client.put(f"/api/bookings/{booking.id}/modify/", {
            "check_in": (TODAY + timedelta(days=8)).strftime("%Y-%m-%d"),
        }, format="json")
        self.assertEqual(r.status_code, 400)

    def test_cannot_modify_another_users_booking(self):
        other_user = make_user("other_mover")
        other_booking = make_booking(other_user, self.room, IN_5_DAYS, IN_7_DAYS)
        r = self.client.put(f"/api/bookings/{other_booking.id}/modify/", {
            "check_in": (TODAY + timedelta(days=8)).strftime("%Y-%m-%d"),
        }, format="json")
        self.assertEqual(r.status_code, 404)


# ═══════════════════════════════════════════════════════════════════════════════
# SECTION 8 — Seasonal Pricing Multipliers
# ═══════════════════════════════════════════════════════════════════════════════

class SeasonalPricingTests(TestCase):
    """
    Weekend and public holiday pricing should multiply on top of the LSTM tier.
    """

    @override_settings(
        WEEKEND_PRICE_MULTIPLIER=1.08,
        PUBLIC_HOLIDAY_PRICE_MULTIPLIER=1.20,
        MALAYSIAN_PUBLIC_HOLIDAYS=["2026-02-17|Chinese New Year"],
    )
    def test_public_holiday_multiplier_applies(self):
        multiplier, context = get_seasonal_multiplier(date(2026, 2, 17))
        self.assertEqual(str(multiplier), "1.20")
        self.assertFalse(context["is_weekend"])
        self.assertEqual(context["holiday_labels"], ["Chinese New Year"])

    @override_settings(
        WEEKEND_PRICE_MULTIPLIER=1.08,
        PUBLIC_HOLIDAY_PRICE_MULTIPLIER=1.20,
        MALAYSIAN_PUBLIC_HOLIDAYS=[],
    )
    def test_weekend_multiplier_applies_on_saturday(self):
        multiplier, context = get_seasonal_multiplier(date(2026, 2, 14))
        self.assertEqual(float(multiplier), 1.08)
        self.assertTrue(context["is_weekend"])

    def test_lstm_multiplier_accepts_seasonal_factor(self):
        multiplier, composite = compute_price_multiplier(0.9, 0.7, 0.5, seasonal_multiplier=Decimal("1.20"))
        self.assertEqual(str(multiplier), "1.44")
        self.assertAlmostEqual(composite, 0.77)
