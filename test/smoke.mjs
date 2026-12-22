// Smoke test Tristan SMM: memastikan server merender halaman inti.
const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
let failed = 0;
async function check(name, path, expect = 200, opts = {}) {
  try {
    const r = await fetch(BASE + path, { redirect: 'manual', ...opts });
    const ok = r.status === expect;
    if (!ok) failed++;
    console.log(`${ok ? '✓' : '✗'} ${name} → ${r.status} (harap ${expect})`);
    return r;
  } catch (e) {
    failed++;
    console.log(`✗ ${name} → ERROR ${e.message}`);
    return null;
  }
}

await check('health', '/health');
{
  const health = await fetch(BASE + '/health').then((r) => r.json()).catch(() => null);
  const expectedTristanpay = (process.env.TRISTANPAY_API_KEY || '').trim() ? 'configured' : 'missing';
  const healthChecks = [
    ['health ok=true', health?.ok === true],
    [`health integrations.tristanpay=${expectedTristanpay}`, health?.integrations?.tristanpay === expectedTristanpay],
    ['health degraded berupa array', Array.isArray(health?.degraded)],
  ];
  for (const [n, v] of healthChecks) { if (!v) failed++; console.log(`${v ? '✓' : '✗'} ${n}`); }
}
await check('landing', '/');
await check('login', '/login');
await check('register', '/register');
await check('forgot', '/forgot');
await check('dashboard redirect (anon)', '/dashboard', 302);
await check('admin redirect (anon)', '/admin', 302);
await check('404', '/nope', 404);

// Header keamanan wajib (K51 / F-K50-04) pada semua respons.
function secHeadersOk(res) {
  const h = res.headers;
  const csp = h.get('content-security-policy') || '';
  return h.get('x-frame-options') === 'DENY'
    && h.get('x-content-type-options') === 'nosniff'
    && h.get('referrer-policy') === 'strict-origin-when-cross-origin'
    && (h.get('permissions-policy') || '').includes('camera=()')
    && csp.includes("default-src 'self'")
    && csp.includes("frame-ancestors 'none'")
    && csp.includes("object-src 'none'")
    && csp.includes("worker-src 'self'")
    && csp.includes('https://challenges.cloudflare.com')
    && !csp.includes("'unsafe-eval'");
}
async function checkPngRoute(path) {
  const res = await fetch(BASE + path, { redirect: 'manual' });
  const okStatus = res.status === 200;
  if (!okStatus) failed++;
  console.log(`${okStatus ? '✓' : '✗'} ${path} → ${res.status}`);
  const ct = res.headers.get('content-type') || '';
  const okCt = ct.startsWith('image/png');
  if (!okCt) failed++;
  console.log(`${okCt ? '✓' : '✗'} ${path} content-type image/png (${ct || '-'})`);
  const okCache = (res.headers.get('cache-control') || '').includes('max-age=86400');
  if (!okCache) failed++;
  console.log(`${okCache ? '✓' : '✗'} ${path} Cache-Control dipertahankan`);
  const buf = new Uint8Array(await res.arrayBuffer());
  const okPng = buf.length > 1000 && buf[0] === 0x89 && buf[1] === 0x50;
  if (!okPng) failed++;
  console.log(`${okPng ? '✓' : '✗'} ${path} PNG valid (${buf.length} byte)`);
  if (!secHeadersOk(res)) failed++;
  console.log(`${secHeadersOk(res) ? '✓' : '✗'} ${path} membawa header keamanan`);
}

console.log('\n== Header keamanan & aset publik ==');
{
  const targets = ['/health', '/', '/login', '/register', '/forgot', '/docs/api'];
  for (const p of targets) {
    const res = await fetch(BASE + p);
    const pass = secHeadersOk(res);
    if (!pass) failed++;
    console.log(`${pass ? '✓' : '✗'} header keamanan ${p}`);
  }
  const anon = await fetch(BASE + '/dashboard', { redirect: 'manual' });
  const anonPass = anon.status === 302 && anon.headers.get('location') === '/login' && secHeadersOk(anon);
  if (!anonPass) failed++;
  console.log(`${anonPass ? '✓' : '✗'} redirect /dashboard mempertahankan Location + header keamanan`);

  await checkPngRoute('/logo-pse.png');
  await checkPngRoute('/logo-komdigi.png');

  for (const [p, needle] of [
    ['/kebijakan-privasi', 'Kebijakan Privasi'],
    ['/kebijakan-privasi.html', 'Kebijakan Privasi'],
    ['/ketentuan-layanan', 'Ketentuan Layanan'],
    ['/ketentuan-layanan.html', 'Ketentuan Layanan'],
  ]) {
    const res = await fetch(BASE + p, { redirect: 'manual' });
    const text = await res.text();
    const pass = res.status === 200 && (res.headers.get('content-type') || '').startsWith('text/html')
      && text.includes(needle) && secHeadersOk(res);
    if (!pass) failed++;
    console.log(`${pass ? '✓' : '✗'} ${p} → ${res.status} text/html + isi + header keamanan`);
    const legalOk = text.includes('Versi <b>1.1</b>') && text.includes('Berlaku efektif <b>23 Desember 2026</b>')
      && text.includes('Riwayat Perubahan') && !text.includes('031820')
      && !text.includes('class="pse-badge"')
      && text.includes('Portal &amp; Direktori Ekosistem Tristan terdaftar sebagai PSE Lingkup Privat');
    if (!legalOk) failed++;
    console.log(`${legalOk ? '✓' : '✗'} ${p} versi 1.1 + status PSE netral tanpa nomor root`);
  }

  // K51c: negatif path traversal / prototipe → 404, tanpa isi berkas internal.
  for (const p of ['/..%2f.env', '/%2e%2e/.env', '/logo-pse.png/..%2f.env', '/__proto__']) {
    const res = await fetch(BASE + p, { redirect: 'manual' });
    const text = await res.text();
    const pass = res.status === 404
      && !/SESSION_SECRET|TRISTANPAY_API_KEY|ADMIN_PASSWORD|DATABASE_URL/.test(text)
      && secHeadersOk(res);
    if (!pass) failed++;
    console.log(`${pass ? '✓' : '✗'} traversal ${p} → ${res.status}, tanpa isi internal + header keamanan`);
  }
}

const home = await fetch(BASE + '/');
const html = await home.text();
const checks = [
  ['dark theme var', html.includes('--bg:#05070f')],
  ['neon gradient', html.includes('--grad:linear-gradient')],
  ['brand', html.includes('Tristan SMM') || html.includes('Tristan Panel')],
  ['hero heading', html.includes('Engagement')],
  ['faq', html.includes('faq')],
  ['footer', html.includes('footer')],
  ['tanpa badge PSE bernomor di landing', !html.includes('031820') && !html.includes('class="pse-badge"')],
  ['landing tidak mengklaim SMM terdaftar PSE', !html.includes('Tristan SMM terdaftar')],
  ['tautan legal di footer', html.includes('href="/kebijakan-privasi"') && html.includes('href="/ketentuan-layanan"')],
];
for (const [n, v] of checks) { if (!v) failed++; console.log(`${v ? '✓' : '✗'} landing: ${n}`); }

{
  const loginHtml = await (await fetch(BASE + '/login')).text();
  const pass = !loginHtml.includes('031820') && !loginHtml.includes('class="pse-badge"');
  if (!pass) failed++;
  console.log(`${pass ? '✓' : '✗'} tanpa badge PSE bernomor di halaman login`);
  const regRes = await fetch(BASE + '/register', { redirect: 'manual' });
  const regHtml = await regRes.text();
  const linkOk = regHtml.includes('href="/ketentuan-layanan"') && regHtml.includes('href="/kebijakan-privasi"')
    && regHtml.includes('target="_blank"') && regHtml.includes('rel="noopener"');
  if (!linkOk) failed++;
  console.log(`${linkOk ? '✓' : '✗'} tautan legal di checkbox pendaftaran (_blank + noopener)`);
  const consentOk = regHtml.includes('name="consent"') && regHtml.includes('required')
    && regHtml.includes('name="marketing_wa_consent"')
    && regHtml.includes('Ketentuan Layanan v1.1') && regHtml.includes('Kebijakan Privasi v1.1');
  if (!consentOk) failed++;
  console.log(`${consentOk ? '✓' : '✗'} checkbox persetujuan wajib + pemasaran WA terpisah + versi 1.1`);
  if (!(!regHtml.includes('031820'))) { failed++; console.log('✗ halaman register memuat nomor TDPSE root'); }
  else console.log('✓ halaman register tanpa nomor TDPSE root');

  // POST /register tanpa centang persetujuan wajib ditolak 400 (sebelum OTP).
  const csrfCookie = (regRes.headers.getSetCookie?.() || []).map((sc) => sc.split(';')[0]).find((x) => x.startsWith('smm_csrf=')) || '';
  const csrfVal = decodeURIComponent(csrfCookie.split('=').slice(1).join('='));
  const regPost = await fetch(BASE + '/register', {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: csrfCookie },
    body: new URLSearchParams({
      csrf: csrfVal, name: 'Pengguna Tolak', email: `tolak${Date.now()}@x.id`, phone: '081234567899', password: 'rahasia123',
    }).toString(),
  });
  const regPostHtml = await regPost.text();
  const rejectOk = regPost.status === 400 && regPostHtml.includes('menyetujui Ketentuan Layanan');
  if (!rejectOk) failed++;
  console.log(`${rejectOk ? '✓' : '✗'} register tanpa persetujuan ditolak 400 (${regPost.status})`);

  // Dengan persetujuan utama (tanpa opt-in pemasaran) lolos validasi consent → gagal di OTP.
  const regPost2 = await fetch(BASE + '/register', {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: csrfCookie },
    body: new URLSearchParams({
      csrf: csrfVal, name: 'Pengguna Setuju', email: `setuju${Date.now()}@x.id`, phone: '081234567898', password: 'rahasia123', consent: '1',
    }).toString(),
  });
  const regPost2Html = await regPost2.text();
  const mainOk = regPost2.status === 400 && regPost2Html.includes('Kode OTP') && !regPost2Html.includes('menyetujui Ketentuan Layanan');
  if (!mainOk) failed++;
  console.log(`${mainOk ? '✓' : '✗'} persetujuan utama tanpa opt-in pemasaran lolos validasi consent (${regPost2.status})`);
}

// Panel utama: login admin bila kredensial CI tersedia (tanpa menyentuh data lain).
if (process.env.ADMIN_PASSWORD) {
  const jar = new Map();
  const absorb = (res) => {
    for (const sc of res.headers.getSetCookie?.() || []) {
      const [pair] = sc.split(';');
      const i = pair.indexOf('=');
      jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  };
  const ck = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const lg = await fetch(BASE + '/login');
  absorb(lg);
  const lh = await lg.text();
  const csrf = lh.match(/name="csrf" value="([^"]+)"/)?.[1] || '';
  const loginRes = await fetch(BASE + '/login', {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: ck() },
    body: new URLSearchParams({ email: process.env.ADMIN_EMAIL || 'admin@tristan.center', password: process.env.ADMIN_PASSWORD, csrf }).toString(),
  });
  absorb(loginRes);
  {
    // K51c: wrapper header wajib mempertahankan Location + Set-Cookie sesi.
    const lc = loginRes.headers.getSetCookie?.() || [];
    const loginPreserved = loginRes.status === 302 && loginRes.headers.get('location') === '/dashboard'
      && lc.length === 1 && lc[0].startsWith('smm_session=');
    if (!loginPreserved) failed++;
    console.log(`${loginPreserved ? '✓' : '✗'} login: 302 Location /dashboard + 1 Set-Cookie smm_session (${loginRes.status}, ${lc.length} cookie)`);
  }
  const dash = await fetch(BASE + '/dashboard', { headers: { Cookie: ck() }, redirect: 'manual' });
  const dashHtml = await dash.text();
  const pass = dash.status === 200 && !dashHtml.includes('031820') && !dashHtml.includes('class="pse-badge"') && secHeadersOk(dash);
  if (!pass) failed++;
  console.log(`${pass ? '✓' : '✗'} dashboard login: tanpa badge PSE bernomor + header keamanan (${dash.status})`);
}

console.log(failed ? `\n${failed} pemeriksaan gagal` : '\nSemua pemeriksaan lolos');
process.exit(failed ? 1 : 0);
