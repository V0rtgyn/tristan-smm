import { CONFIG, esc, dt } from './lib.js';
import { page, nav, footer, dashShell, ICONS } from './layout.js';

const code = (s) => `<pre class="code-block"><code>${esc(s)}</code></pre>`;

export function apiDocsPage(model, user = null) {
  const sampleBase = model.baseUrl;
  const body = `
${nav(user)}
<section class="section" style="padding-top:56px">
  <div class="wrap-narrow">
    <span class="eyebrow">Developer</span>
    <h1 style="margin:16px 0 12px">Dokumentasi <span class="neon-text">API</span></h1>
    <p class="lead">Integrasikan ${esc(CONFIG.brand)} ke aplikasi, bot, atau dashboard Anda. REST JSON modern (v1) dan format panel SMM klasik (v2).</p>

    <div class="grid grid-3" style="margin:26px 0">
      <div class="card card-pad-sm"><div class="tiny muted">Base URL</div><div class="mono small" style="margin-top:4px">${esc(sampleBase)}</div></div>
      <div class="card card-pad-sm"><div class="tiny muted">Rate limit</div><div style="font-weight:800;font-size:20px" class="neon-text">${model.rateLimit}<span class="tiny muted" style="font-weight:500"> /menit</span></div></div>
      <div class="card card-pad-sm"><div class="tiny muted">Format</div><div style="font-weight:800;font-size:20px">JSON</div></div>
    </div>

    <div class="card" style="margin-bottom:22px">
      <div class="section-title">1. Autentikasi</div>
      <p class="small muted">Setiap permintaan API memerlukan API key milik akun Anda. Buat key di <a href="/dashboard/api" style="color:var(--neon-cyan)">Dashboard → API</a>.</p>
      ${code(`# Kirim lewat header (disarankan)
curl -H "X-Api-Key: smm_xxxxxxxxxxxxxxxx" \\
     ${sampleBase}/api/v1/balance

# Atau Bearer token
curl -H "Authorization: Bearer smm_xxxxxxxxxxxxxxxx" \\
     ${sampleBase}/api/v1/balance`)}
      <div class="alert info" style="margin-top:14px">Jangan bagikan API key Anda. Bila bocor, cabut dan buat key baru dari dashboard.</div>
    </div>

    <div class="card" style="margin-bottom:22px">
      <div class="section-title">2. Endpoint REST (v1)</div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Method</th><th>Endpoint</th><th>Keterangan</th></tr></thead>
        <tbody>${model.endpoints.map((e) => `<tr>
          <td><span class="badge ${e.method === 'GET' ? 'processing' : 'completed'}">${e.method}</span></td>
          <td class="mono small">${esc(e.path)}</td>
          <td class="small">${esc(e.desc)}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </div>

    <div class="card" style="margin-bottom:22px">
      <div class="section-title">3. Contoh: buat pesanan</div>
      ${code(`curl -X POST ${sampleBase}/api/v1/order \\
  -H "X-Api-Key: smm_xxxxxxxxxxxxxxxx" \\
  -H "Content-Type: application/json" \\
  -d '{"service": 12, "link": "https://instagram.com/p/xxx", "quantity": 1000}'`)}
      <p class="tiny muted" style="margin-top:8px">Respons:</p>
      ${code(`{
  "ok": true,
  "order": {
    "code": "SMM-20261209-ABCDE",
    "service": "Instagram Followers",
    "quantity": 1000,
    "charge": 5000,
    "status": "processing",
    "price": 5000,
    "currency": "IDR"
  }
}`)}
    </div>

    <div class="card" style="margin-bottom:22px">
      <div class="section-title">4. Contoh: cek status & deposit</div>
      ${code(`# Status satu pesanan
curl -H "X-Api-Key: smm_xxx" ${sampleBase}/api/v1/orders/SMM-20261209-ABCDE

# Buat deposit QRIS
curl -X POST ${sampleBase}/api/v1/deposit \\
  -H "X-Api-Key: smm_xxx" -H "Content-Type: application/json" \\
  -d '{"amount": 50000}'

# Cek status deposit
curl -H "X-Api-Key: smm_xxx" ${sampleBase}/api/v1/deposits/DEP-XXXX`)}
    </div>

    <div class="card" style="margin-bottom:22px">
      <div class="section-title">5. Format panel SMM klasik (v2)</div>
      <p class="small muted">Untuk kompatibilitas skrip reseller. Semua action dikirim via <b>POST</b> ke <span class="mono">${esc(sampleBase)}/api/v2</span> dengan field <span class="mono">key</span> dan <span class="mono">action</span>.</p>
      <div class="table-wrap" style="margin-top:12px"><table class="table">
        <thead><tr><th>Action</th><th>Parameter</th><th>Keterangan</th></tr></thead>
        <tbody>${model.v2.map((a) => `<tr>
          <td class="mono small">${esc(a.action)}</td>
          <td class="small mono">${esc(a.params.join(', ') || '-')}</td>
          <td class="small">${esc(a.desc)}</td>
        </tr>`).join('')}</tbody>
      </table></div>
      ${code(`curl -X POST ${sampleBase}/api/v2 \\
  -d "key=smm_xxxxxxxxxxxxxxxx" \\
  -d "action=add" \\
  -d "service=12" \\
  -d "link=https://instagram.com/p/xxx" \\
  -d "quantity=1000"`)}
    </div>

    <div class="card" style="margin-bottom:22px">
      <div class="section-title">6. Kode & error</div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Status</th><th>Arti</th></tr></thead>
        <tbody>
          <tr><td><span class="badge completed">200</span></td><td class="small">Berhasil</td></tr>
          <tr><td><span class="badge completed">201</span></td><td class="small">Dibuat (pesanan/deposit)</td></tr>
          <tr><td><span class="badge pending">400</span></td><td class="small">Permintaan tidak valid</td></tr>
          <tr><td><span class="badge pending">401</span></td><td class="small">API key tidak valid/absen</td></tr>
          <tr><td><span class="badge failed">403</span></td><td class="small">Tidak diizinkan (endpoint admin)</td></tr>
          <tr><td><span class="badge failed">404</span></td><td class="small">Resource tidak ditemukan</td></tr>
          <tr><td><span class="badge pending">429</span></td><td class="small">Rate limit tercapai</td></tr>
          <tr><td><span class="badge failed">500</span></td><td class="small">Kesalahan server</td></tr>
        </tbody>
      </table></div>
    </div>

    <div class="card glow" style="background:var(--grad-soft);text-align:center">
      <h3>Siap mengintegrasikan?</h3>
      <p class="small muted" style="margin:8px 0 16px">Buat API key pertama Anda dan mulai kirim permintaan dalam hitungan menit.</p>
      <a class="btn btn-primary" href="${user ? '/dashboard/api' : '/register'}">${user ? 'Kelola API Key' : 'Daftar & Buat API Key'}</a>
    </div>
  </div>
</section>
${footer()}`;
  return page({ title: 'Dokumentasi API', body, head: `.code-block{background:rgba(5,9,20,.85);border:1px solid var(--line-2);border-radius:11px;padding:14px 16px;overflow-x:auto;margin:12px 0}
.code-block code{font-family:var(--mono);font-size:12.5px;color:#c7d2fe;white-space:pre;line-height:1.5}` });
}

export function apiKeysPage({ user, keys, newKey = '', error = '', ok = '' }) {
  const content = `
    ${error ? `<div class="alert error">${esc(error)}</div>` : ''}
    ${ok ? `<div class="alert ok">${esc(ok)}</div>` : ''}
    ${newKey ? `<div class="card" style="border-color:rgba(52,211,153,.4);background:rgba(52,211,153,.07);margin-bottom:20px">
      <div class="section-title">API Key Baru — simpan sekarang!</div>
      <p class="small muted" style="margin-bottom:10px">Key ini hanya ditampilkan sekali. Salin dan simpan di tempat aman.</p>
      <div class="copy-box"><span class="v">${esc(newKey)}</span>
        <button class="btn btn-soft btn-sm" type="button" onclick="copyText('${esc(newKey)}',this)">Salin</button></div>
    </div>` : ''}

    <div class="grid-half" style="margin-bottom:20px">
      <div class="card glow">
        <div class="section-title">Buat API Key</div>
        <form method="post" action="/dashboard/api">
          <div class="field"><label>Label (opsional)</label><input name="label" maxlength="60" placeholder="Contoh: Bot Order"></div>
          <button class="btn btn-primary" type="submit">Generate API Key</button>
        </form>
        <p class="tiny muted" style="margin-top:12px">Rate limit <b>${CONFIG.api.rateLimitPerMin} permintaan/menit</b> per key.</p>
      </div>
      <div class="card">
        <div class="section-title">Info Integrasi</div>
        <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Base URL</span><span class="mono small">${esc(CONFIG.baseUrl)}</span></div>
        <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">REST API</span><span class="mono small">/api/v1</span></div>
        <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Panel SMM</span><span class="mono small">/api/v2</span></div>
        <div class="between" style="padding:9px 0"><span class="muted small">Header auth</span><span class="mono small">X-Api-Key</span></div>
        <a class="btn btn-ghost btn-sm btn-block" style="margin-top:14px" href="/docs/api">Buka Dokumentasi ${ICONS.external}</a>
      </div>
    </div>

    <div class="card">
      <div class="section-title">API Key Anda</div>
      ${keys.length ? `<div class="table-wrap"><table class="table">
        <thead><tr><th>Label</th><th>Prefix</th><th>Status</th><th>Permintaan</th><th>Terakhir dipakai</th><th></th></tr></thead>
        <tbody>${keys.map((k) => `<tr>
          <td>${esc(k.label || '—')}</td>
          <td class="mono small">${esc(k.key_prefix)}…</td>
          <td><span class="badge ${k.status === 'active' ? 'completed' : 'failed'}">${k.status === 'active' ? 'Aktif' : 'Dicabut'}</span></td>
          <td class="tnum">${k.requests}</td>
          <td class="tiny muted">${k.last_used_at ? dt(k.last_used_at) : 'Belum pernah'}</td>
          <td>${k.status === 'active' ? `<form method="post" action="/dashboard/api/${k.id}/revoke" onsubmit="return confirm('Cabut API key ini?')"><button class="btn btn-danger btn-sm" type="submit">Cabut</button></form>` : ''}</td>
        </tr>`).join('')}</tbody></table></div>`
          : `<div class="empty"><div class="ic">🔑</div>Belum ada API key. Buat yang pertama di atas.</div>`}
    </div>`;
  return dashShell({ user, active: 'api', title: 'API Key', subtitle: 'Integrasikan panel ke aplikasi Anda', content });
}
