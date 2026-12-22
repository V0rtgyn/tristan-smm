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

const home = await fetch(BASE + '/');
const html = await home.text();
const checks = [
  ['dark theme var', html.includes('--bg:#05070f')],
  ['neon gradient', html.includes('--grad:linear-gradient')],
  ['brand', html.includes('Tristan SMM') || html.includes('Tristan Panel')],
  ['hero heading', html.includes('Engagement')],
  ['faq', html.includes('faq')],
  ['footer', html.includes('footer')],
];
for (const [n, v] of checks) { if (!v) failed++; console.log(`${v ? '✓' : '✗'} landing: ${n}`); }

console.log(failed ? `\n${failed} pemeriksaan gagal` : '\nSemua pemeriksaan lolos');
process.exit(failed ? 1 : 0);
