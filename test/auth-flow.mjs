// Uji alur terautentikasi: login admin, akses dashboard, admin panel.
const BASE = process.env.BASE_URL || 'http://127.0.0.1:3999';
let failed = 0;
const log = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${msg}`); };

function cookieJar() {
  const jar = new Map();
  return {
    header: () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; '),
    absorb(res) {
      for (const sc of res.headers.getSetCookie?.() || []) {
        const [pair] = sc.split(';');
        const i = pair.indexOf('=');
        jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
      }
    },
    get: (k) => jar.get(k),
  };
}

const jar = cookieJar();
let r = await fetch(BASE + '/login');
jar.absorb(r);
const html = await r.text();
const csrf = html.match(/name="csrf" value="([^"]+)"/)?.[1];
log(Boolean(csrf), `CSRF token dari halaman login (${csrf?.slice(0, 8)}…)`);

r = await fetch(BASE + '/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: jar.header() },
  body: new URLSearchParams({ email: 'admin@tristan.center', password: process.env.ADMIN_PASSWORD, csrf }),
  redirect: 'manual',
});
jar.absorb(r);
log(r.status === 302 && r.headers.get('location') === '/dashboard', `Login admin → ${r.status} ${r.headers.get('location')}`);
log(Boolean(jar.get('smm_session')), 'Cookie sesi diterbitkan');

async function get(path, expect = 200) {
  const res = await fetch(BASE + path, { headers: { Cookie: jar.header() }, redirect: 'manual' });
  jar.absorb(res);
  const text = res.status === 200 ? await res.text() : '';
  log(res.status === expect, `GET ${path} → ${res.status}`);
  return { res, text };
}

const home = await get('/dashboard');
log(home.text.includes('Halo,') && home.text.includes('Saldo'), 'Dashboard memuat ringkasan saldo');
const svc = await get('/dashboard/services');
log(svc.text.includes('Katalog Layanan'), 'Halaman layanan termuat');
const orderLink = svc.text.match(/href="\/dashboard\/order\/new\?service=(\d+)"/);
log(Boolean(orderLink), 'Ada tautan buat pesanan');
if (orderLink) await get(`/dashboard/order/new?service=${orderLink[1]}`);
await get('/dashboard/orders');
await get('/dashboard/deposit');
await get('/dashboard/wallet');
await get('/dashboard/profile');
const admin = await get('/admin');
log(admin.text.includes('Admin Panel') && admin.text.includes('Sinkronisasi Katalog'), 'Admin panel termuat');
const depDetail = await fetch(BASE + '/dashboard/deposit', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: jar.header() },
  body: new URLSearchParams({ amount: '50000', csrf: jar.get('smm_csrf') || '' }),
  redirect: 'manual',
});
log([302, 303].includes(depDetail.status), `Buat deposit QRIS → ${depDetail.status}`);
const loc = depDetail.headers.get('location');
if (loc) {
  const d = await get(loc);
  log(d.text.includes('QRIS') || d.text.includes('Pembayaran'), 'Halaman pembayaran deposit termuat');
}

console.log(failed ? `\n${failed} pemeriksaan gagal` : '\nSemua pemeriksaan autentikasi lolos');
process.exit(failed ? 1 : 0);
