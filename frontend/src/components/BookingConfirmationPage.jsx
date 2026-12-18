import { useState, useRef } from 'react'
import { DarkModeStyles } from './DarkModeStyles'

export const BookingConfirmationPage = ({ confirmation, onViewBookings, onBackHome, darkMode }) => {
  const [confettiDone, setConfettiDone] = useState(false);
  const bookingRef = useRef(null);

  // Generate a readable booking reference
  const bookingRef_ = `SS-${Date.now().toString(36).toUpperCase().slice(-6)}`;

  const formatDate = (d) => new Date(d).toLocaleDateString('en-MY', { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' });

  const handlePrint = () => {
    const el = bookingRef.current;
    const w = window.open('', '_blank');
    w.document.write(`
      <html><head><title>Booking Receipt — ${bookingRef_}</title>
      <style>
        body { font-family: Inter, sans-serif; padding: 40px; color: #0f172a; }
        .header { text-align: center; margin-bottom: 30px; }
        .badge { background: #10b981; color: white; padding: 8px 20px; border-radius: 20px; display: inline-block; font-weight: bold; margin-bottom: 10px; }
        .ref { font-size: 0.85rem; color: #64748b; margin-top: 6px; }
        .card { background: #f8fafc; border-radius: 12px; padding: 24px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .label { font-size: 0.72rem; font-weight: bold; text-transform: uppercase; color: #94a3b8; margin-bottom: 3px; }
        .value { font-weight: 600; color: #0f172a; }
        .total { display: flex; justify-content: space-between; align-items: center; border-top: 2px dashed #e2e8f0; padding-top: 20px; margin-top: 10px; }
        .total-amount { font-size: 1.8rem; font-weight: 900; color: #0f172a; }
        .paid { color: #10b981; font-weight: bold; font-size: 0.85rem; }
        .footer { text-align: center; margin-top: 30px; color: #94a3b8; font-size: 0.8rem; }
      </style></head><body>
      <div class="header">
        <div class="badge">✅ Booking Confirmed</div>
        <h1 style="margin:10px 0 4px">SmartStay.AI</h1>
        <div class="ref">Booking Reference: <strong>${bookingRef_}</strong></div>
        <div class="ref">Printed: ${new Date().toLocaleString('en-MY')}</div>
      </div>
      <div class="card">
        <h3 style="margin:0 0 16px">${confirmation.room.room_type.name} — Room ${confirmation.room.room_number}</h3>
        <div class="grid">
          <div><div class="label">Guest Name</div><div class="value">${confirmation.guestName}</div></div>
          <div><div class="label">Phone</div><div class="value">${confirmation.phone}</div></div>
          <div><div class="label">ID / Passport</div><div class="value">${confirmation.icOrPassport || 'N/A'}</div></div>
          <div><div class="label">Check-In</div><div class="value">${formatDate(confirmation.checkIn)}</div></div>
          <div><div class="label">Check-Out</div><div class="value">${formatDate(confirmation.checkOut)}</div></div>
          <div><div class="label">Duration</div><div class="value">${confirmation.nights} night${confirmation.nights !== 1 ? 's' : ''}</div></div>
          <div><div class="label">Rate per Night</div><div class="value">RM ${confirmation.room.current_price}</div></div>
        </div>
        <div class="total">
          <div class="total-amount">RM ${confirmation.totalPrice}</div>
          <div class="paid">✓ Paid via Stripe</div>
        </div>
      </div>
      <div class="footer">Thank you for choosing SmartStay.AI · smartai@gmail.com · +60 12-345 6789</div>
      </body></html>
    `);
    w.document.close();
    w.print();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, backgroundColor: 'var(--bg)', zIndex: 99999,
      overflowY: 'auto',
    }}>
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '40px 20px', minHeight: '100%',
    }}>
      <DarkModeStyles dark={darkMode} />

      {/* Animated checkmark hero */}
      <div style={{ textAlign: 'center', marginBottom: '32px', animation: 'fadeInUp 0.5s ease' }}>
        <div style={{
          width: '90px', height: '90px', borderRadius: '50%',
          backgroundColor: '#10b981', display: 'flex', alignItems: 'center',
          justifyContent: 'center', margin: '0 auto 16px',
          boxShadow: '0 0 0 12px #d1fae5, 0 0 0 24px #a7f3d040',
          animation: 'scaleIn 0.5s cubic-bezier(0.34,1.56,0.64,1)',
        }}>
          <span style={{ fontSize: '2.5rem' }}>✅</span>
        </div>
        <h1 style={{ margin: '0 0 6px', fontSize: '2rem', fontWeight: '900', color: 'var(--text-primary)' }}>
          Booking Confirmed! 🎉
        </h1>
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.95rem' }}>
          Your payment was successful. Have a wonderful stay!
        </p>
        <div style={{ marginTop: '10px', display: 'inline-block', backgroundColor: '#f0fdf4', color: '#166534', padding: '4px 16px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '700', border: '1px solid #bbf7d0' }}>
          Ref: {bookingRef_}
        </div>
      </div>

      {/* Receipt card */}
      <div ref={bookingRef} style={{
        backgroundColor: 'var(--card-bg)', borderRadius: '20px',
        border: '1px solid var(--border)', width: '100%', maxWidth: '520px',
        overflow: 'hidden', boxShadow: '0 20px 60px rgba(0,0,0,0.12)',
        animation: 'fadeInUp 0.6s ease 0.1s both',
      }}>
        {/* Green top strip */}
        <div style={{ height: '6px', background: 'linear-gradient(90deg, #10b981, #2563eb)' }} />

        <div style={{ padding: '28px' }}>
          {/* Room info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px', paddingBottom: '20px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ width: '52px', height: '52px', borderRadius: '12px', backgroundColor: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', flexShrink: 0 }}>🏨</div>
            <div>
              <div style={{ fontWeight: '800', fontSize: '1.05rem', color: 'var(--text-primary)' }}>{confirmation.room.room_type.name}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Room {confirmation.room.room_number} · {confirmation.room.room_type?.view_type || 'Standard View'}</div>
            </div>
          </div>

          {/* Details grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
            {[
              ['👤 Guest', confirmation.guestName],
              ['📞 Phone', confirmation.phone],
              ['🪪 ID / Passport', confirmation.icOrPassport || 'N/A'],
              ['📅 Check-In', formatDate(confirmation.checkIn)],
              ['🏁 Check-Out', formatDate(confirmation.checkOut)],
              ['🌙 Duration', `${confirmation.nights} night${confirmation.nights !== 1 ? 's' : ''}`],
              ['💡 AI Rate', `RM ${confirmation.room.current_price}/night`],
            ].map(([label, value]) => (
              <div key={label} style={{ backgroundColor: 'var(--tag-bg)', padding: '12px 14px', borderRadius: '10px' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.4px' }}>{label}</div>
                <div style={{ fontWeight: '600', color: 'var(--text-primary)', fontSize: '0.88rem' }}>{value}</div>
              </div>
            ))}
          </div>

          {/* Total */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '2px dashed var(--border)', paddingTop: '20px', marginBottom: '24px' }}>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>{confirmation.nights} night{confirmation.nights !== 1 ? 's' : ''} × RM {confirmation.room.current_price}</div>
              <div style={{ fontSize: '2rem', fontWeight: '900', color: 'var(--text-primary)', lineHeight: 1 }}>RM {confirmation.totalPrice}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Payment Method</div>
              <div style={{ fontWeight: '700', color: '#2563eb', fontSize: '0.9rem' }}>💳 Stripe</div>
              <div style={{ color: '#10b981', fontWeight: '800', fontSize: '0.85rem' }}>✓ PAID</div>
            </div>
          </div>

          {/* Action buttons */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <button onClick={handlePrint} style={{
              padding: '12px 8px', backgroundColor: 'var(--tag-bg)', color: 'var(--text-primary)',
              border: '1px solid var(--border)', borderRadius: '10px', cursor: 'pointer',
              fontWeight: '700', fontSize: '0.82rem', display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: '5px',
            }}>🖨️ Print</button>
            <button onClick={onViewBookings} style={{
              padding: '12px 8px', backgroundColor: '#eff6ff', color: '#2563eb',
              border: '1px solid #bfdbfe', borderRadius: '10px', cursor: 'pointer',
              fontWeight: '700', fontSize: '0.82rem', display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: '5px',
            }}>📋 Bookings</button>
            <button onClick={onBackHome} style={{
              padding: '12px 8px', backgroundColor: '#10b981', color: 'white',
              border: 'none', borderRadius: '10px', cursor: 'pointer',
              fontWeight: '700', fontSize: '0.82rem', display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: '5px',
            }}>🏠 Home</button>
          </div>
        </div>
      </div>

      <p style={{ marginTop: '20px', fontSize: '0.8rem', color: 'var(--text-muted)', animation: 'fadeInUp 0.6s ease 0.3s both' }}>
        A copy of this receipt can be printed or viewed in My Bookings anytime.
      </p>
    </div>
    </div>
  );
};
