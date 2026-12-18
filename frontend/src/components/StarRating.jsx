export const StarRating = ({ rating, count, size = 'sm' }) => {
  if (!rating) return (
    <span style={{ fontSize: size === 'sm' ? '0.75rem' : '0.85rem', color: '#94a3b8' }}></span>
  );
  const full  = Math.floor(rating);
  const half  = rating - full >= 0.5 ? 1 : 0;
  const empty = 5 - full - half;
  const starStyle = { fontSize: size === 'sm' ? '0.85rem' : '1rem', lineHeight: 1 };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
      <span style={starStyle}>
        {'★'.repeat(full)}{'⯨'.repeat(half)}{'☆'.repeat(empty)}
      </span>
      <span style={{ fontSize: size === 'sm' ? '0.78rem' : '0.88rem', fontWeight: '700', color: 'var(--text-primary)' }}>{rating.toFixed(1)}</span>
      {count !== undefined && (
        <span style={{ fontSize: size === 'sm' ? '0.72rem' : '0.82rem', color: '#94a3b8' }}>({count})</span>
      )}
    </span>
  );
};
