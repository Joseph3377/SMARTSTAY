export const SkeletonCard = () => (
  <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: '20px', border: '1px solid var(--border)', overflow: 'hidden' }}>
    <div style={{ height: '210px', background: 'linear-gradient(90deg, var(--skeleton-base) 25%, var(--skeleton-shine) 50%, var(--skeleton-base) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite' }} />
    <div style={{ padding: '25px' }}>
      {[['60%','18px'], ['40%','14px'], ['80%','12px']].map(([w,h],i) => (
        <div key={i} style={{ height: h, width: w, borderRadius: '6px', background: 'linear-gradient(90deg, var(--skeleton-base) 25%, var(--skeleton-shine) 50%, var(--skeleton-base) 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite', marginBottom: '12px' }} />
      ))}
    </div>
  </div>
);
