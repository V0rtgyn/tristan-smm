// Uji integrasi langsung: OTP WhatsApp nyata + pembuatan QRIS TristanPay.
import { Database } from 'bun:sqlite';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3999';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@tristan.center';
let failed = 0;
const log = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? '✓' : '✗'} ${msg}`); };

const jar = new Map();
const absorb = (res) => { for (const sc of res.headers.getSetCookie?.() || []) { const [p] = sc.split(';'); const i = p.indexOf('='); jar.set(p.slice(0, i), p.slice(i + 1)); } };
const hdr = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
const dataDir = process.env.DATA_DIR || '/tmp/opencode/smm-test-data';
const db = new Database(`${dataDir}/smm.db`);

// --- 1) OTP lupa sandi: kirim ke WhatsApp admin (nyata) ---
let r = await fetch(BASE + '/forgot');
absorb(r);
let csrf = (await r.text()).match(/name="csrf" value="([^"]+)"/)?.[1];
r = await fetch(BASE + '/api/otp/forgot', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Cookie: hdr() },
  body: JSON.stringify({ email: ADMIN_EMAIL, csrf }),
});
const otpRes = await r.json().catch(() => ({}));
log(otpRes.ok === true, `Kirim OTP lupa sandi via WhatsApp → ${JSON.stringify(otpRes)}`);

const admin = db.query('SELECT phone FROM users WHERE email = ?').get(ADMIN_EMAIL);
const otpRow = db.query('SELECT code FROM otps WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1').get(admin?.phone, 'reset');
log(Boolean(otpRow?.code), `OTP reset tersimpan (${otpRow?.code})`);

// --- 2) Reset sandi dengan OTP ---
r = await fetch(BASE + '/forgot', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: hdr() },
  body: new URLSearchParams({ email: ADMIN_EMAIL, otp: otpRow?.code || '', password: process.env.ADMIN_PASSWORD || 'admin123', csrf }),
  redirect: 'manual',
});
const resetTxt = await r.text();
log(r.status === 200 && resetTxt.includes('berhasil diubah'), `Reset sandi dengan OTP → ${r.status}`);

// --- 3) Registrasi pengguna baru (nomor bebas) ---
const uniq = Date.now();
const email = `uji${uniq}@example.com`;
r = await fetch(BASE + '/register');
absorb(r);
csrf = (await r.text()).match(/name="csrf" value="([^"]+)"/)?.[1];
r = await fetch(BASE + '/api/otp/send', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Cookie: hdr() },
  body: JSON.stringify({ name: 'Uji SMM', email, phone: '6281234567890', csrf }),
});
const regOtp = await r.json().catch(() => ({}));
log(regOtp.ok === true, `Kirim OTP registrasi → ${JSON.stringify(regOtp)}`);
const regRow = db.query('SELECT code FROM otps WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1').get('6281234567890', 'register');
if (regRow?.code) {
  r = await fetch(BASE + '/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: hdr() },
    body: new URLSearchParams({ name: 'Uji SMM', email, phone: '6281234567890', password: 'rahasia123', otp: regRow.code, csrf, consent: '1' }),
    redirect: 'manual',
  });
  absorb(r);
  log(r.status === 302 && r.headers.get('location') === '/dashboard', `Registrasi dengan OTP → ${r.status} ${r.headers.get('location')}`);

  // --- 4) Deposit QRIS nyata ---
  r = await fetch(BASE + '/dashboard/deposit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: hdr() },
    body: new URLSearchParams({ amount: '50000', csrf: jar.get('smm_csrf') }),
    redirect: 'manual',
  });
  const loc = r.headers.get('location') || '';
  log(/\/dashboard\/deposit\/DEP-/.test(loc), `Deposit dibuat → ${loc}`);
  if (/\/dashboard\/deposit\/DEP-/.test(loc)) {
    const page = await fetch(BASE + loc, { headers: { Cookie: hdr() } });
    const t = await page.text();
    log(t.includes('data:image/png;base64'), 'Halaman deposit menampilkan QR QRIS');
    const dep = db.query('SELECT code, status, qris_content, checkout_url, tp_id FROM deposits ORDER BY id DESC LIMIT 1').get();
    log(Boolean(dep?.qris_content), `QRIS TristanPay diterima: ${dep?.qris_content?.slice(0, 30)}… (id ${dep?.tp_id})`);
  }
}

console.log(failed ? `\n${failed} pemeriksaan gagal` : '\nSemua pemeriksaan integrasi lolos');
process.exit(failed ? 1 : 0);
