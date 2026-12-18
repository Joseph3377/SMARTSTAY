// ─────────────────────────────────────────────────────────────────────────────
// DarkModeStyles.jsx  —  DROP-IN REPLACEMENT
// Replace your existing src/components/DarkModeStyles.jsx with this file.
// No changes needed anywhere else in your project.
// ─────────────────────────────────────────────────────────────────────────────

// ── Shared input style (used via {inputStyle} throughout App.jsx) ────────────
export const inputStyle = {
  width: '100%',
  padding: '12px 14px',
  marginBottom: '15px',
  borderRadius: '10px',
  border: '1.5px solid var(--border)',
  boxSizing: 'border-box',
  backgroundColor: 'var(--input-bg)',
  color: 'var(--text-primary)',
  fontFamily: "'DM Sans', 'Inter', sans-serif",
  fontSize: '0.9rem',
  outline: 'none',
  transition: 'border-color 0.2s, box-shadow 0.2s',
};

// ── Shared button style (used via {buttonStyle} throughout App.jsx) ──────────
export const buttonStyle = {
  width: '100%',
  padding: '13px',
  backgroundColor: 'var(--ink)',
  color: 'white',
  border: 'none',
  borderRadius: '10px',
  cursor: 'pointer',
  fontWeight: '700',
  fontFamily: "'DM Sans', 'Inter', sans-serif",
  fontSize: '0.92rem',
  letterSpacing: '0.01em',
  transition: 'background 0.2s, transform 0.15s',
};

// ── DarkModeStyles component — injects CSS variables + global styles ──────────
export const DarkModeStyles = ({ dark }) => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,600;9..40,700&display=swap');

    /* ── CSS VARIABLES ── */
    :root {
      /* Brand */
      --gold:          #C9A96E;
      --gold-light:    #E8D5B0;
      --gold-dark:     #9A7A4A;
      --ink:           ${dark ? '#E8E8F0' : '#1A1A2E'};
      --ink-soft:      ${dark ? '#CBD5E1' : '#2D2D44'};

      /* Surfaces */
      --bg:            ${dark ? '#0D1117' : '#F5F0E8'};
      --nav-bg:        ${dark ? '#161B27' : '#FDFCFA'};
      --card-bg:       ${dark ? '#1C2333' : '#FDFCFA'};
      --input-bg:      ${dark ? '#111827' : '#F5F0E8'};
      --tag-bg:        ${dark ? '#1C2333' : '#EDE6D8'};
      --hero-bg:       ${dark
        ? 'linear-gradient(135deg, #0D1117 0%, #161B27 100%)'
        : 'linear-gradient(135deg, #1A1A2E 0%, #2D2D44 100%)'};

      /* Text */
      --text-primary:   ${dark ? '#F1F5F9' : '#1A1A2E'};
      --text-secondary: ${dark ? '#CBD5E1' : '#2D2D44'};
      --text-muted:     ${dark ? '#64748B' : '#7A7A8A'};

      /* Borders */
      --border:         ${dark ? 'rgba(201,169,110,0.18)' : 'rgba(201,169,110,0.25)'};
      --border-light:   ${dark ? 'rgba(201,169,110,0.09)' : 'rgba(201,169,110,0.12)'};
      --border-strong:  ${dark ? 'rgba(201,169,110,0.38)' : 'rgba(201,169,110,0.45)'};

      /* Skeleton */
      --skeleton-base:  ${dark ? '#1C2333' : '#EDE6D8'};
      --skeleton-shine: ${dark ? '#243044' : '#F5F0E8'};
    }

    /* ── GLOBAL RESET / BASE ── */
    *, *::before, *::after { box-sizing: border-box; }

    body {
      background: var(--bg);
      color: var(--text-primary);
      font-family: 'DM Sans', 'Inter', 'Plus Jakarta Sans', sans-serif;
      transition: background 0.3s, color 0.3s;
      -webkit-font-smoothing: antialiased;
    }

    /* ── ANIMATIONS ── */
    @keyframes shimmer    { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
    @keyframes fadeInUp   { from{transform:translateY(24px);opacity:0} to{transform:translateY(0);opacity:1} }
    @keyframes blink      { 0%,100%{opacity:1} 50%{opacity:0} }
    @keyframes slideDown  { from{top:-50px;opacity:0} to{top:20px;opacity:1} }
    @keyframes scaleIn    { from{transform:scale(0.92);opacity:0} to{transform:scale(1);opacity:1} }
    @keyframes toastPop   { from{transform:translateX(-50%) translateY(-16px);opacity:0} to{transform:translateX(-50%) translateY(0);opacity:1} }
    @keyframes spin       { to{transform:rotate(360deg)} }

    /* ── TYPOGRAPHY ── */
    h1, h2, h3, h4, h5, h6 {
      color: var(--text-primary);
      font-family: 'DM Serif Display', 'Georgia', serif;
      letter-spacing: -0.02em;
    }
    p   { color: var(--text-secondary); }
    label { color: var(--text-secondary) !important; font-weight: 600; font-size: 0.82rem; }

    /* ── INPUTS (global override) ── */
    input, select, textarea {
      background-color: var(--input-bg) !important;
      color: var(--text-primary) !important;
      border-color: var(--border) !important;
      font-family: 'DM Sans', 'Inter', sans-serif !important;
      border-radius: 10px !important;
    }
    input:focus, select:focus, textarea:focus {
      border-color: var(--gold) !important;
      outline: none !important;
      box-shadow: 0 0 0 3px rgba(201,169,110,0.15) !important;
    }
    input::placeholder, textarea::placeholder { color: var(--text-muted) !important; }
    select option { background-color: var(--card-bg); color: var(--text-primary); }

    /* ── TABLE ── */
    table  { color: var(--text-primary); border-collapse: collapse; }
    th {
      color: var(--text-muted) !important;
      background-color: var(--tag-bg) !important;
      font-size: 0.78rem !important;
      letter-spacing: 0.06em !important;
      text-transform: uppercase !important;
      font-weight: 700 !important;
      padding: 14px 20px !important;
    }
    td {
      color: var(--text-primary) !important;
      border-color: var(--border-light) !important;
      padding: 16px 20px !important;
      font-size: 0.88rem !important;
    }
    tr { border-bottom: 1px solid var(--border-light) !important; }
    tr:hover td { background-color: ${dark ? 'rgba(201,169,110,0.04)' : 'rgba(201,169,110,0.03)'} !important; }

    /* ── NAV ── */
    .nav-btn:hover { color: var(--gold) !important; }

    /* ── ROOM CARDS ── */
    .room-card {
      transition: transform 0.25s cubic-bezier(0.34,1.3,0.64,1), box-shadow 0.25s ease !important;
    }
    .room-card:hover {
      transform: translateY(-6px) !important;
      box-shadow: 0 24px 48px -12px rgba(26,26,46,0.18) !important;
    }
    /* Image zoom on card hover */
    .room-card:hover img {
      transform: scale(1.05);
    }
    .room-card img {
      transition: transform 0.4s ease;
    }

    /* ── DARK TOGGLE ── */
    .dark-toggle { transition: all 0.2s !important; }
    .dark-toggle:hover { transform: scale(1.12) rotate(10deg) !important; }

    /* ── SCROLLBAR ── */
    ::-webkit-scrollbar       { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 99px; }
    ::-webkit-scrollbar-thumb:hover { background: var(--gold); }

    /* ── MODAL ── */
    /* The existing modal overlay uses inline styles, so we just add backdrop-filter here */
    [style*="rgba(0,0,0,0.6)"] {
      backdrop-filter: blur(6px) !important;
      -webkit-backdrop-filter: blur(6px) !important;
    }

    /* ── HERO SECTION TYPOGRAPHY UPGRADE ── */
    /* Targets the h1 inside the hero header */
    header h1 {
      font-family: 'DM Serif Display', Georgia, serif !important;
      letter-spacing: -0.02em !important;
      line-height: 1.12 !important;
    }

    /* ── LOGO upgrade (targets the SMARTSTAY text) ── */
    nav > div:first-child {
      font-family: 'DM Serif Display', Georgia, serif !important;
      letter-spacing: -0.01em !important;
    }

    /* ── PRICE TEXT upgrade (large RM amounts) ── */
    /* Targets the big price inside room cards and modals */
    [style*="font-size: '1.6rem'"],
    [style*="font-size: '1.8rem'"],
    [style*="fontSize: '1.6rem'"],
    [style*="fontSize: '1.8rem'"] {
      font-family: 'DM Serif Display', Georgia, serif !important;
    }

    /* ── STATUS BADGES ── */
    /* Upcoming */
    [style*="#fef9c3"][style*="#854d0e"] {
      border-radius: 99px !important;
      font-size: 0.72rem !important;
      letter-spacing: 0.04em !important;
    }
    /* Checked In */
    [style*="#dbeafe"][style*="#1d4ed8"] {
      border-radius: 99px !important;
      font-size: 0.72rem !important;
      letter-spacing: 0.04em !important;
    }
    /* Completed */
    [style*="#dcfce7"][style*="#166534"] {
      border-radius: 99px !important;
      font-size: 0.72rem !important;
      letter-spacing: 0.04em !important;
    }

    /* ── TOPBAR DEMAND BADGE upgrade ── */
    [style*="backgroundColor: '#ef4444'"][style*="animation: 'fadeInUp"] {
      border-radius: 99px !important;
      letter-spacing: 0.06em !important;
      font-size: 0.7rem !important;
    }

    /* ── BUTTON HOVER STATES (global) ── */
    button[style*="backgroundColor: '#2563eb'"]:hover,
    button[style*="backgroundColor: '#0f172a'"]:hover {
      filter: brightness(1.1) !important;
      transform: translateY(-1px) !important;
    }

    /* ── SECTION HEADINGS ── */
    h2[style] {
      font-family: 'DM Serif Display', Georgia, serif !important;
      letter-spacing: -0.02em !important;
    }

    /* ── FILTER DROPDOWNS ── */
    select[style*="padding: '9px 14px'"] {
      border-radius: 99px !important;
      padding: 8px 16px !important;
      font-size: 0.82rem !important;
    }

    /* ── AMENITY PILLS ── */
    [style*="borderRadius: '20px'"][style*="fontSize: '0.75rem'"] {
      letter-spacing: 0.01em !important;
    }

    /* ── CARD SHADOWS ── */
    [class="room-card"],
    [style*="borderRadius: '20px'"][style*="boxShadow"] {
      border-radius: 18px !important;
    }

    /* ── BOOKING FORM CARD ── */
    [style*="backgroundColor: 'var(--card-bg)'"][style*="padding: '25px'"][style*="borderRadius: '15px'"] {
      border-radius: 16px !important;
    }

    /* ── AUTH FORMS ── */
    [style*="borderRadius: '12px'"][style*="boxShadow: '0 10px 15px"] {
      border-radius: 18px !important;
      box-shadow: 0 16px 48px -12px rgba(26,26,46,0.14) !important;
    }

    /* ── MODAL INNER ── */
    [style*="borderRadius: '15px'"][style*="width: '600px'"] {
      border-radius: 20px !important;
      box-shadow: 0 32px 64px -16px rgba(0,0,0,0.3) !important;
    }

    /* ── TOAST UPGRADE ── */
    [style*="borderRadius: '50px'"][style*="zIndex: 99999"] {
      border-radius: 14px !important;
      font-size: 0.88rem !important;
      padding: 12px 22px !important;
    }

    /* ── PROFILE STAT CARDS ── */
    [style*="borderRadius: '12px'"][style*="textAlign: 'center'"][style*="fontSize: '2rem'"] {
      border-radius: 16px !important;
    }

    /* ── BOOKING ITEMS ── */
    [style*="borderRadius: '12px'"][style*="justifyContent: 'space-between'"][style*="boxShadow: '0 4px"] {
      border-radius: 16px !important;
    }

    /* ── REVIEW CARDS ── */
    [style*="borderRadius: '10px'"][style*="padding: '14px 16px'"] {
      border-radius: 14px !important;
    }

    /* ── FOCUS RINGS on inputs ── */
    input:focus {
      box-shadow: 0 0 0 3px rgba(201,169,110,0.2) !important;
      border-color: var(--gold) !important;
    }

    /* ── SKELETON SHIMMER ── */
    [style*="animation: 'shimmer"] {
      border-radius: 10px !important;
    }
  `}</style>
);
