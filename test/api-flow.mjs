// Uji API publik (v1 REST + v2 panel klasik), dokumentasi, API key, & Turnstile.
import { Database } from 'bun:sqlite';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3999';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@tristan.center';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

let fail = 0;
const ok = (c, m) => { if (!c) fail++; console.log(`${c ? '✓' : '✗'} ${m}`); };
const j = async (r) => r.headers.get('content-type')?.includes('json') ? r.json() : r.text();

// --- Login admin ---
const lg = await fetch(BASE + '/login');
const lh = await lg.text();
const csrf = lh.match(/name="csrf" value="([^"]+)"/)?.[1];
const ck = (lg.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
const lr = await fetch(BASE + '/login', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: ck },
  body: new URLSearchParams({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, csrf }), redirect: 'manual',
});
ok(lr.status === 302, `login admin → 302 (${lr.status})`);
const sess = (lr.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).find(s => s.startsWith('smm_session='));
const sessionCookie = sess?.split('=').slice(1).join('=');
const authCookie = `smm_session=${sessionCookie}; smm_csrf=${csrf}`;

// --- Halaman dokumentasi API publik ---
let r = await fetch(BASE + '/docs/api');
ok(r.status === 200, `GET /docs/api → 200 (${r.status})`);
let h = await r.text();
ok(h.includes('/api/v1/order') && h.includes('/api/v2'), 'dokumentasi memuat endpoint v1 & v2');

// --- Buat API key via dashboard ---
r = await fetch(BASE + '/dashboard/api', { headers: { Cookie: authCookie } });
ok(r.status === 200, `GET /dashboard/api → 200 (${r.status})`);
// Ambil csrf baru (halaman dashboard punya cookie smm_csrf sendiri)
let dashHtml = await r.text();
let dashCsrf = dashHtml.match(/name="csrf" value="([^"]+)"/)?.[1]
  || dashHtml.match(/meta name="csrf" content="([^"]+)"/)?.[1]
  || csrf;

r = await fetch(BASE + '/dashboard/api', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: authCookie },
  body: new URLSearchParams({ label: 'Test Key', csrf: dashCsrf }), redirect: 'manual',
});
ok(r.status === 302, `POST /dashboard/api → 302 (${r.status})`);
const newKeyLoc = r.headers.get('location') || '';
const newKey = new URL(newKeyLoc, BASE).searchParams.get('key') || '';
ok(newKey.startsWith('smm_'), `API key dibuat: ${newKey.slice(0, 12)}…`);
// update dashCsrf dari cookie baru bila ada
const dashCookie2 = (r.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
const apiHeader = { 'X-Api-Key': newKey };

// --- API v1: profile ---
r = await fetch(BASE + '/api/v1/profile', { headers: apiHeader });
ok(r.status === 200, `GET /api/v1/profile → 200 (${r.status})`);
let body = await j(r);
ok(body?.user?.email === ADMIN_EMAIL, `profile email benar (${body?.user?.email})`);

// --- API v1: balance ---
r = await fetch(BASE + '/api/v1/balance', { headers: apiHeader });
ok(r.status === 200, `GET /api/v1/balance → 200 (${r.status})`);
body = await j(r);
ok(typeof body?.balance === 'number', `balance numerik (${body?.balance})`);

// --- API v1: services ---
r = await fetch(BASE + '/api/v1/services', { headers: apiHeader });
ok(r.status === 200, `GET /api/v1/services → 200 (${r.status})`);
body = await j(r);
ok(body?.count > 0 && Array.isArray(body.services), `services list (${body?.count} layanan)`);
ok(body.services[0]?.rate_per_1000 != null, `service punya rate_per_1000 (${body.services[0]?.rate_per_1000})`);

// --- API v1: services/:id ---
r = await fetch(BASE + '/api/v1/services/' + body.services[0].id, { headers: apiHeader });
ok(r.status === 200, `GET /api/v1/services/:id → 200 (${r.status})`);

// --- API v1: orders list ---
r = await fetch(BASE + '/api/v1/orders', { headers: apiHeader });
ok(r.status === 200, `GET /api/v1/orders → 200 (${r.status})`);

// --- API v1: deposits list ---
r = await fetch(BASE + '/api/v1/deposits', { headers: apiHeader });
ok(r.status === 200, `GET /api/v1/deposits → 200 (${r.status})`);

// --- API v1: deposit create ---
r = await fetch(BASE + '/api/v1/deposit', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...apiHeader },
  body: JSON.stringify({ amount: 25000 }),
});
ok(r.status === 201, `POST /api/v1/deposit → 201 (${r.status})`);
body = await j(r);
ok(body?.deposit?.code?.startsWith('DEP-'), `deposit punya code (${body?.deposit?.code})`);

// --- API v1: 404 endpoint ---
r = await fetch(BASE + '/api/v1/nonexistent', { headers: apiHeader });
ok(r.status === 404, `GET /api/v1/nonexistent → 404 (${r.status})`);

// --- API v1: tanpa key → 401 ---
r = await fetch(BASE + '/api/v1/balance');
ok(r.status === 401, `tanpa API key → 401 (${r.status})`);

// --- API v1: key salah → 401 ---
r = await fetch(BASE + '/api/v1/balance', { headers: { 'X-Api-Key': 'smm_invalid123' } });
ok(r.status === 401, `API key salah → 401 (${r.status})`);

// --- API v2: balance ---
r = await fetch(BASE + '/api/v2', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ key: newKey, action: 'balance' }),
});
ok(r.status === 200, `v2 balance → 200 (${r.status})`);
body = await j(r);
ok(typeof body?.balance === 'number', `v2 balance numerik (${body?.balance})`);

// --- API v2: services ---
r = await fetch(BASE + '/api/v2', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ key: newKey, action: 'services' }),
});
ok(r.status === 200, `v2 services → 200 (${r.status})`);
body = await j(r);
ok(Array.isArray(body) && body.length > 0, `v2 services array (${body?.length})`);

// --- API v2: action tidak dikenal ---
r = await fetch(BASE + '/api/v2', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ key: newKey, action: 'bogus' }),
});
ok(r.status === 400, `v2 unknown action → 400 (${r.status})`);

// --- API v2: tanpa key → 401 ---
r = await fetch(BASE + '/api/v2', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ action: 'balance' }),
});
ok(r.status === 401, `v2 tanpa key → 401 (${r.status})`);

// --- CORS preflight ---
r = await fetch(BASE + '/api/v1/balance', { method: 'OPTIONS' });
ok(r.status === 204, `OPTIONS preflight → 204 (${r.status})`);
ok(r.headers.get('access-control-allow-origin') === '*', 'CORS header Origin * ada');

// --- Rate limit header ---
r = await fetch(BASE + '/api/v1/balance', { headers: apiHeader });
ok(r.headers.get('x-ratelimit-limit') != null, `header X-RateLimit-Limit ada (${r.headers.get('x-ratelimit-limit')})`);

// --- Revoke API key ---
const revKeyLoc = newKeyLoc.replace(/key=[^&]*/, '');
// cari id key dari dashboard
r = await fetch(BASE + '/dashboard/api', { headers: { Cookie: authCookie } });
dashHtml = await r.text();
const keyId = dashHtml.match(/\/dashboard\/api\/(\d+)\/revoke/)?.[1];
ok(Boolean(keyId), `API key id ditemukan di tabel (${keyId})`);
if (keyId) {
  const revCsrf = dashHtml.match(/name="csrf" value="([^"]+)"/)?.[1] || dashCsrf;
  r = await fetch(BASE + `/dashboard/api/${keyId}/revoke`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: authCookie },
    body: new URLSearchParams({ csrf: revCsrf }), redirect: 'manual',
  });
  ok(r.status === 302, `revoke API key → 302 (${r.status})`);
  // key yang sudah dicabut → 401
  r = await fetch(BASE + '/api/v1/balance', { headers: { 'X-Api-Key': newKey } });
  ok(r.status === 401, `key dicabut → 401 (${r.status})`);
}

// --- Admin: halaman admin memuat section Turnstile ---
r = await fetch(BASE + '/admin', { headers: { Cookie: authCookie } });
const adminHtml = await r.text();
ok(adminHtml.includes('Cloudflare Turnstile'), 'admin page memuat section Turnstile');
ok(adminHtml.includes('Statistik API'), 'admin page memuat section Statistik API');

// --- Admin: simpan pengaturan Turnstile (tanpa secret = nonaktif) ---
const adminCsrf = adminHtml.match(/name="csrf" value="([^"]+)"/)?.[1]
  || adminHtml.match(/meta name="csrf" content="([^"]+)"/)?.[1] || dashCsrf;
r = await fetch(BASE + '/admin/turnstile', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: authCookie },
  body: new URLSearchParams({ site_key: '', secret_key: '', enabled: '0', csrf: adminCsrf }), redirect: 'manual',
});
ok(r.status === 302, `admin turnstile save → 302 (${r.status})`);

// --- Turnstile fail-open: form login masih bisa diakses tanpa widget ---
r = await fetch(BASE + '/login');
const loginHtml = await r.text();
ok(!loginHtml.includes('class="cf-turnstile"'), 'Turnstile nonaktif → widget tidak tampil di login');
ok(!loginHtml.includes('challenges.cloudflare.com/turnstile'), 'Turnstile nonaktif → script widget tidak dimuat');

// --- Turnstile aktif: widget muncul & verifikasi menolak token kosong ---
r = await fetch(BASE + '/admin/turnstile', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: authCookie },
  body: new URLSearchParams({
    site_key: '1x00000000000000000000AA', secret_key: '1x0000000000000000000000000000000AA', enabled: '1', csrf: adminCsrf,
  }), redirect: 'manual',
});
ok(r.status === 302, `admin aktifkan Turnstile → 302 (${r.status})`);
r = await fetch(BASE + '/login');
const tsLogin = await r.text();
ok(tsLogin.includes('class="cf-turnstile"'), 'Turnstile aktif → widget tampil di login');
ok(tsLogin.includes('challenges.cloudflare.com/turnstile'), 'Turnstile aktif → script widget dimuat');
const tsCsrf = tsLogin.match(/name="csrf" value="([^"]+)"/)?.[1];
const ck2 = (r.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
r = await fetch(BASE + '/login', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: ck2 },
  body: new URLSearchParams({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, csrf: tsCsrf }), redirect: 'manual',
});
ok(r.status === 400, `login tanpa token Turnstile ditolak → 400 (${r.status})`);
// Turnstile juga menolak OTP tanpa token
r = await fetch(BASE + '/api/otp/send', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: ck2 },
  body: JSON.stringify({ phone: '6281234567890', email: 'new' + Date.now() + '@test.com', csrf: tsCsrf }),
});
body = await j(r);
ok(r.status === 200 && body?.ok === false, `OTP tanpa token Turnstile ditolak (${body?.error})`);
// Matikan kembali
await fetch(BASE + '/admin/turnstile', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: authCookie },
  body: new URLSearchParams({ site_key: '', secret_key: '', enabled: '0', csrf: adminCsrf }), redirect: 'manual',
});
r = await fetch(BASE + '/login');
ok(!(await r.text()).includes('class="cf-turnstile"'), 'Turnstile kembali nonaktif setelah dimatikan');

console.log(fail ? `\n${fail} gagal` : '\nSemua pemeriksaan API + Turnstile lolos');
process.exit(fail ? 1 : 0);
