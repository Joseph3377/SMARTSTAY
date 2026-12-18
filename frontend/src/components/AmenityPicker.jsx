// ─── Amenity Slide-Down Picker Component ───
export const AmenityPicker = ({ amenities, selectedIds, onChange, isOpen, onToggle }) => {
  const selected = amenities.filter(a => selectedIds.includes(a.id));

  const toggleAmenity = (id) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter(x => x !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  return (
    <div style={{ marginBottom: '15px' }}>
      <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
        Amenities
      </label>

      {/* Trigger button */}
      <button
        type="button"
        onClick={onToggle}
        style={{
          width: '100%', padding: '11px 14px', borderRadius: '6px',
          border: '1px solid var(--border)', backgroundColor: 'var(--card-bg)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          cursor: 'pointer', fontSize: '0.9rem', color: 'var(--text-primary)',
          transition: 'border-color 0.2s',
        }}
      >
        <span>
          {selected.length === 0
            ? <span style={{ color: '#94a3b8' }}>Select amenities…</span>
            : selected.map(a => `${a.icon} ${a.name}`).join(', ')}
        </span>
        <span style={{ transition: 'transform 0.25s', display: 'inline-block', transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', color: 'var(--text-muted)' }}>▼</span>
      </button>

      {/* Slide-down panel */}
      <div style={{
        overflow: 'hidden',
        maxHeight: isOpen ? '320px' : '0px',
        transition: 'max-height 0.3s cubic-bezier(0.4,0,0.2,1)',
      }}>
        <div style={{
          border: '1px solid var(--border)', borderTop: 'none', borderRadius: '0 0 8px 8px',
          backgroundColor: 'var(--card-bg)', padding: isOpen ? '10px' : '0 10px',
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px',
          transition: 'padding 0.2s',
        }}>
          {amenities.length === 0 ? (
            <div style={{ gridColumn: '1/-1', padding: '15px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
              No amenities yet. Add them in the Django admin panel.
            </div>
          ) : amenities.map(a => {
            const active = selectedIds.includes(a.id);
            return (
              <label key={a.id} style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '9px 12px', borderRadius: '8px', cursor: 'pointer',
                backgroundColor: active ? '#eff6ff' : '#f8fafc',
                border: `1.5px solid ${active ? '#2563eb' : '#e2e8f0'}`,
                transition: 'all 0.15s', userSelect: 'none',
              }}>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggleAmenity(a.id)}
                  style={{ accentColor: '#2563eb', width: '15px', height: '15px', cursor: 'pointer' }}
                />
                <span style={{ fontSize: '1rem' }}>{a.icon}</span>
                <span style={{ fontSize: '0.82rem', fontWeight: active ? '700' : '500', color: active ? '#1d4ed8' : '#475569' }}>{a.name}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Selected tags */}
      {selected.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '8px' }}>
          {selected.map(a => (
            <span key={a.id} style={{
              display: 'inline-flex', alignItems: 'center', gap: '4px',
              backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '3px 10px',
              borderRadius: '20px', fontSize: '0.78rem', fontWeight: '600',
              border: '1px solid #bfdbfe',
            }}>
              {a.icon} {a.name}
              <button type="button" onClick={() => toggleAmenity(a.id)} style={{
                background: 'none', border: 'none', cursor: 'pointer',
                color: '#93c5fd', fontWeight: 'bold', fontSize: '0.9rem', padding: '0 0 0 2px',
                lineHeight: 1,
              }}>×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
