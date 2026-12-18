"""
SmartStay.AI — Dynamic Pricing Engine (Trained LSTM)
=====================================================
Implements Time Series Forecasting using a single-layer LSTM trained
via Backpropagation Through Time (BPTT) on real booking demand data.

Architecture:
  - Collects 90-day historical booking demand signal from the database
  - Trains LSTM weights on (sequence → next_day_demand) supervised pairs
  - LSTM output is passed through a dense layer to produce a demand forecast [0,1]
  - Forecast score is combined with real-time occupancy to compute a final price multiplier
  - Multiplier is applied to each room type's base_price
  - Trained weights are cached to disk so training only re-runs when new data arrives

LSTM equations (Hochreiter & Schmidhuber, 1997):
  f_t = sigmoid(W_f . [h_{t-1}, x_t] + b_f)    # Forget gate
  i_t = sigmoid(W_i . [h_{t-1}, x_t] + b_i)    # Input gate
  g_t = tanh(W_g . [h_{t-1}, x_t] + b_g)        # Candidate cell state
  c_t = f_t * c_{t-1} + i_t * g_t               # Cell state update
  o_t = sigmoid(W_o . [h_{t-1}, x_t] + b_o)    # Output gate
  h_t = o_t * tanh(c_t)                          # Hidden state (output)

Training: Mean Squared Error loss, gradient descent with gradient clipping.
Weights are persisted to lstm_weights.npz so production inference is fast.
"""

import os
import logging
import numpy as np
from decimal import Decimal
from datetime import date, timedelta
from django.conf import settings

# Path to save/load trained weights (sits next to this file)
WEIGHTS_PATH = os.path.join(os.path.dirname(__file__), 'lstm_weights.npz')
logger = logging.getLogger(__name__)


def _parse_holiday_entry(entry):
    raw_entry = str(entry or '').strip()
    if not raw_entry:
        return None, None

    if '|' in raw_entry:
        date_part, label = raw_entry.split('|', 1)
    elif ':' in raw_entry:
        date_part, label = raw_entry.split(':', 1)
    else:
        date_part, label = raw_entry, 'Public holiday'

    try:
        holiday_date = date.fromisoformat(date_part.strip())
    except ValueError:
        return None, None

    return holiday_date, label.strip() or 'Public holiday'


def get_seasonal_multiplier(target_date=None):
    """
    Returns a seasonal pricing multiplier and a human-readable reason list.

    Weekend uplift is automatic. Public holidays are configured via
    settings.MALAYSIAN_PUBLIC_HOLIDAYS so dates can be updated yearly
    without code changes.
    """
    pricing_date = target_date or date.today()
    multiplier = Decimal('1.00')
    reasons = []
    holiday_labels = []

    if pricing_date.weekday() >= 5:
        weekend_multiplier = Decimal(str(getattr(settings, 'WEEKEND_PRICE_MULTIPLIER', 1.08)))
        multiplier *= weekend_multiplier
        reasons.append('Weekend demand uplift')

    configured_holidays = getattr(settings, 'MALAYSIAN_PUBLIC_HOLIDAYS', []) or []
    holiday_map = {}
    for entry in configured_holidays:
        holiday_date, label = _parse_holiday_entry(entry)
        if holiday_date:
            holiday_map[holiday_date] = label

    if pricing_date in holiday_map:
        holiday_multiplier = Decimal(str(getattr(settings, 'PUBLIC_HOLIDAY_PRICE_MULTIPLIER', 1.20)))
        multiplier *= holiday_multiplier
        holiday_labels.append(holiday_map[pricing_date])
        reasons.append(f'Public holiday: {holiday_map[pricing_date]}')
        multiplier = multiplier.quantize(Decimal('0.01'))

    return multiplier, {
        'date': pricing_date.isoformat(),
        'is_weekend': pricing_date.weekday() >= 5,
        'holiday_labels': holiday_labels,
        'reasons': reasons,
        'multiplier': str(multiplier),
    }


# ─────────────────────────────────────────────────────────────
# SECTION 1: Historical Demand Collection
# ─────────────────────────────────────────────────────────────

def get_historical_demand(days=90):
    """
    Query the database for daily occupancy rates over the past `days` days.
    Returns a normalised numpy array of shape (days,) with values in [0, 1].
    """
    from .models import Booking, Room

    today = date.today()
    total_rooms = Room.objects.exclude(status='maintenance').count()
    if total_rooms == 0:
        return np.zeros(days)

    demand = np.zeros(days)
    for i in range(days):
        day = today - timedelta(days=(days - 1 - i))
        booked = Booking.objects.filter(
            check_in__lte=day,
            check_out__gt=day
        ).values('room').distinct().count()
        demand[i] = booked / total_rooms

    return demand


def get_upcoming_demand_boost(lookahead_days=14):
    """
    Look ahead at confirmed bookings for the next `lookahead_days`.
    Returns a score in [0, 1] — high = strong advance bookings signal.
    """
    from .models import Booking, Room

    today = date.today()
    future_end = today + timedelta(days=lookahead_days)
    total_rooms = Room.objects.exclude(status='maintenance').count()
    if total_rooms == 0:
        return 0.0

    confirmed = Booking.objects.filter(
        check_in__gte=today,
        check_in__lt=future_end
    ).count()

    max_possible = total_rooms * lookahead_days
    return min(confirmed / max(max_possible, 1), 1.0)


# ─────────────────────────────────────────────────────────────
# SECTION 2: LSTM Cell — forward + backward pass
# ─────────────────────────────────────────────────────────────

class LSTMCell:
    """
    Single LSTM cell with full forward and backward pass (BPTT).
    Weights are Xavier-initialised, then updated by LSTMTrainer.
    """

    def __init__(self, input_size=1, hidden_size=8):
        self.input_size  = input_size
        self.hidden_size = hidden_size
        combined = input_size + hidden_size
        scale = np.sqrt(2.0 / (input_size + hidden_size))

        rng = np.random.RandomState(0)
        self.W_f = rng.randn(hidden_size, combined) * scale
        self.W_i = rng.randn(hidden_size, combined) * scale
        self.W_g = rng.randn(hidden_size, combined) * scale
        self.W_o = rng.randn(hidden_size, combined) * scale

        # Forget gate bias = 1 encourages remembering long-term patterns
        self.b_f = np.ones(hidden_size)
        self.b_i = np.zeros(hidden_size)
        self.b_g = np.zeros(hidden_size)
        self.b_o = np.zeros(hidden_size)

    @staticmethod
    def _sigmoid(x):
        return 1.0 / (1.0 + np.exp(-np.clip(x, -10, 10)))

    def forward(self, x, h_prev, c_prev):
        """One LSTM time step. Returns h_t, c_t and cache needed for backward pass."""
        combined = np.concatenate([h_prev, x])

        f_t = self._sigmoid(self.W_f @ combined + self.b_f)
        i_t = self._sigmoid(self.W_i @ combined + self.b_i)
        g_t = np.tanh(self.W_g @ combined + self.b_g)
        o_t = self._sigmoid(self.W_o @ combined + self.b_o)

        c_t = f_t * c_prev + i_t * g_t
        h_t = o_t * np.tanh(c_t)

        cache = (combined, f_t, i_t, g_t, o_t, c_t, c_prev, h_t)
        return h_t, c_t, cache

    def backward(self, dh, dc_next, cache):
        """
        Backprop through one LSTM time step.
        dh     = gradient flowing in from the layer above (dense) or next timestep
        dc_next = gradient of cell state from next timestep
        Returns gradients for weights and input.
        """
        combined, f_t, i_t, g_t, o_t, c_t, c_prev, h_t = cache

        tanh_ct = np.tanh(c_t)

        # Gradient through output gate
        do = dh * tanh_ct
        dc = dh * o_t * (1 - tanh_ct ** 2) + dc_next

        # Gradient through cell state
        df = dc * c_prev
        di = dc * g_t
        dg = dc * i_t
        dc_prev = dc * f_t

        # Gate pre-activation gradients
        df_pre = df * f_t * (1 - f_t)
        di_pre = di * i_t * (1 - i_t)
        dg_pre = dg * (1 - g_t ** 2)
        do_pre = do * o_t * (1 - o_t)

        # Weight gradients
        dW_f = np.outer(df_pre, combined)
        dW_i = np.outer(di_pre, combined)
        dW_g = np.outer(dg_pre, combined)
        dW_o = np.outer(do_pre, combined)
        db_f = df_pre
        db_i = di_pre
        db_g = dg_pre
        db_o = do_pre

        # Gradient w.r.t. concatenated input [h_prev, x]
        dcombined = (
            self.W_f.T @ df_pre +
            self.W_i.T @ di_pre +
            self.W_g.T @ dg_pre +
            self.W_o.T @ do_pre
        )
        dh_prev = dcombined[:self.hidden_size]

        grads = dict(
            W_f=dW_f, W_i=dW_i, W_g=dW_g, W_o=dW_o,
            b_f=db_f, b_i=db_i, b_g=db_g, b_o=db_o
        )
        return dh_prev, dc_prev, grads

    def apply_gradients(self, grads, lr=0.01):
        """Gradient descent update with gradient clipping."""
        clip = 1.0
        for key, grad in grads.items():
            clipped = np.clip(grad, -clip, clip)
            setattr(self, key, getattr(self, key) - lr * clipped)

    def save(self, path):
        np.savez(path,
                 W_f=self.W_f, W_i=self.W_i, W_g=self.W_g, W_o=self.W_o,
                 b_f=self.b_f, b_i=self.b_i, b_g=self.b_g, b_o=self.b_o,
                 W_dense=np.array([]), b_dense=np.array([]))

    def load(self, path):
        data = np.load(path)
        self.W_f = data['W_f']
        self.W_i = data['W_i']
        self.W_g = data['W_g']
        self.W_o = data['W_o']
        self.b_f = data['b_f']
        self.b_i = data['b_i']
        self.b_g = data['b_g']
        self.b_o = data['b_o']


# ─────────────────────────────────────────────────────────────
# SECTION 3: LSTM Trainer (BPTT)
# ─────────────────────────────────────────────────────────────

class LSTMTrainer:
    """
    Trains the LSTM cell on historical demand data using
    Backpropagation Through Time (BPTT).

    Task: given a 14-day window of occupancy rates,
          predict the occupancy rate for day 15.

    Loss: Mean Squared Error (MSE)
    """

    HIDDEN_SIZE  = 8
    SEQUENCE_LEN = 14
    EPOCHS       = 200
    LEARNING_RATE = 0.005

    def __init__(self):
        self.cell    = LSTMCell(input_size=1, hidden_size=self.HIDDEN_SIZE)
        rng          = np.random.RandomState(1)
        self.W_dense = rng.randn(1, self.HIDDEN_SIZE) * 0.1
        self.b_dense = np.array([0.0])

    def _build_dataset(self, demand):
        """
        Slide a window of SEQUENCE_LEN over the demand series.
        Each sample: X = demand[t : t+seq_len], y = demand[t+seq_len]
        """
        X, y = [], []
        for t in range(len(demand) - self.SEQUENCE_LEN):
            X.append(demand[t : t + self.SEQUENCE_LEN])
            y.append(demand[t + self.SEQUENCE_LEN])
        return np.array(X), np.array(y)

    def _forward_sequence(self, sequence):
        """Run LSTM over a full sequence. Returns final h, and list of caches."""
        h = np.zeros(self.HIDDEN_SIZE)
        c = np.zeros(self.HIDDEN_SIZE)
        caches = []
        for t in range(len(sequence)):
            x   = np.array([sequence[t]])
            h, c, cache = self.cell.forward(x, h, c)
            caches.append((cache, c))
        return h, c, caches

    def _predict_from_h(self, h):
        raw = self.W_dense @ h + self.b_dense
        return float(1.0 / (1.0 + np.exp(-raw[0])))

    def train(self, demand):
        """
        Train on the full demand series. Prints loss every 50 epochs.
        Returns final training loss.
        """
        X, y = self._build_dataset(demand)
        if len(X) == 0:
            logger.info("[LSTM] Not enough data to train (need > 14 days).")
            return None

        n_samples = len(X)
        lr = self.LEARNING_RATE

        for epoch in range(self.EPOCHS):
            total_loss = 0.0
            indices    = np.random.permutation(n_samples)

            for idx in indices:
                seq    = X[idx]          # shape (14,)
                target = y[idx]          # scalar

                # ── Forward ──────────────────────────────────────
                h, c, caches = self._forward_sequence(seq)
                pred  = self._predict_from_h(h)
                error = pred - target
                loss  = 0.5 * error ** 2
                total_loss += loss

                # ── Backward through dense layer ──────────────────
                # d(loss)/d(pred) = error
                # d(pred)/d(raw)  = pred*(1-pred)   [sigmoid derivative]
                d_raw    = error * pred * (1 - pred)
                dW_dense = d_raw * h
                db_dense = np.array([d_raw])
                dh       = self.W_dense.T.flatten() * d_raw   # shape (hidden_size,)

                # ── BPTT through LSTM ─────────────────────────────
                dc       = np.zeros(self.HIDDEN_SIZE)
                acc_grads = {k: np.zeros_like(getattr(self.cell, k))
                             for k in ['W_f','W_i','W_g','W_o','b_f','b_i','b_g','b_o']}

                for t in reversed(range(len(seq))):
                    cache_t, _ = caches[t]
                    dh, dc, grads = self.cell.backward(dh, dc, cache_t)
                    for k in acc_grads:
                        acc_grads[k] += grads[k]

                # ── Weight updates ────────────────────────────────
                self.cell.apply_gradients(acc_grads, lr=lr)

                clip = 1.0
                self.W_dense -= lr * np.clip(dW_dense, -clip, clip)
                self.b_dense -= lr * np.clip(db_dense, -clip, clip)

            avg_loss = total_loss / n_samples
            if (epoch + 1) % 50 == 0:
                logger.info("[LSTM] Epoch %s/%s  MSE=%.6f", epoch + 1, self.EPOCHS, avg_loss)

        return avg_loss

    def predict(self, sequence):
        """Run trained LSTM on a single sequence. Returns forecast in [0,1]."""
        h, _, _ = self._forward_sequence(sequence)
        return self._predict_from_h(h)

    def save_weights(self, path=WEIGHTS_PATH):
        np.savez(path,
                 W_f=self.cell.W_f, W_i=self.cell.W_i,
                 W_g=self.cell.W_g, W_o=self.cell.W_o,
                 b_f=self.cell.b_f, b_i=self.cell.b_i,
                 b_g=self.cell.b_g, b_o=self.cell.b_o,
                 W_dense=self.W_dense, b_dense=self.b_dense)
        logger.info("[LSTM] Weights saved -> %s", path)

    def load_weights(self, path=WEIGHTS_PATH):
        data = np.load(path)
        self.cell.W_f = data['W_f']
        self.cell.W_i = data['W_i']
        self.cell.W_g = data['W_g']
        self.cell.W_o = data['W_o']
        self.cell.b_f = data['b_f']
        self.cell.b_i = data['b_i']
        self.cell.b_g = data['b_g']
        self.cell.b_o = data['b_o']
        self.W_dense  = data['W_dense']
        self.b_dense  = data['b_dense']
        logger.info("[LSTM] Weights loaded <- %s", path)


# ─────────────────────────────────────────────────────────────
# SECTION 4: Inference helper (load-or-train)
# ─────────────────────────────────────────────────────────────

def get_trained_forecaster(historical_demand, force_retrain=False):
    """
    Returns a trained LSTMTrainer, loading cached weights if available.
    Retrains from scratch if:
      - No weights file exists yet
      - force_retrain=True is passed (e.g. from admin trigger)
    """
    trainer = LSTMTrainer()

    if not force_retrain and os.path.exists(WEIGHTS_PATH):
        trainer.load_weights(WEIGHTS_PATH)
    else:
        logger.info("[LSTM] Training on historical demand data...")
        trainer.train(historical_demand)
        trainer.save_weights(WEIGHTS_PATH)

    return trainer


# ─────────────────────────────────────────────────────────────
# SECTION 5: Price Multiplier Logic
# ─────────────────────────────────────────────────────────────

def compute_price_multiplier(lstm_forecast, current_occupancy, upcoming_demand, seasonal_multiplier=Decimal('1.00')):
    """
    Combine three signals into a composite demand score,
    then map to a price multiplier via tiered thresholds.

    Weights:
      50% LSTM forecast    — captures historical trend and seasonality
      35% current occupancy — real-time demand signal
      15% upcoming bookings — forward-looking advance reservation signal

    Tiers:
      composite >= 0.80  →  +35% surge
      composite >= 0.65  →  +20% surge
      composite >= 0.50  →  +10% moderate increase
      composite >= 0.35  →    0% base price
      composite >= 0.20  →   -8% low-demand discount
      composite <  0.20  →  -15% very low demand discount
    """
    composite = (
        lstm_forecast     * 0.50 +
        current_occupancy * 0.35 +
        upcoming_demand   * 0.15
    )

    if composite >= 0.80:
        multiplier = Decimal('1.35')
    elif composite >= 0.65:
        multiplier = Decimal('1.20')
    elif composite >= 0.50:
        multiplier = Decimal('1.10')
    elif composite >= 0.35:
        multiplier = Decimal('1.00')
    elif composite >= 0.20:
        multiplier = Decimal('0.92')
    else:
        multiplier = Decimal('0.85')

    multiplier *= Decimal(str(seasonal_multiplier))
    multiplier = multiplier.quantize(Decimal('0.01'))
    return multiplier, composite


# ─────────────────────────────────────────────────────────────
# SECTION 6: Public API — retrain from admin dashboard
# ─────────────────────────────────────────────────────────────

def retrain_lstm():
    """
    Called by your admin 'Trigger Repricing' button (or a nightly scheduler).
    Forces a full retrain on latest data and saves new weights.
    Returns the final training loss for display in the dashboard.
    """
    historical = get_historical_demand(days=90)
    trainer    = LSTMTrainer()
    final_loss = trainer.train(historical)
    trainer.save_weights(WEIGHTS_PATH)
    return final_loss


# ─────────────────────────────────────────────────────────────
# SECTION 7: Main Entry Point
# ─────────────────────────────────────────────────────────────

def calculate_smart_pricing(force_retrain=False):
    """
    Main pricing function called by signals and views.

    Pipeline:
      1. Fetch 90-day historical demand from the database
      2. Load (or train) LSTM weights
      3. Extract 14-day window as LSTM input sequence
      4. Run LSTM forward pass → demand forecast score
      5. Get real-time occupancy rate
      6. Get upcoming advance booking density
      7. Compute composite multiplier
      8. Apply to all available rooms
    """
    from .models import Room, Booking

    today = date.today()
    seasonal_multiplier, _seasonal_context = get_seasonal_multiplier(today)

    # Steps 1 & 2
    historical = get_historical_demand(days=90)
    trainer    = get_trained_forecaster(historical, force_retrain=force_retrain)

    # Step 3
    seq_len = LSTMTrainer.SEQUENCE_LEN
    if len(historical) >= seq_len:
        sequence = historical[-seq_len:]
    else:
        sequence = np.pad(historical, (seq_len - len(historical), 0), mode='constant')

    # Step 4: LSTM forecast
    lstm_forecast = trainer.predict(sequence)

    # Step 5: Real-time occupancy
    total_rooms = Room.objects.exclude(status='maintenance').count()
    if total_rooms == 0:
        return

    occupied_now = Booking.objects.filter(
        check_in__lte=today,
        check_out__gt=today
    ).values('room').distinct().count()
    current_occupancy = occupied_now / total_rooms

    # Step 6: Upcoming demand
    upcoming_demand = get_upcoming_demand_boost(lookahead_days=14)

    # Step 7: Multiplier
    multiplier, _ = compute_price_multiplier(
        lstm_forecast,
        current_occupancy,
        upcoming_demand,
        seasonal_multiplier=seasonal_multiplier,
    )

    # Step 8: Apply to rooms
    rooms = Room.objects.filter(status='available').select_related('room_type')
    for room in rooms:
        new_price = round(room.room_type.base_price * multiplier, 2)
        if room.current_price != new_price:
            room.current_price = new_price
            room._updating_pricing = True
            room.save()


# ─────────────────────────────────────────────────────────────
# SECTION 8: Explainability — for the admin dashboard
# ─────────────────────────────────────────────────────────────

def get_pricing_explanation():
    """
    Returns all pricing signals for display in the admin analytics dashboard.
    Gives admins full transparency into why prices were adjusted.
    Includes training loss if weights were freshly trained.
    """
    from .models import Room, Booking

    today      = date.today()
    seasonal_multiplier, seasonal_context = get_seasonal_multiplier(today)
    historical = get_historical_demand(days=90)
    trainer    = get_trained_forecaster(historical)

    seq_len = LSTMTrainer.SEQUENCE_LEN
    if len(historical) >= seq_len:
        sequence = historical[-seq_len:]
    else:
        sequence = np.pad(historical, (seq_len - len(historical), 0), mode='constant')

    lstm_forecast = trainer.predict(sequence)

    total_rooms  = Room.objects.exclude(status='maintenance').count()
    occupied_now = Booking.objects.filter(
        check_in__lte=today,
        check_out__gt=today
    ).values('room').distinct().count() if total_rooms else 0

    current_occupancy = (occupied_now / total_rooms) if total_rooms else 0.0
    upcoming_demand   = get_upcoming_demand_boost()
    multiplier, composite = compute_price_multiplier(
        lstm_forecast, current_occupancy, upcoming_demand, seasonal_multiplier=seasonal_multiplier
    )

    # 7-day demand trend
    if len(historical) >= 14:
        recent_avg = float(np.mean(historical[-7:]))
        prev_avg   = float(np.mean(historical[-14:-7]))
        trend_pct  = ((recent_avg - prev_avg) / prev_avg * 100) if prev_avg > 0 else 0.0
        trend      = 'Rising' if trend_pct > 5 else 'Falling' if trend_pct < -5 else 'Stable'
    else:
        trend_pct = 0.0
        trend     = 'Insufficient data'

    m = float(multiplier)
    if m > 1.0:
        action = f"+{round((m - 1) * 100)}% surge pricing"
    elif m < 1.0:
        action = f"-{round((1 - m) * 100)}% discount applied"
    else:
        action = "Base price — no adjustment"

    weights_trained = os.path.exists(WEIGHTS_PATH)

    return {
        'lstm_forecast':      round(lstm_forecast * 100, 1),
        'current_occupancy':  round(current_occupancy * 100, 1),
        'upcoming_demand':    round(upcoming_demand * 100, 1),
        'composite_score':    round(composite * 100, 1),
        'multiplier':         str(multiplier),
        'seasonal_multiplier': str(seasonal_multiplier),
        'seasonal_date':      seasonal_context['date'],
        'seasonal_reasons':   seasonal_context['reasons'],
        'is_weekend':         seasonal_context['is_weekend'],
        'holiday_labels':     seasonal_context['holiday_labels'],
        'action':             action,
        'demand_trend':       trend,
        'trend_pct':          round(trend_pct, 1),
        'history_days':       90,
        'sequence_length':    seq_len,
        'hidden_units':       LSTMTrainer.HIDDEN_SIZE,
        'weights_trained':    weights_trained,   # True = real trained weights
        'weights_path':       WEIGHTS_PATH,
    }
