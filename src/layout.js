import { CONFIG, esc, rupiah } from './lib.js';
import { THEME_CSS, APP_JS } from './theme.js';

export const ICONS = {
  home: '◈', services: '❖', deposit: '◇', orders: '▤', wallet: '▣', profile: '◉',
  admin: '⚙', logout: '⏻', stats: '▦', users: '♟', catalog: '☰', settings: '⚒',
  plus: '＋', search: '⌕', copy: '⧉', check: '✓', arrow: '→', external: '↗',
  instagram: '◉', tiktok: '♪', youtube: '▶', facebook: 'f', twitter: '𝕏', telegram: '✈',
  shopee: '🛍', threads: '@', whatsapp: '✆', other: '✦', bell: '◔',
};

export function platformIcon(key) {
  return ICONS[key] || ICONS.other;
}

export function flashFromQuery(url) {
  const ok = url.searchParams.get('ok');
  const err = url.searchParams.get('err');
  let out = '';
  if (ok) out += `<div class="alert ok">${esc(decodeURIComponent(ok))}</div>`;
  if (err) out += `<div class="alert error">${esc(decodeURIComponent(err))}</div>`;
  return out;
}

export function page({ title, body, head = '', bodyClass = '', script = '', csrf = '' }) {
  return `<!DOCTYPE html>
<html lang="id" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#05070f">
<title>${esc(title)} · ${esc(CONFIG.brand)}</title>
<meta name="description" content="${esc(CONFIG.brand)} — ${esc(CONFIG.brandTagline)}. Naikkan followers, likes, views & engagement Instagram, TikTok, YouTube dan platform lain secara otomatis.">
<meta name="csrf" content="${esc(csrf)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='24' fill='%230b1120'/><text x='50' y='70' font-size='56' text-anchor='middle' fill='%2322d3ee' font-family='sans-serif' font-weight='900'>T</text></svg>">
<style>${THEME_CSS}${head}</style>
</head>
<body class="${bodyClass}">
${body}
<script>${APP_JS}${script}</script>
</body>
</html>`;
}

export function nav(user, active = '') {
  const authed = Boolean(user);
  return `<header class="nav">
  <div class="wrap nav-inner">
    <a class="brand" href="/">
      <span class="logo">T</span>
      <span>${esc(CONFIG.brand.replace('Tristan ', ''))}<small>Tristan Panel</small></span>
    </a>
    <nav class="nav-links">
      <a href="/#layanan">Layanan</a>
      <a href="/#cara">Cara Kerja</a>
      <a href="/#harga">Harga</a>
      <a href="/#faq">FAQ</a>
    </nav>
    <div class="nav-cta">
      ${authed
        ? `<a class="btn btn-soft btn-sm" href="/dashboard">Dashboard</a>`
        : `<a class="btn btn-ghost btn-sm" href="/login">Masuk</a>
           <a class="btn btn-primary btn-sm" href="/register">Daftar Gratis</a>`}
    </div>
  </div>
</header>`;
}

export function footer() {
  const year = new Date().getFullYear();
  return `<footer class="footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <div class="brand" style="margin-bottom:14px"><span class="logo">T</span><span>${esc(CONFIG.brand.replace('Tristan ', ''))}<small>Tristan Panel</small></span></div>
        <p class="muted small" style="max-width:320px">${esc(CONFIG.brand)} adalah panel Social Media Marketing untuk meningkatkan followers, likes, views, dan engagement di Instagram, TikTok, YouTube, Shopee, dan lainnya.</p>
      </div>
      <div>
        <h4>Layanan</h4>
        <a href="/#layanan">Instagram</a>
        <a href="/#layanan">TikTok</a>
        <a href="/#layanan">YouTube</a>
        <a href="/#layanan">Facebook</a>
      </div>
      <div>
        <h4>Akun</h4>
        <a href="/register">Daftar</a>
        <a href="/login">Masuk</a>
        <a href="/dashboard">Dashboard</a>
        <a href="/#faq">Bantuan</a>
      </div>
      <div>
        <h4>Kontak</h4>
        <a href="mailto:${esc(CONFIG.supportEmail)}">${esc(CONFIG.supportEmail)}</a>
        ${CONFIG.supportWa ? `<a href="https://wa.me/${esc(CONFIG.supportWa)}" target="_blank" rel="noopener">WhatsApp Support</a>` : ''}
        <a href="/#faq">FAQ</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© ${year} ${esc(CONFIG.brand)}. Semua hak dilindungi.</span>
      <span>Tidak berafiliasi dengan Instagram, TikTok, YouTube, atau platform lain.</span>
    </div>
  </div>
</footer>`;
}

export function sidebar(user, active) {
  const isAdmin = user?.role === 'admin';
  const link = (href, icon, label, key) =>
    `<a class="side-link ${active === key ? 'active' : ''}" href="${href}"><span class="ic">${icon}</span>${label}</a>`;
  return `<aside class="sidebar">
    <a class="brand" href="/"><span class="logo">T</span><span>${esc(CONFIG.brand.replace('Tristan ', ''))}<small>Dashboard</small></span></a>
    ${link('/dashboard', ICONS.home, 'Ringkasan', 'home')}
    ${link('/dashboard/services', ICONS.services, 'Layanan', 'services')}
    ${link('/dashboard/deposit', ICONS.deposit, 'Deposit', 'deposit')}
    ${link('/dashboard/orders', ICONS.orders, 'Pesanan', 'orders')}
    ${link('/dashboard/wallet', ICONS.wallet, 'Dompet & Riwayat', 'wallet')}
    ${link('/dashboard/profile', ICONS.profile, 'Profil & Keamanan', 'profile')}
    ${isAdmin ? `<div class="side-sep"></div>
    ${link('/admin', ICONS.admin, 'Admin Panel', 'admin')}` : ''}
    <div class="side-foot">
      <div class="card card-pad-sm" style="padding:14px;margin-bottom:10px">
        <div class="tiny muted">Saldo Anda</div>
        <div style="font-size:20px;font-weight:800;margin-top:2px" class="neon-text tnum">${rupiah(user?.balance)}</div>
        <a class="btn btn-soft btn-sm btn-block" style="margin-top:10px" href="/dashboard/deposit">Top Up</a>
      </div>
      <a class="side-link" href="/logout"><span class="ic">${ICONS.logout}</span>Keluar</a>
    </div>
  </aside>`;
}

export function dashShell({ user, active, title, subtitle, headerExtra = '', content, script = '', csrf }) {
  const body = `<div class="app">
    ${sidebar(user, active)}
    <main class="main">
      <div class="page-head">
        <div>
          <button class="btn btn-ghost btn-sm mobile-toggle" onclick="toggleSidebar()" style="margin-bottom:12px">☰ Menu</button>
          <h1>${esc(title)}</h1>
          ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
        </div>
        <div class="row">${headerExtra}</div>
      </div>
      ${content}
    </main>
  </div>`;
  return page({ title, body, script, csrf });
}

export const STATUS_LABEL_ID = {
  pending: 'Menunggu', processing: 'Diproses', partial: 'Sebagian',
  completed: 'Selesai', canceled: 'Dibatalkan', refunded: 'Dikembalikan',
  failed: 'Gagal', paid: 'Lunas', expired: 'Kedaluwarsa',
};
export const statusBadge = (s) => `<span class="badge ${esc(s)}">${STATUS_LABEL_ID[s] || esc(s)}</span>`;
