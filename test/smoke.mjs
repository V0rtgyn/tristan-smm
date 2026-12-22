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
  ['badge PSE di landing', html.includes('class="pse-badge"') && html.includes('031820.01/DJAI.PSE/12/2026')],
  ['CSS badge PSE', html.includes('.pse-badge{')],
  ['tautan legal di footer', html.includes('href="/kebijakan-privasi"') && html.includes('href="/ketentuan-layanan"')],
];
for (const [n, v] of checks) { if (!v) failed++; console.log(`${v ? '✓' : '✗'} landing: ${n}`); }

{
  const loginHtml = await (await fetch(BASE + '/login')).text();
  const pass = loginHtml.includes('class="pse-badge"');
  if (!pass) failed++;
  console.log(`${pass ? '✓' : '✗'} badge PSE di halaman login`);
  const regHtml = await (await fetch(BASE + '/register')).text();
  const linkOk = regHtml.includes('href="/ketentuan-layanan"') && regHtml.includes('href="/kebijakan-privasi"')
    && regHtml.includes('target="_blank"') && regHtml.includes('rel="noopener"');
  if (!linkOk) failed++;
  console.log(`${linkOk ? '✓' : '✗'} tautan legal di checkbox pendaftaran (_blank + noopener)`);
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
  absorb(await fetch(BASE + '/login', {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: ck() },
    body: new URLSearchParams({ email: process.env.ADMIN_EMAIL || 'admin@tristan.center', password: process.env.ADMIN_PASSWORD, csrf }).toString(),
  }));
  const dash = await fetch(BASE + '/dashboard', { headers: { Cookie: ck() }, redirect: 'manual' });
  const dashHtml = await dash.text();
  const pass = dash.status === 200 && dashHtml.includes('class="pse-badge"') && secHeadersOk(dash);
  if (!pass) failed++;
  console.log(`${pass ? '✓' : '✗'} dashboard login: badge PSE + header keamanan (${dash.status})`);
}

console.log(failed ? `\n${failed} pemeriksaan gagal` : '\nSemua pemeriksaan lolos');
process.exit(failed ? 1 : 0);
