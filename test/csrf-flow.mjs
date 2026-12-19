// Uji penuh CSRF seperti browser: token diambil dari cookie, bukan regex HTML.
const BASE = process.env.BASE_URL || 'http://localhost:3000';
let failed = 0;
const log = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${msg}`); };
const jar = new Map();
const absorb = (res) => { for (const sc of res.headers.getSetCookie?.() || []) { const [p] = sc.split(';'); const i = p.indexOf('='); jar.set(p.slice(0, i), p.slice(i + 1)); } };
const hdr = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');

let r = await fetch(BASE + '/login');
absorb(r);
const pageHtml = await r.text();
const meta = pageHtml.match(/name="csrf" value="([^"]+)"/)?.[1];
log(Boolean(meta) && !meta.includes('object'), `CSRF dari form login valid (${meta?.slice(0, 8)})`);
log(jar.get('smm_csrf') === meta, 'Cookie CSRF == token form (double-submit konsisten)');

r = await fetch(BASE + '/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: hdr() },
  body: new URLSearchParams({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, csrf: meta }),
  redirect: 'manual',
});
absorb(r);
log(r.status === 302, `Login → ${r.status}`);

// Dashboard harus menerbitkan cookie CSRF baru yang bisa dibaca JS.
r = await fetch(BASE + '/dashboard', { headers: { Cookie: hdr() } });
absorb(r);
const dashHtml = await r.text();
log(dashHtml.includes('name="csrf"') && jar.get('smm_csrf')?.length >= 20, 'Dashboard menerbitkan cookie CSRF');
log(dashHtml.includes('DOMContentLoaded'), 'Skrip auto-inject CSRF termuat');

// Submit form deposit memakai token dari cookie (meniru browser).
const csrf = jar.get('smm_csrf');
r = await fetch(BASE + '/dashboard/deposit', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: hdr() },
  body: new URLSearchParams({ amount: '50000', csrf }),
  redirect: 'manual',
});
const loc = r.headers.get('location') || '';
log(/\/dashboard\/deposit\/DEP-/.test(loc), `Submit deposit via cookie CSRF → ${loc || r.status}`);

console.log(failed ? `\n${failed} gagal` : '\nCSRF browser-flow LOLOS');
process.exit(failed ? 1 : 0);
