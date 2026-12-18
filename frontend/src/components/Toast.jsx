export const Toast = ({ toast }) => (
  <div style={{
    position: 'fixed', top: '24px', left: '50%',
    transform: toast.show ? 'translateX(-50%) translateY(0)' : 'translateX(-50%) translateY(-80px)',
    opacity: toast.show ? 1 : 0,
    transition: 'transform 0.35s cubic-bezier(0.34,1.56,0.64,1), opacity 0.3s ease',
    backgroundColor: toast.type === 'success' ? '#10b981' : '#ef4444',
    color: 'white', padding: '12px 24px', borderRadius: '50px',
    boxShadow: '0 10px 25px -5px rgba(0,0,0,0.25)',
    zIndex: 99999, fontWeight: 'bold', fontSize: '0.9rem',
    display: 'flex', alignItems: 'center', gap: '10px',
    pointerEvents: toast.show ? 'auto' : 'none',
    whiteSpace: 'nowrap',
  }}>
    {toast.type === 'success' ? '✅' : '⚠️'} {toast.message}
  </div>
);
