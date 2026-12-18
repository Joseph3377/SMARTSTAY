import { useState } from 'react'

// ─── Monthly Revenue Chart (pure SVG, no libraries) ───
export const MonthlyRevenueChart = ({ data }) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [activeMetric, setActiveMetric] = useState('revenue'); // 'revenue' | 'bookings'

  if (!data || data.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>📊</div>
        <div style={{ fontWeight: '600' }}>No booking data yet</div>
        <div style={{ fontSize: '0.82rem', marginTop: '4px' }}>Revenue chart will appear once bookings are made</div>
      </div>
    );
  }

  const W = 700, H = 280, PAD = { top: 20, right: 20, bottom: 50, left: 70 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const values = data.map(d => activeMetric === 'revenue' ? d.revenue : d.bookings);
  const maxVal = Math.max(...values, 1);
  const barW = Math.min(innerW / data.length - 8, 48);
  const color = activeMetric === 'revenue' ? '#2563eb' : '#10b981';
  const colorLight = activeMetric === 'revenue' ? '#bfdbfe' : '#a7f3d0';

  const xPos = (i) => PAD.left + (i + 0.5) * (innerW / data.length);
  const barH = (val) => (val / maxVal) * innerH;
  const yPos = (val) => PAD.top + innerH - barH(val);

  // Y-axis grid lines
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(pct => ({
    y: PAD.top + innerH * (1 - pct),
    label: activeMetric === 'revenue'
      ? `RM ${(maxVal * pct).toLocaleString('en-MY', { maximumFractionDigits: 0 })}`
      : Math.round(maxVal * pct).toString()
  }));

  // Line path for trend
  const points = data.map((d, i) => `${xPos(i)},${yPos(values[i])}`).join(' ');
  const linePath = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i)} ${yPos(values[i])}`).join(' ');

  return (
    <div>
      {/* Metric Toggle */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        {['revenue', 'bookings'].map(m => (
          <button key={m} onClick={() => setActiveMetric(m)} style={{
            padding: '6px 16px', borderRadius: '20px', border: 'none', cursor: 'pointer',
            fontWeight: '700', fontSize: '0.8rem', transition: 'all 0.2s',
            backgroundColor: activeMetric === m ? (m === 'revenue' ? '#2563eb' : '#10b981') : 'var(--tag-bg)',
            color: activeMetric === m ? 'white' : 'var(--text-muted)',
          }}>
            {m === 'revenue' ? '💰 Revenue' : '🎫 Bookings'}
          </button>
        ))}
      </div>

      <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible', fontFamily: 'Inter, sans-serif' }}>
        {/* Grid lines */}
        {gridLines.map((g, i) => (
          <g key={i}>
            <line x1={PAD.left} x2={W - PAD.right} y1={g.y} y2={g.y}
              stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4" />
            <text x={PAD.left - 8} y={g.y + 4} textAnchor="end" fill="var(--text-muted)"
              fontSize="11">{g.label}</text>
          </g>
        ))}

        {/* Bars */}
        {data.map((d, i) => {
          const bh = barH(values[i]);
          const x = xPos(i) - barW / 2;
          const y = yPos(values[i]);
          const isHovered = hoveredIdx === i;
          return (
            <g key={i} onMouseEnter={() => setHoveredIdx(i)} onMouseLeave={() => setHoveredIdx(null)}
              style={{ cursor: 'pointer' }}>
              {/* Background hover zone */}
              <rect x={xPos(i) - barW/2 - 6} y={PAD.top} width={barW + 12} height={innerH}
                fill={isHovered ? 'var(--tag-bg)' : 'transparent'} rx="6" />
              {/* Bar */}
              <rect x={x} y={y} width={barW} height={bh}
                fill={isHovered ? color : colorLight} rx="5"
                style={{ transition: 'fill 0.15s, y 0.3s, height 0.3s' }} />
              {/* Value label on hover */}
              {isHovered && (
                <text x={xPos(i)} y={y - 8} textAnchor="middle" fill={color}
                  fontSize="12" fontWeight="700">
                  {activeMetric === 'revenue' ? `RM ${values[i].toLocaleString('en-MY', { maximumFractionDigits: 0 })}` : values[i]}
                </text>
              )}
            </g>
          );
        })}

        {/* Trend line */}
        <polyline points={points} fill="none" stroke={color} strokeWidth="2.5"
          strokeLinejoin="round" strokeLinecap="round" opacity="0.6" strokeDasharray="5 3" />

        {/* Dots on trend line */}
        {data.map((d, i) => (
          <circle key={i} cx={xPos(i)} cy={yPos(values[i])} r={hoveredIdx === i ? 6 : 3.5}
            fill={color} stroke="var(--card-bg)" strokeWidth="2"
            style={{ transition: 'r 0.15s' }}
            onMouseEnter={() => setHoveredIdx(i)} onMouseLeave={() => setHoveredIdx(null)} />
        ))}

        {/* X axis labels */}
        {data.map((d, i) => (
          <text key={i} x={xPos(i)} y={H - 10} textAnchor="middle"
            fill={hoveredIdx === i ? color : 'var(--text-muted)'}
            fontSize="11" fontWeight={hoveredIdx === i ? '700' : '400'}>
            {d.month}
          </text>
        ))}

        {/* Axes */}
        <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + innerH}
          stroke="var(--border)" strokeWidth="1.5" />
        <line x1={PAD.left} x2={W - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH}
          stroke="var(--border)" strokeWidth="1.5" />
      </svg>

      {/* Summary row */}
      {data.length > 0 && (
        <div style={{ display: 'flex', gap: '12px', marginTop: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, backgroundColor: 'var(--tag-bg)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border)', minWidth: '140px' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Best Month</div>
            <div style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--text-primary)', marginTop: '4px' }}>
              {data[values.indexOf(Math.max(...values))]?.month}
            </div>
            <div style={{ fontSize: '0.82rem', color, fontWeight: '700' }}>
              {activeMetric === 'revenue'
                ? `RM ${Math.max(...values).toLocaleString('en-MY', { maximumFractionDigits: 0 })}`
                : `${Math.max(...values)} bookings`}
            </div>
          </div>
          <div style={{ flex: 1, backgroundColor: 'var(--tag-bg)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border)', minWidth: '140px' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>12-Month Total</div>
            <div style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--text-primary)', marginTop: '4px' }}>
              {activeMetric === 'revenue'
                ? `RM ${values.reduce((a, b) => a + b, 0).toLocaleString('en-MY', { maximumFractionDigits: 0 })}`
                : `${values.reduce((a, b) => a + b, 0)} bookings`}
            </div>
          </div>
          <div style={{ flex: 1, backgroundColor: 'var(--tag-bg)', padding: '14px 18px', borderRadius: '10px', border: '1px solid var(--border)', minWidth: '140px' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Monthly Average</div>
            <div style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--text-primary)', marginTop: '4px' }}>
              {activeMetric === 'revenue'
                ? `RM ${(values.reduce((a, b) => a + b, 0) / values.length).toLocaleString('en-MY', { maximumFractionDigits: 0 })}`
                : `${(values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)} bookings`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
