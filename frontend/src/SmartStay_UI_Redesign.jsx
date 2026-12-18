import { useState, useEffect, useRef } from "react";

// ─── DESIGN TOKENS ────────────────────────────────────────────────────────────
const FONTS = `@import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,300&display=swap');`;

const CSS = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --gold: #C9A96E;
    --gold-light: #E8D5B0;
    --gold-dark: #9A7A4A;
    --ink: #1A1A2E;
    --ink-soft: #2D2D44;
    --sand: #F5F0E8;
    --sand-dark: #EDE6D8;
    --white: #FDFCFA;
    --muted: #7A7A8A;
    --border: rgba(201,169,110,0.2);
    --border-strong: rgba(201,169,110,0.4);
    --radius: 16px;
    --radius-sm: 10px;
    --shadow: 0 4px 24px rgba(26,26,46,0.08);
    --shadow-lg: 0 12px 48px rgba(26,26,46,0.14);
  }
  body { font-family: 'DM Sans', sans-serif; background: var(--sand); color: var(--ink); }

  /* ── SCROLLBAR ── */
  ::-webkit-scrollbar { width: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 99px; }

  /* ── ANIMATIONS ── */
  @keyframes fadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
  @keyframes shimmer { 0%,100%{opacity:0.5} 50%{opacity:1} }
  @keyframes pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.05)} }
  @keyframes slideIn { from{opacity:0;transform:translateX(40px)} to{opacity:1;transform:translateX(0)} }
  @keyframes toastIn { from{opacity:0;transform:translateY(-20px)} to{opacity:1;transform:translateY(0)} }

  .fade-up { animation: fadeUp 0.6s ease forwards; }
  .fade-up-2 { animation: fadeUp 0.6s 0.15s ease both; }
  .fade-up-3 { animation: fadeUp 0.6s 0.3s ease both; }

  /* ── TOP BAR ── */
  .topbar { background: var(--ink); color: rgba(255,255,255,0.6); padding: 10px 5%; display:flex; align-items:center; gap:24px; font-size:0.78rem; letter-spacing:0.03em; }
  .topbar strong { color:var(--gold); }
  .badge-demand { background:rgba(201,169,110,0.2); border:1px solid var(--gold); color:var(--gold); padding:2px 10px; border-radius:99px; font-size:0.7rem; font-weight:600; letter-spacing:0.06em; animation:pulse 2s infinite; }
  .online-dot { margin-left:auto; color:#4ade80; font-size:0.78rem; display:flex; align-items:center; gap:6px; }
  .dot { width:7px; height:7px; background:#4ade80; border-radius:50%; }

  /* ── NAV ── */
  .nav { background:var(--white); border-bottom:1px solid var(--border); padding:0 5%; display:flex; align-items:center; justify-content:space-between; position:sticky; top:0; z-index:100; height:70px; }
  .logo { font-family:'DM Serif Display',serif; font-size:1.5rem; color:var(--ink); letter-spacing:-0.02em; cursor:pointer; }
  .logo span { color:var(--gold); }
  .nav-links { display:flex; align-items:center; gap:8px; }
  .nav-btn { background:none; border:none; cursor:pointer; font-size:0.88rem; font-family:'DM Sans',sans-serif; color:var(--muted); padding:8px 14px; border-radius:var(--radius-sm); transition:all 0.2s; font-weight:500; }
  .nav-btn:hover { background:var(--sand); color:var(--ink); }
  .nav-btn.active { color:var(--ink); font-weight:600; }
  .nav-btn.active::after { content:''; display:block; height:2px; background:var(--gold); border-radius:99px; margin-top:2px; }
  .btn-primary { background:var(--ink); color:var(--white) !important; padding:10px 22px !important; border-radius:var(--radius-sm) !important; font-weight:600 !important; transition:all 0.2s !important; border:none !important; }
  .btn-primary:hover { background:var(--ink-soft) !important; transform:translateY(-1px); }
  .btn-outline { border:1.5px solid var(--border-strong) !important; color:var(--ink) !important; padding:9px 20px !important; border-radius:var(--radius-sm) !important; font-weight:600 !important; background:transparent !important; transition:all 0.2s !important; }
  .btn-outline:hover { border-color:var(--gold) !important; color:var(--gold-dark) !important; background:rgba(201,169,110,0.06) !important; }
  .user-chip { background:var(--sand-dark); border-radius:99px; padding:6px 14px; font-size:0.83rem; color:var(--ink); font-weight:500; }

  /* ── HERO ── */
  .hero { background:var(--ink); min-height: 88vh; display:flex; align-items:center; position:relative; overflow:hidden; padding:80px 5%; }
  .hero-bg { position:absolute; inset:0; background:radial-gradient(ellipse at 70% 40%, rgba(201,169,110,0.12) 0%, transparent 60%); pointer-events:none; }
  .hero-grid { display:grid; grid-template-columns:1fr 1fr; gap:80px; align-items:center; max-width:1200px; width:100%; margin:0 auto; }
  .hero-eyebrow { display:inline-flex; align-items:center; gap:8px; border:1px solid var(--border-strong); border-radius:99px; padding:6px 16px; font-size:0.75rem; color:var(--gold); letter-spacing:0.1em; text-transform:uppercase; font-weight:600; margin-bottom:28px; }
  .hero-h1 { font-family:'DM Serif Display',serif; font-size:clamp(2.8rem,5vw,4rem); color:var(--white); line-height:1.1; letter-spacing:-0.02em; margin-bottom:24px; }
  .hero-h1 em { font-style:italic; color:var(--gold); }
  .hero-sub { font-size:1.05rem; color:rgba(255,255,255,0.55); line-height:1.7; margin-bottom:40px; max-width:420px; font-weight:300; }
  .hero-actions { display:flex; gap:14px; align-items:center; }
  .hero-cta { background:var(--gold); color:var(--ink); padding:14px 32px; border-radius:var(--radius-sm); font-weight:700; font-size:0.95rem; border:none; cursor:pointer; transition:all 0.2s; letter-spacing:0.02em; }
  .hero-cta:hover { background:var(--gold-light); transform:translateY(-2px); box-shadow:0 8px 24px rgba(201,169,110,0.3); }
  .hero-ghost { background:transparent; color:rgba(255,255,255,0.7); padding:13px 28px; border-radius:var(--radius-sm); font-weight:500; font-size:0.95rem; border:1px solid rgba(255,255,255,0.2); cursor:pointer; transition:all 0.2s; font-family:'DM Sans',sans-serif; }
  .hero-ghost:hover { border-color:rgba(255,255,255,0.5); color:white; }
  .hero-stats { display:flex; gap:36px; margin-top:52px; padding-top:40px; border-top:1px solid rgba(255,255,255,0.08); }
  .stat-num { font-family:'DM Serif Display',serif; font-size:2rem; color:var(--white); }
  .stat-label { font-size:0.78rem; color:rgba(255,255,255,0.4); letter-spacing:0.06em; text-transform:uppercase; margin-top:2px; }
  /* Hero right — floating card */
  .hero-card { background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.1); border-radius:20px; padding:28px; backdrop-filter:blur(20px); }
  .hero-room-img { width:100%; height:200px; background:linear-gradient(135deg,rgba(201,169,110,0.3),rgba(201,169,110,0.1)); border-radius:12px; display:flex; align-items:center; justify-content:center; font-size:3rem; margin-bottom:20px; overflow:hidden; }
  .hero-room-img img { width:100%; height:100%; object-fit:cover; border-radius:12px; }
  .price-tag { display:flex; align-items:baseline; gap:4px; }
  .price-big { font-family:'DM Serif Display',serif; font-size:2.2rem; color:var(--white); }
  .price-label { font-size:0.75rem; color:rgba(255,255,255,0.4); margin-bottom:4px; display:block; }
  .ai-badge { background:rgba(201,169,110,0.15); border:1px solid var(--border-strong); border-radius:99px; padding:4px 12px; font-size:0.7rem; color:var(--gold); font-weight:600; letter-spacing:0.06em; }
  .amenity-row { display:flex; flex-wrap:wrap; gap:6px; margin-top:16px; }
  .amenity-pill { background:rgba(255,255,255,0.07); border:1px solid rgba(255,255,255,0.1); border-radius:99px; padding:4px 12px; font-size:0.75rem; color:rgba(255,255,255,0.6); }

  /* ── SEARCH BAR ── */
  .search-wrap { max-width:900px; margin:-36px auto 0; position:relative; z-index:10; padding:0 5%; }
  .search-card { background:var(--white); border-radius:var(--radius); box-shadow:var(--shadow-lg); border:1px solid var(--border); padding:24px 28px; }
  .search-grid { display:grid; grid-template-columns:1fr 1fr auto auto; gap:16px; align-items:end; }
  .field label { display:block; font-size:0.72rem; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:var(--muted); margin-bottom:8px; }
  .field input, .field select { width:100%; padding:12px 14px; border:1.5px solid var(--border); border-radius:var(--radius-sm); font-size:0.9rem; font-family:'DM Sans',sans-serif; color:var(--ink); background:var(--sand); outline:none; transition:border-color 0.2s; }
  .field input:focus, .field select:focus { border-color:var(--gold); background:var(--white); }
  .search-btn { background:var(--ink); color:white; padding:12px 28px; border-radius:var(--radius-sm); font-weight:700; font-size:0.9rem; border:none; cursor:pointer; transition:all 0.2s; white-space:nowrap; height:48px; font-family:'DM Sans',sans-serif; }
  .search-btn:hover { background:var(--ink-soft); transform:translateY(-1px); }

  /* ── SECTION ── */
  .section { padding:72px 5%; max-width:1200px; margin:0 auto; }
  .section-header { display:flex; justify-content:space-between; align-items:baseline; margin-bottom:36px; }
  .section-title { font-family:'DM Serif Display',serif; font-size:2rem; color:var(--ink); letter-spacing:-0.02em; }
  .section-link { font-size:0.83rem; color:var(--gold-dark); font-weight:600; cursor:pointer; text-decoration:none; }
  .filter-row { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:28px; }
  .filter-select { padding:9px 14px; border:1.5px solid var(--border); border-radius:var(--radius-sm); font-size:0.83rem; font-family:'DM Sans',sans-serif; color:var(--ink); background:var(--white); cursor:pointer; outline:none; transition:border-color 0.2s; }
  .filter-select:focus { border-color:var(--gold); }
  .clear-btn { padding:9px 14px; background:#fee2e2; color:#dc2626; border:none; border-radius:var(--radius-sm); cursor:pointer; font-size:0.83rem; font-weight:600; font-family:'DM Sans',sans-serif; }

  /* ── ROOM CARDS ── */
  .rooms-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(320px,1fr)); gap:28px; }
  .room-card { background:var(--white); border-radius:var(--radius); border:1px solid var(--border); overflow:hidden; cursor:pointer; transition:all 0.3s; }
  .room-card:hover { transform:translateY(-6px); box-shadow:var(--shadow-lg); border-color:var(--border-strong); }
  .room-img { height:220px; background:var(--sand-dark); position:relative; overflow:hidden; }
  .room-img img { width:100%; height:100%; object-fit:cover; transition:transform 0.4s; }
  .room-card:hover .room-img img { transform:scale(1.04); }
  .room-img-placeholder { width:100%; height:100%; display:flex; align-items:center; justify-content:center; font-size:2.5rem; color:var(--muted); }
  .room-badge { position:absolute; top:14px; left:14px; background:rgba(26,26,46,0.85); color:white; padding:4px 12px; border-radius:99px; font-size:0.7rem; font-weight:700; backdrop-filter:blur(8px); }
  .room-demand { position:absolute; top:14px; right:14px; background:var(--gold); color:var(--ink); padding:3px 10px; border-radius:99px; font-size:0.68rem; font-weight:700; letter-spacing:0.06em; }
  .room-body { padding:22px 24px; }
  .room-meta { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px; }
  .room-name { font-size:1.05rem; font-weight:700; color:var(--ink); }
  .view-pill { background:var(--sand-dark); color:var(--ink-soft); padding:3px 10px; border-radius:99px; font-size:0.72rem; font-weight:600; white-space:nowrap; }
  .room-sub { font-size:0.8rem; color:var(--muted); margin-bottom:10px; }
  .stars { color:#f59e0b; font-size:0.82rem; }
  .amenities { display:flex; flex-wrap:wrap; gap:5px; margin:12px 0; }
  .amenity-chip { background:var(--sand); border:1px solid var(--border); border-radius:99px; padding:3px 10px; font-size:0.73rem; color:var(--ink-soft); }
  .room-footer { display:flex; justify-content:space-between; align-items:center; border-top:1px solid var(--border); padding-top:16px; margin-top:4px; }
  .room-price { font-family:'DM Serif Display',serif; font-size:1.7rem; color:var(--ink); }
  .price-night { font-size:0.72rem; color:var(--muted); font-family:'DM Sans',sans-serif; }
  .view-btn { background:var(--ink); color:white; padding:10px 20px; border-radius:var(--radius-sm); font-weight:600; font-size:0.85rem; border:none; cursor:pointer; transition:all 0.2s; font-family:'DM Sans',sans-serif; }
  .view-btn:hover { background:var(--ink-soft); }

  /* ── RECOMMENDED SECTION ── */
  .rec-card { border:2px solid var(--gold-light) !important; }
  .rec-banner { background:linear-gradient(90deg,var(--gold),var(--gold-light)); height:4px; }

  /* ── MODAL ── */
  .modal-overlay { position:fixed; inset:0; background:rgba(26,26,46,0.7); z-index:500; display:flex; align-items:center; justify-content:center; padding:20px; backdrop-filter:blur(4px); }
  .modal { background:var(--white); border-radius:20px; width:100%; max-width:620px; max-height:90vh; overflow-y:auto; box-shadow:var(--shadow-lg); animation:slideIn 0.3s ease; }
  .modal-hero { height:260px; position:relative; overflow:hidden; }
  .modal-hero img { width:100%; height:100%; object-fit:cover; }
  .modal-hero-placeholder { width:100%; height:100%; background:var(--sand-dark); display:flex; align-items:center; justify-content:center; font-size:4rem; }
  .modal-close { position:absolute; top:16px; right:16px; background:rgba(255,255,255,0.9); border:none; border-radius:50%; width:36px; height:36px; cursor:pointer; font-size:1.1rem; display:flex; align-items:center; justify-content:center; font-weight:700; color:var(--ink); }
  .modal-body { padding:32px; }
  .modal-title { font-family:'DM Serif Display',serif; font-size:1.8rem; color:var(--ink); margin-bottom:6px; }
  .modal-rating { display:flex; align-items:center; gap:12px; margin-bottom:16px; }
  .modal-desc { color:var(--muted); line-height:1.7; margin-bottom:24px; font-size:0.92rem; }
  .tag-row { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:24px; }
  .tag { background:var(--sand-dark); border:1px solid var(--border); border-radius:99px; padding:6px 14px; font-size:0.82rem; font-weight:500; color:var(--ink-soft); }
  .booking-form-inner { background:var(--sand); border-radius:var(--radius); padding:24px; }
  .booking-form-inner h4 { font-size:1rem; font-weight:700; color:var(--ink); margin-bottom:16px; }
  .booking-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; margin-bottom:14px; }
  .booking-input { width:100%; padding:11px 14px; border:1.5px solid var(--border); border-radius:var(--radius-sm); font-size:0.88rem; font-family:'DM Sans',sans-serif; color:var(--ink); background:var(--white); outline:none; transition:border-color 0.2s; }
  .booking-input:focus { border-color:var(--gold); }
  .price-summary { background:var(--white); border-radius:var(--radius-sm); padding:16px; margin-bottom:14px; border:1px solid var(--border); }
  .summary-row { display:flex; justify-content:space-between; font-size:0.85rem; color:var(--muted); margin-bottom:6px; }
  .summary-total { display:flex; justify-content:space-between; font-weight:700; font-size:1rem; color:var(--ink); border-top:1px solid var(--border); padding-top:10px; margin-top:4px; }
  .book-btn { width:100%; padding:14px; background:var(--ink); color:var(--white); border:none; border-radius:var(--radius-sm); font-weight:700; font-size:0.95rem; cursor:pointer; transition:all 0.2s; font-family:'DM Sans',sans-serif; letter-spacing:0.02em; }
  .book-btn:hover { background:var(--gold); color:var(--ink); }
  .login-prompt { text-align:center; padding:16px; background:var(--sand-dark); border-radius:var(--radius-sm); }
  .login-prompt p { color:var(--muted); font-size:0.88rem; margin-bottom:10px; }

  /* ── REVIEWS ── */
  .reviews-section { border-top:1px solid var(--border); padding-top:24px; margin-top:24px; }
  .review-card { background:var(--sand); border-radius:12px; padding:16px; margin-bottom:10px; border:1px solid var(--border); }
  .review-head { display:flex; align-items:center; gap:10px; margin-bottom:8px; }
  .avatar { width:34px; height:34px; border-radius:50%; background:var(--ink); color:white; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:0.85rem; flex-shrink:0; }
  .review-text { font-size:0.85rem; color:var(--muted); line-height:1.6; font-style:italic; }

  /* ── AUTH CARDS ── */
  .auth-wrap { max-width:420px; margin:60px auto; padding:0 20px; }
  .auth-card { background:var(--white); border-radius:var(--radius); border:1px solid var(--border); padding:40px; box-shadow:var(--shadow); }
  .auth-title { font-family:'DM Serif Display',serif; font-size:1.8rem; color:var(--ink); margin-bottom:6px; }
  .auth-sub { color:var(--muted); font-size:0.88rem; margin-bottom:28px; }
  .auth-input { width:100%; padding:12px 14px; border:1.5px solid var(--border); border-radius:var(--radius-sm); font-size:0.9rem; font-family:'DM Sans',sans-serif; color:var(--ink); background:var(--sand); outline:none; transition:border-color 0.2s; margin-bottom:14px; }
  .auth-input:focus { border-color:var(--gold); background:var(--white); }
  .auth-btn { width:100%; padding:13px; background:var(--ink); color:white; border:none; border-radius:var(--radius-sm); font-weight:700; font-size:0.95rem; cursor:pointer; transition:all 0.2s; font-family:'DM Sans',sans-serif; margin-bottom:14px; }
  .auth-btn:hover { background:var(--ink-soft); }
  .auth-link-row { text-align:center; font-size:0.83rem; color:var(--muted); }
  .auth-link { background:none; border:none; color:var(--gold-dark); font-weight:700; cursor:pointer; font-size:0.83rem; font-family:'DM Sans',sans-serif; }

  /* ── MY BOOKINGS ── */
  .booking-item { background:var(--white); border-radius:var(--radius); border:1px solid var(--border); padding:24px 28px; display:flex; justify-content:space-between; align-items:center; transition:box-shadow 0.2s; margin-bottom:16px; }
  .booking-item:hover { box-shadow:var(--shadow); }
  .booking-room { font-size:1.1rem; font-weight:700; color:var(--ink); margin-bottom:4px; }
  .booking-dates { font-size:0.85rem; color:var(--muted); }
  .status-pill { display:inline-block; padding:3px 12px; border-radius:99px; font-size:0.72rem; font-weight:700; letter-spacing:0.05em; }
  .status-upcoming { background:#fef9c3; color:#854d0e; }
  .status-checked { background:#dbeafe; color:#1d4ed8; }
  .status-completed { background:#dcfce7; color:#166534; }
  .booking-price { font-family:'DM Serif Display',serif; font-size:1.5rem; color:var(--ink); text-align:right; }
  .cancel-btn { background:#fee2e2; color:#dc2626; border:none; border-radius:var(--radius-sm); padding:7px 14px; font-size:0.78rem; font-weight:700; cursor:pointer; font-family:'DM Sans',sans-serif; margin-top:8px; }
  .print-btn { background:var(--sand-dark); color:var(--ink-soft); border:1px solid var(--border); border-radius:var(--radius-sm); padding:7px 14px; font-size:0.78rem; font-weight:600; cursor:pointer; font-family:'DM Sans',sans-serif; margin-top:8px; margin-right:6px; }

  /* ── PROFILE ── */
  .profile-stat-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; margin-bottom:24px; }
  .profile-stat { background:var(--white); border:1px solid var(--border); border-radius:var(--radius); padding:20px; text-align:center; }
  .profile-stat-icon { font-size:1.6rem; margin-bottom:8px; }
  .profile-stat-num { font-family:'DM Serif Display',serif; font-size:1.4rem; color:var(--ink); }
  .profile-stat-label { font-size:0.72rem; color:var(--muted); text-transform:uppercase; letter-spacing:0.06em; margin-top:2px; }

  /* ── FEEDBACK ── */
  .feedback-card { background:var(--white); border-radius:var(--radius); border:1px solid var(--border); padding:36px; }
  .star-selector { display:flex; gap:10px; justify-content:center; margin:12px 0; }
  .star-btn { font-size:2rem; cursor:pointer; transition:transform 0.15s; background:none; border:none; line-height:1; }
  .star-btn:hover { transform:scale(1.25); }
  .star-active { color:#f59e0b; }
  .star-inactive { color:var(--border-strong); }
  .feedback-textarea { width:100%; padding:12px 14px; border:1.5px solid var(--border); border-radius:var(--radius-sm); font-size:0.88rem; font-family:'DM Sans',sans-serif; color:var(--ink); background:var(--sand); outline:none; resize:vertical; min-height:110px; transition:border-color 0.2s; }
  .feedback-textarea:focus { border-color:var(--gold); background:var(--white); }
  .feedback-select { width:100%; padding:11px 14px; border:1.5px solid var(--border); border-radius:var(--radius-sm); font-size:0.88rem; font-family:'DM Sans',sans-serif; color:var(--ink); background:var(--sand); outline:none; appearance:none; margin-bottom:14px; }
  .feedback-select:focus { border-color:var(--gold); }

  /* ── FEATURES ── */
  .features-row { display:grid; grid-template-columns:repeat(3,1fr); gap:24px; max-width:1200px; margin:0 auto; padding:60px 5%; }
  .feature-card { background:var(--white); border:1px solid var(--border); border-radius:var(--radius); padding:28px; }
  .feature-icon { font-size:1.6rem; margin-bottom:14px; }
  .feature-title { font-weight:700; font-size:1rem; color:var(--ink); margin-bottom:6px; }
  .feature-desc { font-size:0.85rem; color:var(--muted); line-height:1.6; }

  /* ── FOOTER ── */
  .footer { background:var(--ink); color:rgba(255,255,255,0.4); padding:40px 5%; text-align:center; font-size:0.82rem; }
  .footer strong { color:rgba(255,255,255,0.7); }

  /* ── TOAST ── */
  .toast { position:fixed; top:24px; left:50%; transform:translateX(-50%); z-index:9999; padding:12px 24px; border-radius:99px; font-weight:600; font-size:0.88rem; display:flex; align-items:center; gap:8px; box-shadow:var(--shadow-lg); animation:toastIn 0.3s ease; white-space:nowrap; }
  .toast-success { background:var(--ink); color:white; }
  .toast-error { background:#dc2626; color:white; }

  /* ── SKELETON ── */
  .skeleton { background:linear-gradient(90deg,var(--sand-dark) 25%,var(--sand) 50%,var(--sand-dark) 75%); background-size:200% 100%; animation:shimmer 1.5s infinite; border-radius:8px; }

  /* ── EMPTY ── */
  .empty-state { text-align:center; padding:64px 20px; color:var(--muted); }
  .empty-state-icon { font-size:3rem; margin-bottom:16px; }
  .empty-title { font-size:1.1rem; font-weight:600; color:var(--ink); margin-bottom:8px; }

  /* ── FIELD LABEL ── */
  .field-label { display:block; font-size:0.72rem; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:var(--muted); margin-bottom:7px; }

  /* ── PRICE HISTORY ── */
  .price-bar-wrap { background:var(--sand); border-radius:12px; padding:16px; margin-bottom:20px; }
  .price-bars { display:flex; align-items:flex-end; gap:5px; height:60px; }
  .price-bar { flex:1; border-radius:4px 4px 0 0; background:var(--gold); opacity:0.7; min-height:4px; transition:opacity 0.2s; }
  .price-bar:hover { opacity:1; }

  @media(max-width:768px) {
    .hero-grid { grid-template-columns:1fr; gap:40px; }
    .hero-card { display:none; }
    .search-grid { grid-template-columns:1fr 1fr; }
    .booking-grid { grid-template-columns:1fr; }
    .profile-stat-grid { grid-template-columns:1fr; }
    .features-row { grid-template-columns:1fr; }
    .booking-item { flex-direction:column; align-items:flex-start; gap:16px; }
  }
`;

// ─── MOCK DATA ────────────────────────────────────────────────────────────────
const MOCK_ROOMS = [
  { id: 1, room_number: "101", current_price: "280", avg_rating: 4.8, review_count: 24, image: null,
    room_type: { name: "Grand Deluxe Suite", view_type: "Ocean View", bed_type: "King Bed", capacity: 2, description: "Sweeping panoramic views with handcrafted furnishings and a private balcony. A sanctuary of refined luxury.", amenities: [{icon:"🛁",name:"Soaking Tub"},{icon:"🍾",name:"Minibar"},{icon:"📺",name:"4K Smart TV"},{icon:"🌿",name:"Botanicals"}] }},
  { id: 2, room_number: "205", current_price: "420", avg_rating: 5.0, review_count: 11, image: null,
    room_type: { name: "Penthouse Retreat", view_type: "City Panorama", bed_type: "Super King", capacity: 4, description: "An entire floor of unparalleled elegance. Floor-to-ceiling windows frame the city skyline from a rarefied altitude.", amenities: [{icon:"♨️",name:"Private Jacuzzi"},{icon:"🍳",name:"Kitchenette"},{icon:"🏋️",name:"Gym Access"},{icon:"🛎️",name:"Butler Service"},{icon:"🍷",name:"Wine Cellar"}] }},
  { id: 3, room_number: "312", current_price: "195", avg_rating: 4.6, review_count: 38, image: null,
    room_type: { name: "Garden Terrace", view_type: "Garden View", bed_type: "Queen Bed", capacity: 2, description: "Step onto your private terrace overlooking manicured gardens. A peaceful refuge with natural light.", amenities: [{icon:"🌺",name:"Private Terrace"},{icon:"☕",name:"Espresso Bar"},{icon:"🛁",name:"Rain Shower"}] }},
  { id: 4, room_number: "418", current_price: "340", avg_rating: 4.7, review_count: 19, image: null,
    room_type: { name: "Executive Loft", view_type: "Skyline View", bed_type: "King Bed", capacity: 3, description: "A contemporary loft with soaring ceilings and a dedicated workspace. Perfect for the discerning business traveler.", amenities: [{icon:"💼",name:"Work Desk"},{icon:"🖨️",name:"Business Center"},{icon:"🍳",name:"Kitchenette"},{icon:"🍾",name:"Minibar"}] }},
];

const MOCK_REVIEWS = [
  { id:1, username:"Sarah M.", rating:5, comment:"Absolutely stunning. The AI-based pricing meant we got a fantastic rate and the room exceeded every expectation." },
  { id:2, username:"James T.", rating:4, comment:"Beautifully designed space, impeccable service. Will definitely return on our next trip." },
];

// ─── HELPERS ─────────────────────────────────────────────────────────────────
const Stars = ({ r, size="sm" }) => {
  const f = Math.round(r || 0);
  return <span className="stars" style={{ fontSize: size === "lg" ? "1rem" : "0.82rem" }}>{"★".repeat(f)}{"☆".repeat(5 - f)}</span>;
};

const StatusPill = ({ s }) => {
  const cls = s === "Completed" ? "status-completed" : s === "Checked In" ? "status-checked" : "status-upcoming";
  return <span className={`status-pill ${cls}`}>{s}</span>;
};

const Skeleton = ({ h = 220 }) => (
  <div className="room-card">
    <div className="skeleton" style={{ height: h }} />
    <div className="room-body">
      <div className="skeleton" style={{ height: 18, width: "70%", marginBottom: 10 }} />
      <div className="skeleton" style={{ height: 14, width: "50%", marginBottom: 18 }} />
      <div className="skeleton" style={{ height: 36 }} />
    </div>
  </div>
);

// ─── API BASE ─────────────────────────────────────────────────────────────────
const API = "http://127.0.0.1:8000";

// ─── MAIN APP ────────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState("home");
  const [user, setUser] = useState(null);
  const [rooms, setRooms] = useState(MOCK_ROOMS);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ occupancy_rate: 72, is_high_demand: true });
  const [viewingRoom, setViewingRoom] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [searchForm, setSearchForm] = useState({ checkIn: "", checkOut: "", guests: 1 });
  const [bookingForm, setBookingForm] = useState({ guestName: "", phone: "", icOrPassport: "", checkIn: "", checkOut: "" });
  const [authData, setAuthData] = useState({ username: "", email: "", password: "" });
  const [feedbackForm, setFeedbackForm] = useState({ name: "", email: "", category: "general", message: "", rating: 0 });
  const [myBookings, setMyBookings] = useState([]);
  const [profile, setProfile] = useState(null);
  const [profileForm, setProfileForm] = useState({ email: "", current_password: "", new_password: "" });
  const [roomFilter, setRoomFilter] = useState({ type: "all", maxPrice: "", sortBy: "default" });
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" });
  const [hoverRating, setHoverRating] = useState(0);
  const [bookingToCancel, setBookingToCancel] = useState(null);
  const [reviews, setReviews] = useState([]);
  const typewriterTexts = ["Driven by Intelligence.", "Powered by LSTM AI.", "Your Perfect Stay Awaits.", "Smart Pricing, Every Night."];
  const [typeIdx, setTypeIdx] = useState(0);
  const [typeChar, setTypeChar] = useState(0);
  const [typeDir, setTypeDir] = useState(1);
  const today = new Date().toISOString().split("T")[0];

  // ── Typewriter ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => {
      const target = typewriterTexts[typeIdx];
      if (typeDir === 1) {
        if (typeChar < target.length) setTypeChar(c => c + 1);
        else { setTimeout(() => setTypeDir(-1), 1400); clearInterval(t); }
      } else {
        if (typeChar > 0) setTypeChar(c => c - 1);
        else { setTypeDir(1); setTypeIdx(i => (i + 1) % typewriterTexts.length); clearInterval(t); }
      }
    }, typeDir === 1 ? 55 : 30);
    return () => clearInterval(t);
  }, [typeChar, typeDir, typeIdx]);

  // ── Data Fetchers ────────────────────────────────────────────────────────────
  const fetchRooms = () => {
    setLoading(true);
    fetch(`${API}/api/rooms/`)
      .then(r => r.json())
      .then(d => { setRooms(d); setLoading(false); })
      .catch(() => setLoading(false));
  };

  const fetchStats = () => {
    fetch(`${API}/api/stats/`)
      .then(r => r.json())
      .then(d => setStats(d))
      .catch(() => {});
  };

  const fetchMyBookings = (token) => {
    fetch(`${API}/api/my-bookings/`, { headers: { Authorization: `Token ${token}` } })
      .then(r => r.json())
      .then(d => setMyBookings(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  const fetchProfile = (token) => {
  fetch(`${API}/api/profile/`, { headers: { Authorization: `Token ${token}` } })
    .then(r => r.json())
    .then(d => {
      if (d.username) {  // guard: only set if it looks like a real profile
        setProfile(d);
        setProfileForm({ email: d.email || "", current_password: "", new_password: "" });
      }
    })
    .catch(err => console.error("fetchProfile failed:", err));
};

  const fetchRoomReviews = (roomId) => {
    fetch(`${API}/api/rooms/${roomId}/reviews/`)
      .then(r => r.json())
      .then(d => setReviews(Array.isArray(d) ? d : []))
      .catch(() => {});
  };

  // ── On mount: load rooms & stats ─────────────────────────────────────────────
  useEffect(() => { fetchRooms(); fetchStats(); }, []);

  // Reset authData when switching auth views
  useEffect(() => {
    if (["login", "register", "forgot"].includes(view)) {
      setAuthData({ username: "", email: "", password: "" });
    }
  }, [view]);

  // ── Toast helper ─────────────────────────────────────────────────────────────
  const showToast = (msg, type = "success") => {
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast({ show: false, message: "", type: "success" }), 3000);
  };

  // ── Auth: Login / Register ────────────────────────────────────────────────────
  const handleAuth = (mode) => {
    if (!authData.username || !authData.password) { showToast("Please fill in all fields.", "error"); return; }
    const endpoint = mode === "login" ? `${API}/api/login/` : `${API}/api/register/`;
    const body = mode === "login"
      ? { username: authData.username, password: authData.password }
      : { username: authData.username, email: authData.email, password: authData.password };

    fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(async r => {
        const d = await r.json();
        if (r.ok) {
          const loggedIn = { username: authData.username, token: d.token, is_staff: d.is_staff, is_superuser: d.is_superuser };
          setUser(loggedIn);
          fetchMyBookings(d.token);
          fetchProfile(d.token);
          showToast(mode === "login" ? `Welcome back, ${authData.username}! 🎉` : `Account created! Welcome, ${authData.username}! 🎉`);
          setAuthData({ username: "", email: "", password: "" });
          setView("home");
        } else {
          showToast(d.error || d.detail || "Authentication failed.", "error");
        }
      })
      .catch(() => showToast("Network error. Please try again.", "error"));
  };

  // ── Logout ───────────────────────────────────────────────────────────────────
  const logout = () => { setUser(null); setMyBookings([]); setProfile(null); setAuthData({ username: "", email: "", password: "" }); setView("home"); showToast("See you next time!"); };

  const nights = (() => {
    if (!bookingForm.checkIn || !bookingForm.checkOut || !selectedRoom) return 0;
    const d = (new Date(bookingForm.checkOut) - new Date(bookingForm.checkIn)) / (1000*3600*24);
    return d > 0 ? d : 0;
  })();
  const totalPrice = nights * parseFloat(selectedRoom?.current_price || 0);

  // ── Book Room (create payment intent & booking) ───────────────────────────────
  const handleBook = () => {
    if (!user) { setViewingRoom(null); setView("login"); return; }
    if (!bookingForm.guestName || !bookingForm.icOrPassport || !bookingForm.checkIn || !bookingForm.checkOut) { showToast("Please fill in all booking details including Legal Name, Contact, and IC/Passport.", "error"); return; }
    if (nights <= 0) { showToast("Check-out must be after check-in.", "error"); return; }

    fetch(`${API}/api/create-payment-intent/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Token ${user.token}` },
      body: JSON.stringify({
        room_id: selectedRoom.id,
        check_in: bookingForm.checkIn,
        check_out: bookingForm.checkOut,
        guest_name: bookingForm.guestName,
        phone_number: bookingForm.phone || "0000000000",
        ic_or_passport: bookingForm.icOrPassport,
      }),
    })
      .then(async r => {
        const d = await r.json();
        if (r.ok) {
          showToast("Booking confirmed! Check your email for details. 🎊");
          setViewingRoom(null);
          setSelectedRoom(null);
          setBookingForm({ guestName: "", phone: "", icOrPassport: "", checkIn: "", checkOut: "" });
          fetchMyBookings(user.token);
          fetchRooms();
        } else {
          showToast(d.error || "Booking failed. Please try again.", "error");
        }
      })
      .catch(() => showToast("Network error. Please try again.", "error"));
  };

  // ── Cancel Booking ────────────────────────────────────────────────────────────
  const handleCancelBooking = (bookingId) => setBookingToCancel(bookingId);

  const confirmCancelBooking = () => {
    if (!bookingToCancel) return;
    fetch(`${API}/api/bookings/${bookingToCancel}/cancel/`, {
      method: "DELETE",
      headers: { Authorization: `Token ${user.token}` },
    })
      .then(async r => {
        const d = await r.json();
        if (r.ok) {
          showToast("Booking cancelled successfully! ✓");
          fetchMyBookings(user.token);
          fetchRooms();
        } else {
          showToast(d.error || "Failed to cancel booking.", "error");
        }
        setBookingToCancel(null);
      })
      .catch(() => { showToast("Network error.", "error"); setBookingToCancel(null); });
  };

  // ── Update Profile ────────────────────────────────────────────────────────────
  const handleSaveProfile = () => {
    if (!profileForm.email) { showToast("Email cannot be empty.", "error"); return; }
    const isEmailChanged = profile && profileForm.email !== profile.email;
    if ((isEmailChanged || profileForm.new_password) && !profileForm.current_password) {
      showToast("Please enter your current password to update email or password.", "error");
      return;
    }
    const payload = { email: profileForm.email };
    if (profileForm.current_password) { payload.current_password = profileForm.current_password; }
    if (profileForm.new_password) { payload.new_password = profileForm.new_password; }

    fetch(`${API}/api/profile/`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Token ${user.token}` },
      body: JSON.stringify(payload),
    })
      .then(async r => {
        const d = await r.json();
        if (r.ok) {
          showToast("Profile updated successfully! ✓");
          const token = d.new_token || user.token;
          if (d.new_token) {
            const updatedUser = { ...user, token: d.new_token };
            setUser(updatedUser); localStorage.setItem("user", JSON.stringify(updatedUser));
          }
          fetchProfile(token);
          setProfileForm(f => ({ ...f, current_password: "", new_password: "" }));
        }
        else { showToast(d.error || "Failed to update profile.", "error"); }
      })
      .catch(() => showToast("Network error.", "error"));
  };

  // ── Submit Feedback ───────────────────────────────────────────────────────────
  const handleSubmitFeedback = () => {
    if (!feedbackForm.rating) { showToast("Please select a rating.", "error"); return; }
    if (!feedbackForm.name || !feedbackForm.email || !feedbackForm.message) { showToast("Please fill in all fields.", "error"); return; }
    fetch(`${API}/api/feedback/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: `Token ${user.token}` } : {}) },
      body: JSON.stringify(feedbackForm),
    })
      .then(async r => {
        if (r.ok) { showToast("Thank you for your feedback! 🎉"); setFeedbackForm({ name: "", email: "", category: "general", message: "", rating: 0 }); }
        else { const d = await r.json(); showToast(d.error || "Failed to submit feedback.", "error"); }
      })
      .catch(() => showToast("Network error.", "error"));
  };

  // ── Submit Review ─────────────────────────────────────────────────────────────
  const handleSubmitReview = () => {
    if (!reviewForm.comment.trim()) { showToast("Please write a comment.", "error"); return; }
    if (!viewingRoom) return;
    fetch(`${API}/api/reviews/create/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Token ${user.token}` },
      body: JSON.stringify({ room_id: viewingRoom.id, rating: reviewForm.rating, comment: reviewForm.comment }),
    })
      .then(async r => {
        if (r.ok) {
          showToast("⭐ Thank you for your review!");
          setReviewForm({ rating: 5, comment: "" });
          fetchRoomReviews(viewingRoom.id);
        } else {
          const d = await r.json();
          showToast(d.error || "Failed to submit review.", "error");
        }
      })
      .catch(() => showToast("Network error.", "error"));
  };

  // ── Date Search (filter rooms by availability) ────────────────────────────────
  const handleDateSearch = () => {
    if (!searchForm.checkIn || !searchForm.checkOut) { showToast("Please select both dates.", "error"); return; }
    setLoading(true);
    fetch(`${API}/api/rooms/?check_in=${searchForm.checkIn}&check_out=${searchForm.checkOut}`)
      .then(r => r.json())
      .then(d => { setRooms(d); setLoading(false); showToast(`Showing available rooms for your dates.`); })
      .catch(() => { setLoading(false); showToast("Could not fetch rooms.", "error"); });
  };

  // ── Forgot Password ───────────────────────────────────────────────────────────
  const handleForgotPassword = () => {
    if (!authData.email) { showToast("Please enter your email address.", "error"); return; }
    fetch(`${API}/api/forgot-password/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: authData.email }),
    })
      .then(async r => {
        const d = await r.json();
        if (r.ok) { showToast(d.message || "Reset link sent to your email 📧"); setView("login"); }
        else { showToast("Failed to process request.", "error"); }
      })
      .catch(() => showToast("Network error.", "error"));
  };

  // ── Print Receipt ─────────────────────────────────────────────────────────────
  const handlePrintReceipt = (booking) => {
    const win = window.open("", "_blank");
    win.document.write(`
      <html><head><title>Receipt - Booking #${booking.id}</title>
      <style>body{font-family:sans-serif;padding:40px;max-width:600px;margin:0 auto}h1{color:#1A1A2E}table{width:100%;border-collapse:collapse;margin-top:20px}td{padding:10px;border-bottom:1px solid #eee}.total{font-weight:bold;font-size:1.2rem}</style>
      </head><body>
      <h1>🏨 SmartStay Receipt</h1>
      <p><strong>Booking #${booking.id}</strong></p>
      <table>
        <tr><td>Room</td><td>${booking.room_type} — Room ${booking.room_number}</td></tr>
        <tr><td>Check-in</td><td>${new Date(booking.check_in).toLocaleDateString("en-MY",{day:"2-digit",month:"short",year:"numeric"})}</td></tr>
        <tr><td>Check-out</td><td>${new Date(booking.check_out).toLocaleDateString("en-MY",{day:"2-digit",month:"short",year:"numeric"})}</td></tr>
        <tr><td>Status</td><td>${booking.status}</td></tr>
        <tr class="total"><td>Total Paid</td><td>RM ${booking.total_price}</td></tr>
      </table>
      <p style="margin-top:30px;color:#999;font-size:0.8rem">Thank you for choosing SmartStay. Generated ${new Date().toLocaleString()}</p>
      </body></html>
    `);
    win.document.close();
    win.print();
  };

  const filteredRooms = rooms
    .filter(r => roomFilter.type === "all" || r.room_type.name === roomFilter.type)
    .filter(r => !roomFilter.maxPrice || parseFloat(r.current_price) < parseFloat(roomFilter.maxPrice))
    .sort((a, b) => {
      if (roomFilter.sortBy === "price_asc") return parseFloat(a.current_price) - parseFloat(b.current_price);
      if (roomFilter.sortBy === "price_desc") return parseFloat(b.current_price) - parseFloat(a.current_price);
      if (roomFilter.sortBy === "rating") return (b.avg_rating || 0) - (a.avg_rating || 0);
      return 0;
    });

  const hasFilter = roomFilter.type !== "all" || roomFilter.maxPrice || roomFilter.sortBy !== "default";

  return (
    <>
      <style>{FONTS + CSS}</style>
      {toast.show && <div className={`toast toast-${toast.type}`}>{toast.type === "success" ? "✓" : "!"} {toast.message}</div>}

      {/* TOP BAR */}
      <div className="topbar">
        <span>📡 <strong>Live Status:</strong> {stats.occupancy_rate}% Occupancy</span>
        {stats.is_high_demand && <span className="badge-demand">HIGH DEMAND</span>}
        <span className="online-dot"><span className="dot" /> System Online</span>
      </div>

      {/* NAV */}
      <nav className="nav">
        <div className="logo" onClick={() => setView("home")}>SMART<span>STAY</span>.AI</div>
        <div className="nav-links">
          {user ? (
            <>
              <button className={`nav-btn${view === "home" ? " active" : ""}`} onClick={() => setView("home")}>Home</button>
              <button className={`nav-btn${view === "bookings" ? " active" : ""}`} onClick={() => { setView("bookings"); fetchMyBookings(user.token); }}>My Bookings</button>
              <button className={`nav-btn${view === "profile" ? " active" : ""}`} onClick={() => { setView("profile"); fetchProfile(user.token); }}>Profile</button>
              <button className={`nav-btn${view === "feedback" ? " active" : ""}`} onClick={() => setView("feedback")}>Feedback</button>
              <span className="user-chip">Hi, {user.username} 👋</span>
              <button className="nav-btn" onClick={logout} style={{ color: "#dc2626" }}>Logout</button>
            </>
          ) : (
            <>
              <button className="nav-btn btn-outline" onClick={() => setView("login")}>Sign In</button>
              <button className="nav-btn btn-primary" onClick={() => setView("register")}>Get Started</button>
            </>
          )}
        </div>
      </nav>

      {/* ─────────────────── HOME ─────────────────── */}
      {view === "home" && (
        <>
          {/* HERO */}
          <section className="hero">
            <div className="hero-bg" />
            <div className="hero-grid fade-up">
              <div>
                <div className="hero-eyebrow">✦ AI-Powered Hotel Platform</div>
                <h1 className="hero-h1">
                  The Future<br />of <em>{typewriterTexts[typeIdx].slice(0, typeChar)}</em><span style={{ opacity: Math.round(Date.now() / 600) % 2 ? 1 : 0, color: "var(--gold)" }}>|</span>
                </h1>
                <p className="hero-sub">Our LSTM-powered AI analyses real-time demand to deliver the most competitive rates for every suite — automatically.</p>
                <div className="hero-actions">
                  <button className="hero-cta" onClick={() => document.getElementById("rooms")?.scrollIntoView({ behavior: "smooth" })}>Explore Suites</button>
                  {!user && <button className="hero-ghost" onClick={() => setView("register")}>Create Account →</button>}
                </div>
                <div className="hero-stats">
                  <div><div className="stat-num">98%</div><div className="stat-label">Guest Satisfaction</div></div>
                  <div><div className="stat-num">2.4k</div><div className="stat-label">Stays Booked</div></div>
                  <div><div className="stat-num">4.9★</div><div className="stat-label">Avg Rating</div></div>
                </div>
              </div>
              {/* Floating Room Preview */}
              <div className="hero-card fade-up-2">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
                  <span style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.5)", textTransform: "uppercase", letterSpacing: "0.08em" }}>Featured Suite</span>
                  <span className="ai-badge">🤖 AI-Priced</span>
                </div>
                <div className="hero-room-img">🏨</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.75rem", marginBottom: "4px" }}>Penthouse Retreat · City View</div>
                    <div style={{ color: "white", fontWeight: 700, fontSize: "1rem" }}>Super King · 4 Guests</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div className="price-label" style={{ color: "rgba(255,255,255,0.4)" }}>per night</div>
                    <div className="price-big">RM 420</div>
                  </div>
                </div>
                <div className="amenity-row">
                  {["♨️ Jacuzzi","🛎️ Butler","🍷 Wine Cellar","🏋️ Gym"].map(a => <span key={a} className="amenity-pill">{a}</span>)}
                </div>
                <button className="hero-cta" style={{ marginTop: "18px", width: "100%", padding: "12px" }} onClick={() => { setViewingRoom(MOCK_ROOMS[1]); setSelectedRoom(MOCK_ROOMS[1]); }}>View Details</button>
              </div>
            </div>
          </section>

          {/* SEARCH */}
          <div className="search-wrap fade-up-3">
            <div className="search-card">
              <div className="search-grid">
                <div className="field"><label>Check-in</label><input type="date" min={today} value={searchForm.checkIn} onChange={e => setSearchForm({ ...searchForm, checkIn: e.target.value })} /></div>
                <div className="field"><label>Check-out</label><input type="date" min={searchForm.checkIn || today} value={searchForm.checkOut} onChange={e => setSearchForm({ ...searchForm, checkOut: e.target.value })} /></div>
                <div className="field"><label>Guests</label><input type="number" min={1} max={10} value={searchForm.guests} onChange={e => setSearchForm({ ...searchForm, guests: +e.target.value })} style={{ width: "80px" }} /></div>
                <button className="search-btn" onClick={handleDateSearch}>Search</button>
              </div>
            </div>
          </div>

          {/* FEATURES */}
          <div className="features-row">
            {[
              { icon: "🤖", t: "AI Smart Pricing", d: "LSTM neural networks adjust rates in real-time based on occupancy, season, and demand patterns." },
              { icon: "⚡", t: "Instant Confirmation", d: "Skip the wait — our automated reservation engine confirms and processes bookings in seconds." },
              { icon: "📊", t: "Live Analytics", d: "Track availability, pricing trends, and hotel stats with our integrated real-time dashboard." },
            ].map(f => (
              <div key={f.t} className="feature-card">
                <div className="feature-icon">{f.icon}</div>
                <div className="feature-title">{f.t}</div>
                <div className="feature-desc">{f.d}</div>
              </div>
            ))}
          </div>

          {/* ROOMS */}
          <div id="rooms" style={{ background: "var(--sand-dark)", paddingBottom: "72px" }}>
            <div className="section">
              <div className="section-header">
                <h2 className="section-title">Available Suites</h2>
              </div>

              {/* FILTERS */}
              <div className="filter-row">
                <select className="filter-select" value={roomFilter.type} onChange={e => setRoomFilter({ ...roomFilter, type: e.target.value })}>
                  <option value="all">All Types</option>
                  {[...new Set(rooms.map(r => r.room_type.name))].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <select className="filter-select" value={roomFilter.maxPrice} onChange={e => setRoomFilter({ ...roomFilter, maxPrice: e.target.value })}>
                  <option value="">Any Price</option>
                  <option value="200">Under RM 200</option>
                  <option value="300">Under RM 300</option>
                  <option value="400">Under RM 400</option>
                  <option value="1000">Under RM 1,000</option>
                </select>
                <select className="filter-select" value={roomFilter.sortBy} onChange={e => setRoomFilter({ ...roomFilter, sortBy: e.target.value })}>
                  <option value="default">Sort: Default</option>
                  <option value="price_asc">Price: Low → High</option>
                  <option value="price_desc">Price: High → Low</option>
                  <option value="rating">By Rating ★</option>
                </select>
                {hasFilter && <button className="clear-btn" onClick={() => setRoomFilter({ type: "all", maxPrice: "", sortBy: "default" })}>✕ Clear</button>}
              </div>

              {loading ? (
                <div className="rooms-grid">{[1,2,3].map(i => <Skeleton key={i} />)}</div>
              ) : filteredRooms.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">🔍</div>
                  <div className="empty-title">No suites match your filters</div>
                  <p style={{ fontSize: "0.88rem", marginTop: 4 }}>Try adjusting your search criteria.</p>
                  <button className="view-btn" style={{ marginTop: 16 }} onClick={() => setRoomFilter({ type: "all", maxPrice: "", sortBy: "default" })}>Clear Filters</button>
                </div>
              ) : (
                <div className="rooms-grid">
                  {filteredRooms.map(room => (
                    <div key={room.id} className="room-card" onClick={() => { setViewingRoom(room); setSelectedRoom(room); fetchRoomReviews(room.id); }}>
                      <div className="room-img">
                        {room.image ? <img src={room.image.startsWith("http") ? room.image : `http://127.0.0.1:8000${room.image}`} alt="Suite" /> : <div className="room-img-placeholder">🏨</div>}
                        <div className="room-badge">👥 Up to {room.room_type.capacity}</div>
                        {stats.is_high_demand && <div className="room-demand">HIGH DEMAND</div>}
                      </div>
                      <div className="room-body">
                        <div className="room-meta">
                          <div className="room-name">{room.room_type.name}</div>
                          <div className="view-pill">{room.room_type.view_type || "City View"}</div>
                        </div>
                        <div className="room-sub">🛏️ {room.room_type.bed_type || "Standard Bed"}</div>
                        {room.avg_rating > 0 && (
                          <div style={{ marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
                            <Stars r={room.avg_rating} />
                            <span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{room.avg_rating.toFixed(1)} ({room.review_count})</span>
                          </div>
                        )}
                        {room.room_type.amenities?.length > 0 && (
                          <div className="amenities">
                            {room.room_type.amenities.slice(0, 4).map((a, i) => <span key={i} className="amenity-chip">{a.icon} {a.name}</span>)}
                            {room.room_type.amenities.length > 4 && <span className="amenity-chip">+{room.room_type.amenities.length - 4}</span>}
                          </div>
                        )}
                        <div className="room-footer">
                          <div>
                            <div className="room-price">RM {room.current_price}</div>
                            <div className="price-night">per night · AI-priced 🤖</div>
                          </div>
                          <button className="view-btn" onClick={e => { e.stopPropagation(); setViewingRoom(room); setSelectedRoom(room); fetchRoomReviews(room.id); }}>View Suite</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ─────────────────── MY BOOKINGS ─────────────────── */}
      {view === "bookings" && (
        <div style={{ maxWidth: 900, margin: "0 auto", padding: "48px 5%" }}>
          <h2 className="section-title" style={{ marginBottom: 28 }}>My Bookings</h2>
          {myBookings.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📅</div>
              <div className="empty-title">No bookings yet</div>
              <button className="view-btn" style={{ marginTop: 16 }} onClick={() => setView("home")}>Explore Suites</button>
            </div>
          ) : (
            myBookings.map(b => {
              const nights = Math.round((new Date(b.check_out) - new Date(b.check_in)) / (1000*3600*24));
              return (
                <div key={b.id} className="booking-item">
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                      <div className="booking-room">{b.room_type}</div>
                      <StatusPill s={b.status} />
                    </div>
                    <div className="booking-dates">🛏️ Room {b.room_number} &nbsp;·&nbsp; 📅 {new Date(b.check_in).toLocaleDateString("en-MY",{day:"2-digit",month:"short",year:"numeric"})} – {new Date(b.check_out).toLocaleDateString("en-MY",{day:"2-digit",month:"short",year:"numeric"})} &nbsp;·&nbsp; {nights} night{nights!==1?"s":""}</div>
                    <div style={{ marginTop: 10, display: "flex", gap: 6 }}>
                      <button className="print-btn" onClick={() => handlePrintReceipt(b)}>🖨️ Print Receipt</button>
                      {b.status === "Upcoming" && new Date(b.check_in) > new Date() && (
                        <button className="cancel-btn" onClick={() => handleCancelBooking(b.id)}>Cancel</button>
                      )}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div className="booking-price">RM {b.total_price}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>total paid</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── Cancel Booking Confirmation Modal ──────────────────────────────── */}
      {bookingToCancel && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", backgroundColor: "rgba(0,0,0,0.6)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 10000 }}>
          <div style={{ backgroundColor: "var(--white)", padding: "36px", borderRadius: "var(--radius)", width: "380px", boxShadow: "var(--shadow-lg)", textAlign: "center" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: "12px" }}>⚠️</div>
            <h2 style={{ marginTop: 0, color: "var(--ink)", fontFamily: "'DM Serif Display', serif", marginBottom: "10px" }}>Cancel Booking?</h2>
            <p style={{ color: "var(--muted)", marginBottom: "24px", fontSize: "0.9rem" }}>This cannot be undone. You may only cancel before the check-in date.</p>
            <div style={{ display: "flex", gap: "12px" }}>
              <button onClick={() => setBookingToCancel(null)} style={{ flex: 1, padding: "12px", backgroundColor: "var(--sand-dark)", color: "var(--ink)", border: "none", borderRadius: "var(--radius-sm)", cursor: "pointer", fontWeight: "700", fontFamily: "'DM Sans', sans-serif", fontSize: "0.9rem" }}>No, Keep It</button>
              <button onClick={confirmCancelBooking} style={{ flex: 1, padding: "12px", backgroundColor: "#dc2626", color: "white", border: "none", borderRadius: "var(--radius-sm)", cursor: "pointer", fontWeight: "700", fontFamily: "'DM Sans', sans-serif", fontSize: "0.9rem" }}>Yes, Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────── PROFILE ─────────────────── */}
      {view === "profile" && profile && (
        <div style={{ maxWidth: 700, margin: "0 auto", padding: "48px 5%" }}>
          <h2 className="section-title" style={{ marginBottom: 28 }}>My Profile</h2>
          <div className="profile-stat-grid">
            <div className="profile-stat"><div className="profile-stat-icon">👤</div><div className="profile-stat-num">{profile.username}</div><div className="profile-stat-label">Username</div></div>
            <div className="profile-stat"><div className="profile-stat-icon">🏨</div><div className="profile-stat-num">{profile.total_bookings}</div><div className="profile-stat-label">Total Stays</div></div>
            <div className="profile-stat"><div className="profile-stat-icon">📅</div><div className="profile-stat-num" style={{ fontSize: "1rem" }}>{profile.date_joined}</div><div className="profile-stat-label">Member Since</div></div>
          </div>
          <div className="auth-card">
            <div className="auth-title" style={{ fontSize: "1.2rem", marginBottom: 20 }}>Update Account</div>
            <label className="field-label">Email Address</label>
            <input className="auth-input" type="email" value={profileForm.email} onChange={e => setProfileForm({ ...profileForm, email: e.target.value })} />
            <label className="field-label">Current Password</label>
            <input className="auth-input" type="password" placeholder="Enter to change password" value={profileForm.current_password} onChange={e => setProfileForm({ ...profileForm, current_password: e.target.value })} />
            <label className="field-label">New Password</label>
            <input className="auth-input" type="password" placeholder="New password" value={profileForm.new_password} onChange={e => setProfileForm({ ...profileForm, new_password: e.target.value })} />
            <button className="auth-btn" onClick={handleSaveProfile}>Save Changes</button>
          </div>
        </div>
      )}

      {/* ─────────────────── FEEDBACK ─────────────────── */}
      {view === "feedback" && (
        <div style={{ maxWidth: 580, margin: "0 auto", padding: "48px 5%" }}>
          <div style={{ textAlign: "center", marginBottom: 32 }}>
            <h2 className="section-title">Share Your Feedback</h2>
            <p style={{ color: "var(--muted)", marginTop: 6, fontSize: "0.92rem" }}>Help us make SmartStay.AI even better</p>
          </div>
          <div className="feedback-card">
            <label className="field-label" style={{ textAlign: "center", display: "block" }}>Your Experience</label>
            <div className="star-selector">
              {[1,2,3,4,5].map(s => (
                <button key={s} className={`star-btn ${s <= (feedbackForm.rating) ? "star-active" : "star-inactive"}`}
                  onClick={() => setFeedbackForm({ ...feedbackForm, rating: s })}>★</button>
              ))}
            </div>
            {feedbackForm.rating > 0 && (
              <div style={{ textAlign: "center", fontSize: "0.85rem", fontWeight: 700, marginBottom: 20, color: ["","#dc2626","#f97316","#eab308","#84cc16","#10b981"][feedbackForm.rating] }}>
                {["","Terrible 😞","Poor 😕","Average 😐","Good 😊","Excellent 🤩"][feedbackForm.rating]}
              </div>
            )}
            <label className="field-label">Category</label>
            <select className="feedback-select" value={feedbackForm.category} onChange={e => setFeedbackForm({ ...feedbackForm, category: e.target.value })}>
              <option value="general">General</option><option value="booking">Booking</option>
              <option value="ui">Website / App</option><option value="pricing">Pricing</option><option value="support">Support</option>
            </select>
            <label className="field-label">Your Name</label>
            <input className="auth-input" placeholder="Name" value={feedbackForm.name} onChange={e => setFeedbackForm({ ...feedbackForm, name: e.target.value })} />
            <label className="field-label">Email</label>
            <input className="auth-input" type="email" placeholder="email@example.com" value={feedbackForm.email} onChange={e => setFeedbackForm({ ...feedbackForm, email: e.target.value })} />
            <label className="field-label">Message</label>
            <textarea className="feedback-textarea" placeholder="Tell us what you think..." value={feedbackForm.message} onChange={e => setFeedbackForm({ ...feedbackForm, message: e.target.value })} />
            <button className="auth-btn" style={{ marginTop: 16 }} onClick={handleSubmitFeedback}>Submit Feedback</button>
          </div>
        </div>
      )}

      {/* ─────────────────── LOGIN ─────────────────── */}
      {view === "login" && (
        <div className="auth-wrap">
          <div className="auth-card">
            <div className="auth-title">Welcome Back</div>
            <div className="auth-sub">Sign in to your SmartStay account</div>
            <label className="field-label">Username or Email</label>
            <input className="auth-input" placeholder="username" value={authData.username || ""} onChange={e => setAuthData({ ...authData, username: e.target.value })} />
            <label className="field-label">Password</label>
            <input className="auth-input" type="password" placeholder="••••••••" value={authData.password || ""} onChange={e => setAuthData({ ...authData, password: e.target.value })} />
            <button className="auth-btn" onClick={() => handleAuth("login")}>Sign In</button>
            <div className="auth-link-row" style={{ marginBottom: 10 }}>
              <button className="auth-link" onClick={() => setView("forgot")}>Forgot password?</button>
            </div>
            <div className="auth-link-row">
              Don't have an account?{" "}
              <button className="auth-link" onClick={() => setView("register")}>Create one</button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────── REGISTER ─────────────────── */}
      {view === "register" && (
        <div className="auth-wrap">
          <div className="auth-card">
            <div className="auth-title">Create Account</div>
            <div className="auth-sub">Join SmartStay.AI today</div>
            <label className="field-label">Username</label>
            <input className="auth-input" placeholder="username" value={authData.username || ""} onChange={e => setAuthData({ ...authData, username: e.target.value })} />
            <label className="field-label">Email</label>
            <input className="auth-input" type="email" placeholder="email@example.com" value={authData.email || ""} onChange={e => setAuthData({ ...authData, email: e.target.value })} />
            <label className="field-label">Password</label>
            <input className="auth-input" type="password" placeholder="Create a password" value={authData.password || ""} onChange={e => setAuthData({ ...authData, password: e.target.value })} />
            <button className="auth-btn" onClick={() => handleAuth("register")}>Create Account</button>
            <div className="auth-link-row">
              Already have an account?{" "}
              <button className="auth-link" onClick={() => setView("login")}>Sign in</button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────── FORGOT ─────────────────── */}
      {view === "forgot" && (
        <div className="auth-wrap">
          <div className="auth-card">
            <div className="auth-title">Reset Password</div>
            <div className="auth-sub">Enter your email to receive a reset link</div>
            <label className="field-label">Email Address</label>
            <input className="auth-input" type="email" placeholder="email@example.com" value={authData.email || ""} onChange={e => setAuthData({ ...authData, email: e.target.value })} />
            <button className="auth-btn" onClick={handleForgotPassword}>Send Reset Link</button>
            <div className="auth-link-row">
              <button className="auth-link" onClick={() => setView("login")}>← Back to Sign In</button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────── ROOM DETAIL MODAL ─────────────────── */}
      {viewingRoom && (
        <div className="modal-overlay" onClick={() => setViewingRoom(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-hero">
              {viewingRoom.image ? <img src={viewingRoom.image.startsWith("http") ? viewingRoom.image : `http://127.0.0.1:8000${viewingRoom.image}`} alt="Suite" /> : <div className="modal-hero-placeholder">🏨</div>}
              <button className="modal-close" onClick={() => setViewingRoom(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                <h2 className="modal-title">{viewingRoom.room_type.name}</h2>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "0.72rem", color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>AI Rate</div>
                  <div style={{ fontFamily: "DM Serif Display, serif", fontSize: "1.8rem", color: "var(--ink)" }}>RM {viewingRoom.current_price}</div>
                  <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>per night</div>
                </div>
              </div>

              <div className="modal-rating">
                <span style={{ color: "#2563eb", fontWeight: 600, fontSize: "0.88rem" }}>📍 {viewingRoom.room_type.view_type}</span>
                {viewingRoom.avg_rating > 0 && (
                  <><Stars r={viewingRoom.avg_rating} size="lg" /><span style={{ fontSize: "0.78rem", color: "var(--muted)" }}>{viewingRoom.avg_rating.toFixed(1)} · {viewingRoom.review_count} reviews</span></>
                )}
              </div>

              <p className="modal-desc">{viewingRoom.room_type.description}</p>

              <div className="tag-row">
                <span className="tag">🛏️ {viewingRoom.room_type.bed_type}</span>
                <span className="tag">👥 Up to {viewingRoom.room_type.capacity} guests</span>
                {viewingRoom.room_type.amenities?.map((a, i) => <span key={i} className="tag">{a.icon} {a.name}</span>)}
              </div>

              {/* BOOKING FORM */}
              <div className="booking-form-inner">
                <h4>Reserve This Suite</h4>
                <div className="booking-grid">
                  <div>
                    <label className="field-label">Guest Name</label>
                    <input className="booking-input" placeholder="Full name" value={bookingForm.guestName} onChange={e => setBookingForm({ ...bookingForm, guestName: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label">Phone</label>
                    <input className="booking-input" placeholder="+60 12-345 6789" value={bookingForm.phone} onChange={e => setBookingForm({ ...bookingForm, phone: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label">IC / Passport Number</label>
                    <input className="booking-input" placeholder="e.g. 950101-14-1234 or Passport No." value={bookingForm.icOrPassport} onChange={e => setBookingForm({ ...bookingForm, icOrPassport: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label">Check-in</label>
                    <input className="booking-input" type="date" min={today} value={bookingForm.checkIn} onChange={e => setBookingForm({ ...bookingForm, checkIn: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label">Check-out</label>
                    <input className="booking-input" type="date" min={bookingForm.checkIn || today} value={bookingForm.checkOut} onChange={e => setBookingForm({ ...bookingForm, checkOut: e.target.value })} />
                  </div>
                </div>
                {nights > 0 && (
                  <div className="price-summary">
                    <div className="summary-row"><span>RM {viewingRoom.current_price} × {nights} nights</span><span>RM {(parseFloat(viewingRoom.current_price) * nights).toFixed(2)}</span></div>
                    <div className="summary-row"><span>Taxes & fees</span><span>RM {(totalPrice * 0.06).toFixed(2)}</span></div>
                    <div className="summary-total"><span>Total</span><span>RM {(totalPrice * 1.06).toFixed(2)}</span></div>
                  </div>
                )}
                {user ? (
                  <button className="book-btn" onClick={handleBook}>Confirm Reservation →</button>
                ) : (
                  <div className="login-prompt">
                    <p>Sign in to complete your booking</p>
                    <button className="view-btn" onClick={() => { setViewingRoom(null); setView("login"); }}>Sign In to Book</button>
                  </div>
                )}
              </div>

              {/* REVIEWS */}
              <div className="reviews-section">
                <div style={{ fontWeight: 700, marginBottom: 14, color: "var(--ink)" }}>Guest Reviews ({reviews.length})</div>
                {reviews.map(r => (
                  <div key={r.id} className="review-card">
                    <div className="review-head">
                      <div className="avatar">{r.username[0]}</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "var(--ink)" }}>{r.username}</div>
                        <Stars r={r.rating} />
                      </div>
                      <div style={{ marginLeft: "auto", fontSize: "0.72rem", background: r.rating >= 4 ? "#dcfce7" : "#fee2e2", color: r.rating >= 4 ? "#166534" : "#991b1b", padding: "2px 10px", borderRadius: 99, fontWeight: 700 }}>{r.rating >= 4 ? "Excellent" : "Poor"}</div>
                    </div>
                    <div className="review-text">"{r.comment}"</div>
                  </div>
                ))}
                {user && (
                  <div style={{ marginTop: 16 }}>
                    <div style={{ fontWeight: 700, fontSize: "0.88rem", marginBottom: 8, color: "var(--ink)" }}>Write a Review</div>
                    <div style={{ display: "flex", gap: 4, marginBottom: 10 }}>
                      {[1,2,3,4,5].map(s => <button key={s} style={{ background: "none", border: "none", fontSize: "1.4rem", cursor: "pointer", color: s <= reviewForm.rating ? "#f59e0b" : "var(--border-strong)" }} onClick={() => setReviewForm({ ...reviewForm, rating: s })}>★</button>)}
                    </div>
                    <textarea className="feedback-textarea" style={{ minHeight: 80 }} placeholder="Share your experience..." value={reviewForm.comment} onChange={e => setReviewForm({ ...reviewForm, comment: e.target.value })} />
                    <button className="book-btn" style={{ marginTop: 10 }} onClick={handleSubmitReview}>Submit Review</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="footer">
        <p style={{ marginBottom: 4 }}><strong>SMARTSTAY.AI</strong> — AI-Assisted Hotel Management System</p>
        <p>Final Year Project · Multimedia University</p>
      </footer>
    </>
  );
}
