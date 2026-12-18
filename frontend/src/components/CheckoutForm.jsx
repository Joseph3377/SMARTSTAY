import { useState } from 'react'
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js'
import { buttonStyle } from './DarkModeStyles'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

export const CheckoutForm = ({ user, selectedRoom, bookingForm, totalPrice, nights, onSuccess, onCancel }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!stripe || !elements) return;

    if (!bookingForm.guestName || !bookingForm.phone || !bookingForm.icOrPassport) {
      setError("Please fill in your Legal Name, Phone Number, and IC/Passport Number.");
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      // ── Step 1: Get clientSecret from backend ──────────────────────────
      const intentRes = await fetch(`${API_BASE_URL}/api/create-payment-intent/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${user.token}`
        },
        body: JSON.stringify({
          total_price:  totalPrice,
          room_id:      selectedRoom.id,
          check_in:     bookingForm.checkIn,
          check_out:    bookingForm.checkOut,
          guest_name:   bookingForm.guestName,
          phone_number: bookingForm.phone,
          ic_or_passport: bookingForm.icOrPassport,
        })
      });

      const intentData = await intentRes.json();
      if (!intentRes.ok) {
        throw new Error(intentData.error || 'Failed to initialise payment.');
      }

      // ── Step 2: Confirm card with Stripe ───────────────────────────────
      const result = await stripe.confirmCardPayment(intentData.clientSecret, {
        payment_method: {
          card: elements.getElement(CardElement),
          billing_details: { name: bookingForm.guestName },
        }
      });

      if (result.error) {
        throw new Error(result.error.message);
      }

      // ── Step 3: Payment succeeded — confirm booking on backend ─────────
      // Calls /api/bookings/confirm/ with the PaymentIntent ID.
      // Django verifies the payment with Stripe directly and upgrades
      // the booking from Pending → Upcoming without needing a webhook.
      if (result.paymentIntent.status === 'succeeded') {
        const confirmRes = await fetch(`${API_BASE_URL}/api/bookings/confirm/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${user.token}`
          },
          body: JSON.stringify({
            payment_intent_id: result.paymentIntent.id
          })
        });

        const confirmData = await confirmRes.json();
        if (!confirmRes.ok) {
          throw new Error(confirmData.error || 'Booking confirmation failed.');
        }

        onSuccess({
          room:       selectedRoom,
          guestName:  bookingForm.guestName,
          phone:      bookingForm.phone,
          icOrPassport: bookingForm.icOrPassport,
          checkIn:    bookingForm.checkIn,
          checkOut:   bookingForm.checkOut,
          nights,
          totalPrice,
        });
      }

    } catch (err) {
      setError(err.message);
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div style={{
        marginBottom: '20px',
        padding: '15px',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        backgroundColor: 'var(--tag-bg)'
      }}>
        <label style={{
          display: 'block',
          fontSize: '0.85rem',
          fontWeight: '600',
          marginBottom: '10px',
          color: 'var(--text-primary)'
        }}>
          Credit Card Details
        </label>
        <div style={{
          padding: '10px',
          backgroundColor: 'var(--card-bg)',
          border: '1px solid var(--border)',
          borderRadius: '6px'
        }}>
          <CardElement options={{
            style: {
              base: {
                fontSize: '16px',
                color: '#424770',
                '::placeholder': { color: '#aab7c4' }
              },
              invalid: { color: '#9e2146' }
            }
          }} />
        </div>

        {error && (
          <div style={{
            color: '#ef4444',
            fontSize: '0.85rem',
            marginTop: '10px',
            fontWeight: 'bold'
          }}>
            ⚠️ {error}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '10px' }}>
        <button
          type="submit"
          disabled={!stripe || isProcessing || nights <= 0}
          style={{
            flex: 2,
            ...buttonStyle,
            opacity: isProcessing || nights <= 0 ? 0.7 : 1
          }}
        >
          {isProcessing ? 'Processing Securely...' : `Pay RM ${totalPrice}`}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isProcessing}
          style={{
            flex: 1,
            padding: '12px',
            backgroundColor: '#e2e8f0',
            color: 'var(--text-primary)',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
};
