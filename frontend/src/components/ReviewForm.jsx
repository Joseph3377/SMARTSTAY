import { useState } from 'react'

// ─── Review Submit Form Component ───
const STAR_LABELS = { 1: 'Terrible', 2: 'Poor', 3: 'Average', 4: 'Good', 5: 'Excellent' };
const STAR_COLORS = { 1: '#ef4444', 2: '#f97316', 3: '#eab308', 4: '#84cc16', 5: '#10b981' };

export const ReviewForm = ({ reviewForm, setReviewForm, onSubmit, submitting }) => {
  const active = reviewForm.hoverRating || reviewForm.rating;
  const label = STAR_LABELS[active];
  const color = STAR_COLORS[active];

  return (
    <form onSubmit={onSubmit} style={{
      backgroundColor: 'var(--tag-bg)', padding: '20px', borderRadius: '14px',
      border: '1px solid var(--border)', animation: 'fadeInUp 0.3s ease',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
        <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold', fontSize: '0.9rem' }}>
          ✍️
        </div>
        <div>
          <div style={{ fontWeight: '700', fontSize: '0.95rem', color: 'var(--text-primary)' }}>Write a Review</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Share your experience to help other guests</div>
        </div>
      </div>

      {/* Interactive Star Rating */}
      <div style={{ marginBottom: '16px' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Your Rating</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '4px' }}>
            {[1,2,3,4,5].map(star => (
              <button
                key={star} type="button"
                onMouseEnter={() => setReviewForm({ ...reviewForm, hoverRating: star })}
                onMouseLeave={() => setReviewForm({ ...reviewForm, hoverRating: 0 })}
                onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer', padding: '2px',
                  fontSize: star <= active ? '2rem' : '1.7rem',
                  filter: star <= active ? 'none' : 'grayscale(1) opacity(0.35)',
                  transform: star <= active ? 'scale(1.1)' : 'scale(1)',
                  transition: 'all 0.12s ease',
                }}
              >⭐</button>
            ))}
          </div>
          {/* Label pill */}
          <span style={{
            padding: '4px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '700',
            backgroundColor: color + '20', color: color,
            transition: 'all 0.2s',
          }}>{label}</span>
        </div>
      </div>

      {/* Comment Box */}
      <div style={{ marginBottom: '16px' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Your Comment</div>
        <textarea
          required
          placeholder="What did you love? What could be improved? Be specific to help future guests..."
          rows={4}
          value={reviewForm.comment}
          onChange={e => setReviewForm({ ...reviewForm, comment: e.target.value })}
          style={{
            width: '100%', padding: '12px', borderRadius: '8px', boxSizing: 'border-box',
            border: '1.5px solid var(--border)', backgroundColor: 'var(--input-bg)',
            color: 'var(--text-primary)', fontFamily: 'inherit', fontSize: '0.9rem',
            lineHeight: '1.5', resize: 'vertical', outline: 'none',
            transition: 'border-color 0.2s',
          }}
          onFocus={e => e.target.style.borderColor = '#2563eb'}
          onBlur={e => e.target.style.borderColor = 'var(--border)'}
        />
        <div style={{ textAlign: 'right', fontSize: '0.72rem', color: reviewForm.comment.length > 400 ? '#ef4444' : 'var(--text-muted)', marginTop: '4px' }}>
          {reviewForm.comment.length}/500
        </div>
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={submitting || reviewForm.comment.length === 0 || reviewForm.comment.length > 500}
        style={{
          width: '100%', padding: '13px', border: 'none', borderRadius: '10px', cursor: submitting ? 'not-allowed' : 'pointer',
          fontWeight: '700', fontSize: '0.9rem', transition: 'all 0.2s',
          backgroundColor: submitting ? '#94a3b8' : '#2563eb', color: 'white',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
        }}
      >
        {submitting ? (
          <><span style={{ display: 'inline-block', width: '14px', height: '14px', border: '2px solid white', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />Posting...</>
        ) : (
          <>⭐ Post Review</>
        )}
      </button>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </form>
  );
};
