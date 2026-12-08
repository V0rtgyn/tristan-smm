/* ---------------------------------------------------------------------------
 * Tristan SMM — design system "dark neon glow".
 * Dipakai oleh landing page, dashboard, dan admin.
 * ------------------------------------------------------------------------- */

export const THEME_CSS = `
:root{
  color-scheme:dark;
  --bg:#05070f;
  --bg-2:#070c18;
  --panel:rgba(13,20,38,.72);
  --panel-solid:#0b1120;
  --panel-2:rgba(18,27,50,.66);
  --line:rgba(94,234,212,.12);
  --line-2:rgba(129,140,248,.16);
  --ink:#e7ecff;
  --ink-2:#a7b3d4;
  --muted:#6b7899;
  --neon-cyan:#22d3ee;
  --neon-teal:#2dd4bf;
  --neon-violet:#8b5cf6;
  --neon-pink:#f472b6;
  --neon-lime:#a3e635;
  --success:#34d399;
  --danger:#fb7185;
  --warning:#fbbf24;
  --info:#60a5fa;
  --grad:linear-gradient(135deg,#22d3ee 0%,#8b5cf6 55%,#f472b6 100%);
  --grad-soft:linear-gradient(135deg,rgba(34,211,238,.16),rgba(139,92,246,.16));
  --glow-cyan:0 0 0 1px rgba(34,211,238,.30),0 0 28px -4px rgba(34,211,238,.55);
  --glow-violet:0 0 0 1px rgba(139,92,246,.32),0 0 32px -6px rgba(139,92,246,.6);
  --radius:18px;
  --radius-sm:12px;
  --shadow:0 22px 60px -28px rgba(0,0,0,.9);
  --font:'Inter',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
  --mono:'JetBrains Mono',ui-monospace,'SF Mono',Menlo,monospace;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{
  font-family:var(--font);background:var(--bg);color:var(--ink);
  -webkit-font-smoothing:antialiased;line-height:1.55;min-height:100vh;
  background-image:
    radial-gradient(900px 600px at 80% -10%,rgba(139,92,246,.18),transparent 60%),
    radial-gradient(800px 500px at 8% 8%,rgba(34,211,238,.15),transparent 55%),
    radial-gradient(700px 700px at 50% 120%,rgba(244,114,182,.10),transparent 60%);
  background-attachment:fixed;
}
body::before{
  content:'';position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:.5;
  background-image:linear-gradient(rgba(94,234,212,.05) 1px,transparent 1px),
    linear-gradient(90deg,rgba(94,234,212,.05) 1px,transparent 1px);
  background-size:64px 64px;
  mask-image:radial-gradient(circle at 50% 30%,#000 0%,transparent 80%);
  -webkit-mask-image:radial-gradient(circle at 50% 30%,#000 0%,transparent 80%);
}
a{color:inherit;text-decoration:none}
img{max-width:100%;display:block}
button,input,select,textarea{font-family:inherit;font-size:inherit;color:inherit}
::selection{background:rgba(139,92,246,.4);color:#fff}

.wrap{width:min(1180px,calc(100% - 40px));margin:0 auto}
.wrap-narrow{width:min(880px,calc(100% - 40px));margin:0 auto}

/* ---------- Neon text & headings ---------- */
.neon-text{
  background:var(--grad);-webkit-background-clip:text;background-clip:text;
  color:transparent;filter:drop-shadow(0 0 18px rgba(139,92,246,.45));
}
.eyebrow{
  display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;
  letter-spacing:.14em;text-transform:uppercase;color:var(--neon-teal);
  padding:7px 14px;border-radius:999px;border:1px solid rgba(45,212,191,.28);
  background:rgba(45,212,191,.06);box-shadow:inset 0 0 20px -8px rgba(45,212,191,.6);
}
.eyebrow::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--neon-teal);
  box-shadow:0 0 10px 2px rgba(45,212,191,.9)}

h1,h2,h3,h4{line-height:1.15;font-weight:800;letter-spacing:-.02em}
h1{font-size:clamp(34px,5.2vw,64px)}
h2{font-size:clamp(26px,3.4vw,42px)}
h3{font-size:clamp(19px,2vw,24px)}
.lead{color:var(--ink-2);font-size:clamp(15px,1.5vw,18.5px);line-height:1.7;font-weight:400}
.muted{color:var(--muted)}
.small{font-size:13px}
.tiny{font-size:11.5px}

/* ---------- Nav ---------- */
.nav{position:sticky;top:0;z-index:50;backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);
  background:linear-gradient(180deg,rgba(5,7,15,.86),rgba(5,7,15,.55));
  border-bottom:1px solid var(--line)}
.nav-inner{display:flex;align-items:center;justify-content:space-between;height:70px;gap:20px}
.brand{display:flex;align-items:center;gap:11px;font-weight:800;font-size:18px;letter-spacing:-.01em}
.brand .logo{
  width:38px;height:38px;border-radius:11px;display:grid;place-items:center;flex:none;
  background:var(--grad);color:#05070f;font-weight:900;font-size:19px;
  box-shadow:0 0 24px -4px rgba(139,92,246,.8);
}
.brand small{display:block;font-size:10.5px;letter-spacing:.18em;color:var(--muted);font-weight:600;text-transform:uppercase}
.nav-links{display:flex;align-items:center;gap:6px}
.nav-links a{padding:9px 14px;border-radius:10px;font-size:14.5px;color:var(--ink-2);font-weight:500;transition:.18s}
.nav-links a:hover{color:#fff;background:rgba(139,92,246,.12)}
.nav-cta{display:flex;align-items:center;gap:10px}

/* ---------- Buttons ---------- */
.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:9px;cursor:pointer;
  padding:12px 22px;border-radius:12px;font-weight:700;font-size:14.5px;border:1px solid transparent;
  transition:transform .16s,box-shadow .2s,background .2s,opacity .2s;white-space:nowrap;
}
.btn:active{transform:translateY(1px) scale(.99)}
.btn-primary{background:var(--grad);color:#05070f;border:none;
  box-shadow:0 0 0 1px rgba(139,92,246,.4),0 14px 34px -12px rgba(139,92,246,.85)}
.btn-primary:hover{box-shadow:0 0 0 1px rgba(139,92,246,.6),0 18px 44px -10px rgba(34,211,238,.9);filter:brightness(1.06)}
.btn-ghost{background:rgba(255,255,255,.03);border:1px solid var(--line-2);color:var(--ink)}
.btn-ghost:hover{background:rgba(139,92,246,.14);border-color:rgba(139,92,246,.45)}
.btn-soft{background:rgba(34,211,238,.10);border:1px solid rgba(34,211,238,.28);color:var(--neon-cyan)}
.btn-soft:hover{background:rgba(34,211,238,.18);box-shadow:var(--glow-cyan)}
.btn-danger{background:rgba(251,113,133,.12);border:1px solid rgba(251,113,133,.35);color:var(--danger)}
.btn-danger:hover{background:rgba(251,113,133,.2)}
.btn-block{width:100%}
.btn-sm{padding:8px 14px;font-size:13px;border-radius:10px}
.btn-lg{padding:15px 30px;font-size:16px;border-radius:14px}
.btn[disabled]{opacity:.5;pointer-events:none}

/* ---------- Cards / panels ---------- */
.card{
  background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);
  padding:24px;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  box-shadow:var(--shadow);position:relative;overflow:hidden;
}
.card.glow::after{
  content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:radial-gradient(400px 200px at 100% 0%,rgba(139,92,246,.14),transparent 70%);
}
.card-pad-sm{padding:18px}
.grid{display:grid;gap:18px}
.grid-2{grid-template-columns:repeat(2,1fr)}
.grid-3{grid-template-columns:repeat(3,1fr)}
.grid-4{grid-template-columns:repeat(4,1fr)}
@media(max-width:900px){.grid-3,.grid-4{grid-template-columns:repeat(2,1fr)}}
@media(max-width:640px){.grid-2,.grid-3,.grid-4{grid-template-columns:1fr}}

/* ---------- Stat ---------- */
.stat{padding:22px}
.stat .k{font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);font-weight:600}
.stat .v{font-size:32px;font-weight:800;margin-top:8px;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.stat .v.neon{filter:drop-shadow(0 0 16px rgba(34,211,238,.5))}

/* ---------- Inputs ---------- */
.field{display:flex;flex-direction:column;gap:7px;margin-bottom:15px}
.field label{font-size:13px;font-weight:600;color:var(--ink-2)}
.field .hint{font-size:12px;color:var(--muted)}
.input,.field input,.field select,.field textarea{
  width:100%;padding:12px 14px;border-radius:11px;background:rgba(5,9,20,.7);
  border:1px solid rgba(129,140,248,.2);color:var(--ink);outline:none;transition:.18s;
}
.field input:focus,.field select:focus,.field textarea:focus,.input:focus{
  border-color:var(--neon-cyan);box-shadow:0 0 0 3px rgba(34,211,238,.15),0 0 22px -6px rgba(34,211,238,.6);
}
.field select{appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);
  background-position:calc(100% - 20px) 20px,calc(100% - 15px) 20px;background-size:5px 5px;background-repeat:no-repeat}
textarea{resize:vertical;min-height:90px}

/* ---------- Badges / pills ---------- */
.badge{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;border-radius:999px;
  font-size:12px;font-weight:600;border:1px solid transparent;white-space:nowrap}
.badge::before{content:'';width:6px;height:6px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}
.badge.pending{color:var(--warning);background:rgba(251,191,36,.1);border-color:rgba(251,191,36,.28)}
.badge.processing{color:var(--info);background:rgba(96,165,250,.1);border-color:rgba(96,165,250,.28)}
.badge.partial{color:var(--neon-teal);background:rgba(45,212,191,.1);border-color:rgba(45,212,191,.28)}
.badge.completed,.badge.paid{color:var(--success);background:rgba(52,211,153,.1);border-color:rgba(52,211,153,.3)}
.badge.canceled,.badge.failed,.badge.expired{color:var(--danger);background:rgba(251,113,133,.1);border-color:rgba(251,113,133,.28)}
.badge.refunded{color:var(--neon-violet);background:rgba(139,92,246,.12);border-color:rgba(139,92,246,.3)}
.badge.neutral{color:var(--ink-2);background:rgba(255,255,255,.04);border-color:var(--line)}
.badge.neutral::before{display:none}

/* ---------- Table ---------- */
.table-wrap{overflow-x:auto;border-radius:var(--radius-sm);border:1px solid var(--line)}
table.table{width:100%;border-collapse:collapse;font-size:13.5px}
.table th{text-align:left;padding:12px 14px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;
  color:var(--muted);font-weight:700;background:rgba(7,12,24,.7);border-bottom:1px solid var(--line);white-space:nowrap}
.table td{padding:13px 14px;border-bottom:1px solid rgba(94,234,212,.06);vertical-align:middle}
.table tr:last-child td{border-bottom:none}
.table tbody tr{transition:background .15s}
.table tbody tr:hover{background:rgba(139,92,246,.06)}
.mono{font-family:var(--mono);font-size:12.5px;letter-spacing:-.01em}
.tnum{font-variant-numeric:tabular-nums}

/* ---------- Alert / flash ---------- */
.alert{padding:13px 16px;border-radius:12px;font-size:14px;margin-bottom:16px;border:1px solid;display:flex;gap:10px;align-items:flex-start}
.alert.error{background:rgba(251,113,133,.1);border-color:rgba(251,113,133,.3);color:#ffd6dd}
.alert.ok{background:rgba(52,211,153,.1);border-color:rgba(52,211,153,.3);color:#c6ffe9}
.alert.info{background:rgba(96,165,250,.1);border-color:rgba(96,165,250,.3);color:#d4e6ff}

/* ---------- Dashboard shell ---------- */
.app{display:grid;grid-template-columns:248px 1fr;min-height:100vh}
.sidebar{position:sticky;top:0;height:100vh;padding:22px 16px;border-right:1px solid var(--line);
  background:linear-gradient(180deg,rgba(7,10,20,.96),rgba(5,7,15,.9));display:flex;flex-direction:column;gap:6px}
.sidebar .brand{margin:0 6px 20px}
.side-link{display:flex;align-items:center;gap:11px;padding:11px 13px;border-radius:11px;color:var(--ink-2);
  font-weight:600;font-size:14px;transition:.16s;border:1px solid transparent}
.side-link .ic{width:19px;text-align:center;font-size:15px;opacity:.9}
.side-link:hover{color:#fff;background:rgba(139,92,246,.12)}
.side-link.active{color:#fff;background:var(--grad-soft);border-color:rgba(34,211,238,.28);
  box-shadow:inset 0 0 26px -14px rgba(34,211,238,.9),0 0 18px -10px rgba(34,211,238,.8)}
.side-sep{height:1px;background:var(--line);margin:12px 6px}
.side-foot{margin-top:auto;padding-top:14px}
.main{padding:26px 30px 60px;min-width:0}
.page-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;margin-bottom:24px;flex-wrap:wrap}
.page-head h1{font-size:26px}
.page-head p{color:var(--muted);font-size:14px;margin-top:4px}
.mobile-toggle{display:none}
@media(max-width:860px){
  .app{grid-template-columns:1fr}
  .sidebar{position:fixed;left:0;top:0;z-index:80;width:260px;transform:translateX(-105%);transition:.25s;box-shadow:var(--shadow)}
  .sidebar.open{transform:none}
  .main{padding:20px 16px 60px}
  .mobile-toggle{display:inline-flex}
}

/* ---------- Landing hero ---------- */
.hero{position:relative;padding:72px 0 60px;overflow:hidden}
.hero .orb{position:absolute;border-radius:50%;filter:blur(80px);opacity:.55;pointer-events:none;z-index:-1}
.orb.o1{width:420px;height:420px;background:rgba(34,211,238,.4);top:-80px;right:2%}
.orb.o2{width:380px;height:380px;background:rgba(139,92,246,.45);bottom:-140px;left:-60px}
.orb.o3{width:280px;height:280px;background:rgba(244,114,182,.3);top:30%;left:45%}
.hero-grid{display:grid;grid-template-columns:1.05fr .95fr;gap:48px;align-items:center}
@media(max-width:920px){.hero-grid{grid-template-columns:1fr;gap:34px}}
.hero h1{margin:20px 0 18px}
.hero .lead{max-width:540px}
.hero-actions{display:flex;gap:14px;margin-top:28px;flex-wrap:wrap}
.hero-trust{display:flex;gap:26px;margin-top:38px;flex-wrap:wrap}
.hero-trust .t{display:flex;flex-direction:column}
.hero-trust .t b{font-size:26px;font-weight:800;font-variant-numeric:tabular-nums}
.hero-trust .t span{font-size:12.5px;color:var(--muted)}
.hero-visual{position:relative}
.hero-visual .float-card{
  background:var(--panel);border:1px solid var(--line-2);border-radius:20px;padding:20px;
  backdrop-filter:blur(16px);box-shadow:var(--shadow),0 0 40px -16px rgba(139,92,246,.6);
}
.float-card + .float-card{margin-top:-8px}

/* ---------- Feature grid ---------- */
.section{padding:70px 0}
.section-head{max-width:640px;margin-bottom:42px}
.section-head.center{margin-inline:auto;text-align:center}
.section-head h2{margin-top:14px}
.feature{transition:transform .2s,border-color .2s}
.feature:hover{transform:translateY(-4px);border-color:rgba(34,211,238,.3)}
.feature .ic{width:48px;height:48px;border-radius:13px;display:grid;place-items:center;font-size:22px;
  background:var(--grad-soft);border:1px solid var(--line-2);margin-bottom:16px;
  box-shadow:inset 0 0 22px -10px rgba(34,211,238,.9)}
.feature h3{font-size:18px;margin-bottom:8px}
.feature p{color:var(--muted);font-size:14px}

/* ---------- Steps ---------- */
.step{display:flex;gap:18px;align-items:flex-start}
.step .num{flex:none;width:44px;height:44px;border-radius:13px;display:grid;place-items:center;
  font-weight:800;font-size:17px;background:rgba(34,211,238,.1);color:var(--neon-cyan);
  border:1px solid rgba(34,211,238,.3);box-shadow:0 0 22px -8px rgba(34,211,238,.8)}
.step h3{font-size:17px;margin-bottom:5px}
.step p{color:var(--muted);font-size:14px}

/* ---------- Pricing ---------- */
.price-card{position:relative}
.price-card.pop{border-color:rgba(139,92,246,.5);box-shadow:var(--glow-violet)}
.price-card .tag{position:absolute;top:16px;right:16px;font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;
  background:var(--grad);color:#05070f}
.price-card .amount{font-size:38px;font-weight:800;margin:10px 0 2px}
.price-card ul{list-style:none;margin:18px 0;display:flex;flex-direction:column;gap:10px}
.price-card li{font-size:14px;color:var(--ink-2);display:flex;gap:9px}
.price-card li::before{content:'✓';color:var(--neon-teal);font-weight:800}

/* ---------- Testimonials ---------- */
.quote p{font-size:14.5px;color:var(--ink-2);line-height:1.65}
.quote .who{display:flex;align-items:center;gap:11px;margin-top:16px}
.quote .av{width:38px;height:38px;border-radius:50%;background:var(--grad);display:grid;place-items:center;
  font-weight:800;color:#05070f;flex:none}
.quote .who b{font-size:14px;display:block}
.quote .who span{font-size:12px;color:var(--muted)}

/* ---------- FAQ ---------- */
.faq details{border:1px solid var(--line);border-radius:13px;padding:0 18px;margin-bottom:11px;background:var(--panel-2);transition:.18s}
.faq details[open]{border-color:rgba(34,211,238,.3);
  box-shadow:inset 0 0 30px -18px rgba(34,211,238,.8)}
.faq summary{cursor:pointer;padding:16px 0;font-weight:600;font-size:15px;list-style:none;display:flex;justify-content:space-between;gap:12px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:'+';color:var(--neon-cyan);font-size:20px;line-height:1}
.faq details[open] summary::after{content:'–'}
.faq details p{padding:0 0 16px;color:var(--muted);font-size:14px;line-height:1.65}

/* ---------- CTA band ---------- */
.cta-band{position:relative;border-radius:26px;padding:56px;text-align:center;overflow:hidden;
  background:linear-gradient(135deg,rgba(34,211,238,.12),rgba(139,92,246,.16),rgba(244,114,182,.12));
  border:1px solid rgba(139,92,246,.3);box-shadow:var(--shadow),inset 0 0 60px -30px rgba(139,92,246,.9)}
.cta-band h2{margin-bottom:14px}
@media(max-width:640px){.cta-band{padding:36px 22px}}

/* ---------- Footer ---------- */
.footer{border-top:1px solid var(--line);padding:48px 0 30px;margin-top:40px}
.footer-grid{display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr;gap:32px}
@media(max-width:760px){.footer-grid{grid-template-columns:1fr 1fr}}
.footer h4{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:14px}
.footer a{display:block;color:var(--ink-2);font-size:13.5px;padding:5px 0;transition:.15s}
.footer a:hover{color:var(--neon-cyan)}
.footer-bottom{margin-top:34px;padding-top:20px;border-top:1px solid var(--line);display:flex;
  justify-content:space-between;gap:16px;flex-wrap:wrap;font-size:12.5px;color:var(--muted)}

/* ---------- Auth ---------- */
.auth-wrap{min-height:100vh;display:grid;grid-template-columns:1fr 1fr}
@media(max-width:880px){.auth-wrap{grid-template-columns:1fr}.auth-side{display:none}}
.auth-side{padding:56px;display:flex;flex-direction:column;justify-content:space-between;
  background:linear-gradient(160deg,rgba(34,211,238,.1),rgba(139,92,246,.14));border-right:1px solid var(--line);position:relative;overflow:hidden}
.auth-main{display:flex;align-items:center;justify-content:center;padding:40px 24px}
.auth-card{width:100%;max-width:420px}
.auth-card h1{font-size:28px;margin-bottom:8px}
.auth-card .sub{color:var(--muted);font-size:14px;margin-bottom:26px}
.auth-links{display:flex;justify-content:space-between;font-size:13.5px;margin-top:16px}
.auth-links a{color:var(--neon-cyan)}
.tabs{display:flex;gap:6px;padding:5px;border-radius:12px;background:rgba(5,9,20,.7);border:1px solid var(--line);margin-bottom:22px}
.tabs button{flex:1;padding:9px;border:none;background:none;border-radius:9px;font-weight:600;font-size:13.5px;color:var(--muted);cursor:pointer;transition:.16s}
.tabs button.active{background:var(--grad-soft);color:#fff;box-shadow:inset 0 0 20px -12px rgba(34,211,238,.9)}

/* ---------- Misc ---------- */
.row{display:flex;align-items:center;gap:10px}
.between{display:flex;align-items:center;justify-content:space-between;gap:12px}
.section-title{font-size:15px;font-weight:700;margin-bottom:16px;display:flex;align-items:center;gap:9px}
.section-title::before{content:'';width:4px;height:16px;border-radius:2px;background:var(--grad)}
.empty{padding:44px 20px;text-align:center;color:var(--muted);font-size:14px}
.empty .ic{font-size:34px;margin-bottom:10px;opacity:.6}
.divider{height:1px;background:var(--line);margin:20px 0}
.pill-row{display:flex;gap:8px;flex-wrap:wrap}
.chip{padding:6px 12px;border-radius:999px;font-size:12.5px;font-weight:600;border:1px solid var(--line-2);
  color:var(--ink-2);background:rgba(255,255,255,.03);cursor:pointer;transition:.15s}
.chip:hover{border-color:rgba(34,211,238,.4);color:#fff}
.chip.active{background:var(--grad-soft);border-color:rgba(34,211,238,.45);color:#fff}
.copy-box{display:flex;align-items:center;gap:10px;background:rgba(5,9,20,.7);border:1px dashed rgba(129,140,248,.3);
  border-radius:11px;padding:11px 14px;font-family:var(--mono);font-size:13px}
.copy-box .v{flex:1;overflow:hidden;text-overflow:ellipsis}
.skeleton{background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.09),rgba(255,255,255,.04));
  background-size:200% 100%;animation:sk 1.4s infinite;border-radius:8px}
@keyframes sk{0%{background-position:200% 0}100%{background-position:-200% 0}}
.fade-up{animation:fadeUp .6s ease both}
@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}

/* ---------- Split grids (dipakai dashboard) ---------- */
.grid-split{display:grid;gap:20px;grid-template-columns:1.6fr 1fr}
.grid-form{display:grid;gap:20px;grid-template-columns:1.4fr 1fr}
.grid-detail{display:grid;gap:20px;grid-template-columns:1.5fr 1fr}
.grid-deposit{display:grid;gap:20px;grid-template-columns:1fr 1.3fr}
.grid-half{display:grid;gap:20px;grid-template-columns:1fr 1fr}
@media(max-width:900px){
  .grid-split,.grid-form,.grid-detail,.grid-deposit,.grid-half{grid-template-columns:1fr}
}

/* ---------- Nav mobile ---------- */
.nav-burger{display:none;place-items:center;width:42px;height:42px;flex:none;border-radius:11px;
  background:rgba(255,255,255,.04);border:1px solid var(--line-2);color:var(--ink);font-size:19px;cursor:pointer;transition:.18s}
.nav-burger:hover{background:rgba(139,92,246,.16);border-color:rgba(139,92,246,.45)}
.nav-mobile{display:none}
.sidebar-backdrop{display:none}

@media(max-width:820px){
  .nav-links,.nav-cta{display:none}
  .nav-burger{display:grid}
  .nav-mobile{
    display:flex;flex-direction:column;gap:2px;position:fixed;top:70px;left:0;right:0;z-index:60;
    padding:10px 20px 18px;background:rgba(5,7,15,.98);border-bottom:1px solid var(--line);
    backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);
    transform:translateY(-10px);opacity:0;pointer-events:none;transition:transform .2s,opacity .2s;
  }
  .nav-mobile.open{transform:none;opacity:1;pointer-events:auto}
  .nav-mobile .m-item{padding:12px;border-radius:10px;font-weight:600;font-size:15px;color:var(--ink-2)}
  .nav-mobile .m-item:active{background:rgba(139,92,246,.14);color:#fff}
  .nav-mobile .m-actions{display:flex;gap:10px;margin-top:10px;padding-top:12px;border-top:1px solid var(--line)}
  .nav-mobile .m-actions .btn{flex:1}
}

/* ---------- Sidebar mobile ---------- */
@media(max-width:860px){
  .sidebar-backdrop.show{display:block;position:fixed;inset:0;z-index:79;background:rgba(2,4,10,.68);
    backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px)}
  .sidebar{width:min(280px,84vw);overflow-y:auto}
  .sidebar-close{display:inline-flex}
}
.sidebar-close{display:none;position:absolute;top:14px;right:12px;width:34px;height:34px;border-radius:9px;
  align-items:center;justify-content:center;background:rgba(255,255,255,.05);border:1px solid var(--line-2);
  color:var(--ink-2);cursor:pointer;font-size:16px}

/* ---------- Mobile refinements ---------- */
@media(max-width:640px){
  body{overflow-x:hidden}
  .wrap,.wrap-narrow{width:calc(100% - 32px)}
  .section{padding:46px 0}
  .section-head{margin-bottom:28px}
  .hero{padding:40px 0 38px}
  .hero h1{margin:16px 0 14px;font-size:clamp(28px,8.4vw,38px)}
  .hero-actions{gap:10px}
  .hero-actions .btn{flex:1;min-width:140px}
  .hero-trust{gap:14px 22px;margin-top:24px}
  .hero-trust .t b{font-size:22px}
  .card{padding:18px;border-radius:15px}
  .grid{gap:14px}
  .grid-4{grid-template-columns:repeat(2,1fr)}
  .stat{padding:15px}
  .stat .v{font-size:22px}
  .main{padding:16px 14px 56px}
  .page-head{margin-bottom:16px;gap:12px}
  .page-head h1{font-size:21px}
  .page-head p{font-size:13px}
  .mobile-toggle{align-self:flex-start}
  .btn{padding:11px 18px}
  .btn-sm{padding:8px 12px}
  .btn-lg{padding:13px 22px;font-size:15px}
  .input,.field input,.field select,.field textarea{font-size:16px;padding:12px 13px}
  .row>input{flex:1;min-width:0;width:auto}
  .table{min-width:480px;font-size:13px}
  .table th,.table td{padding:10px 11px}
  .table th{font-size:10.5px}
  .hide-sm{display:none!important}
  .between{flex-wrap:wrap}
  .cta-band{border-radius:18px}
  .auth-main{padding:26px 18px}
  .auth-card h1{font-size:24px}
  .footer{padding:34px 0 22px}
  .footer-grid{gap:22px}
  .footer-bottom{font-size:12px}
  .faq summary{font-size:14.5px}
  .price-card .amount{font-size:32px}
  .copy-box{font-size:12px}
  .empty{padding:34px 16px}
  .qr-box{max-width:100%!important;padding:12px!important}
  .qr-box img{width:min(240px,100%)!important;height:auto!important;aspect-ratio:1}
}

@media(max-width:380px){
  .grid-4{grid-template-columns:1fr}
  .hero-actions .btn{min-width:100%}
  .nav-mobile .m-actions{flex-direction:column}
}

@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

/* JavaScript kecil yang dipakai semua halaman. */
export const APP_JS = `
// Suntik token CSRF ke semua form POST (double-submit cookie).
document.addEventListener('DOMContentLoaded',()=>{
  // Token CSRF dibaca dari cookie double-submit (tidak HttpOnly).
  const m=document.cookie.match(/(?:^|;\s*)smm_csrf=([^;]+)/);
  const meta=document.querySelector('meta[name="csrf"]');
  const token=m?decodeURIComponent(m[1]):(meta?meta.getAttribute('content'):'');
  if(!token) return;
  document.querySelectorAll('form[method="post" i]').forEach(f=>{
    if(f.querySelector('input[name="csrf"]')) return;
    const i=document.createElement('input');
    i.type='hidden';i.name='csrf';i.value=token;
    f.appendChild(i);
  });
});
function copyText(t,btn){
  navigator.clipboard.writeText(t).then(()=>{
    const old=btn.textContent;btn.textContent='Tersalin!';setTimeout(()=>btn.textContent=old,1400);
  }).catch(()=>{});
}
function toast(msg,type){
  const el=document.createElement('div');
  el.className='toast '+(type||'');
  el.textContent=msg;
  el.style.cssText='position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:999;'+
    'padding:13px 22px;border-radius:12px;font-weight:600;font-size:14px;'+
    'background:rgba(13,20,38,.96);border:1px solid rgba(34,211,238,.4);color:#e7ecff;'+
    'box-shadow:0 16px 40px -12px rgba(0,0,0,.9),0 0 26px -8px rgba(34,211,238,.7)';
  document.body.appendChild(el);
  setTimeout(()=>{el.style.opacity='0';el.style.transition='opacity .3s';setTimeout(()=>el.remove(),320)},2400);
}
function toggleSidebar(){
  const sb=document.querySelector('.sidebar');
  const bd=document.querySelector('.sidebar-backdrop');
  if(!sb) return;
  const open=sb.classList.toggle('open');
  if(bd) bd.classList.toggle('show',open);
  document.body.style.overflow=open?'hidden':'';
}
function closeSidebar(){
  const sb=document.querySelector('.sidebar');
  const bd=document.querySelector('.sidebar-backdrop');
  if(!sb) return;
  sb.classList.remove('open');
  if(bd) bd.classList.remove('show');
  document.body.style.overflow='';
}
function toggleNav(){
  const m=document.getElementById('navMobile');
  const b=document.getElementById('navBurger');
  if(!m) return;
  const open=m.classList.toggle('open');
  if(b) b.textContent=open?'✕':'☰';
}
document.addEventListener('DOMContentLoaded',()=>{
  // Tutup menu mobile saat tautan diklik.
  document.querySelectorAll('#navMobile a').forEach(a=>a.addEventListener('click',()=>{
    document.getElementById('navMobile')?.classList.remove('open');
    const b=document.getElementById('navBurger'); if(b) b.textContent='☰';
  }));
  // Tutup sidebar saat tautan diklik (mobile).
  document.querySelectorAll('.sidebar .side-link').forEach(a=>a.addEventListener('click',()=>{
    if(window.innerWidth<=860) closeSidebar();
  }));
  // Tutup menu saat layar diperbesar.
  window.addEventListener('resize',()=>{
    if(window.innerWidth>820){
      document.getElementById('navMobile')?.classList.remove('open');
      const b=document.getElementById('navBurger'); if(b) b.textContent='☰';
    }
    if(window.innerWidth>860) closeSidebar();
  });
  // Tutup sidebar dengan tombol Escape.
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeSidebar(); });
});
`;
