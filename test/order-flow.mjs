// Uji alur pesanan: buat order → kirim ke FYP → cek status/refund.
import { Database } from 'bun:sqlite';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const db = new Database('/opt/smm/data/smm.db');
const jar = new Map();
const absorb = (res) => { for (const sc of res.headers.getSetCookie?.() || []) { const [p] = sc.split(';'); const i = p.indexOf('='); jar.set(p.slice(0, i), p.slice(i + 1)); } };
const hdr = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
const log = (ok, msg) => console.log(`${ok ? '✓' : '✗'} ${msg}`);

// Login sebagai pengguna uji (yang tadi deposit 50rb).
const email = process.env.TEST_EMAIL;
let r = await fetch(BASE + '/login');
absorb(r);
const csrf = (await r.text()).match(/name="csrf" value="([^"]+)"/)?.[1];
r = await fetch(BASE + '/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: hdr() },
  body: new URLSearchParams({ email, password: process.env.TEST_PASSWORD, csrf }),
  redirect: 'manual',
});
absorb(r);
log(r.status === 302, `Login pengguna (${email}) → ${r.status}`);

const me = db.query('SELECT id, name, balance FROM users WHERE email = ?').get(email);
console.log('saldo awal:', me.balance);

// Pilih service termurah dengan min <= qty dan harga wajar.
const svc = db.query(`SELECT * FROM services WHERE active=1 AND min <= 100 ORDER BY rate ASC LIMIT 1`).get();
const price = Math.max(Math.ceil((Math.round(svc.rate * (1 + svc.markup_pct / 100)) * 100) / 1000), 100);
console.log('layanan:', svc.name, '| harga:', price);

const dep = await fetch(BASE + '/dashboard/order/new', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: hdr() },
  body: new URLSearchParams({ service: String(svc.id), link: 'https://instagram.com/p/ujiTEST', quantity: '100', csrf: jar.get('smm_csrf') }),
  redirect: 'manual',
});
const loc = dep.headers.get('location') || '';
log(dep.status === 302, `Buat pesanan → ${dep.status} ${loc}`);

const order = db.query('SELECT * FROM orders ORDER BY id DESC LIMIT 1').get();
console.log('order:', { code: order.code, status: order.status, fyp_order_id: order.fyp_order_id, price: order.price, error: order.error_message });

const userAfter = db.query('SELECT balance FROM users WHERE id = ?').get(me.id);
console.log('saldo akhir:', userAfter.balance);

if (order.status === 'processing' && order.fyp_order_id) {
  log(true, `Pesanan terkirim ke FYP (id ${order.fyp_order_id})`);
  log(userAfter.balance === me.balance - order.price, 'Saldo terpotong sesuai harga pesanan');
  // Simulasi poll status.
  const poll = await fetch(BASE + '/api/health').catch(() => null);
  log(Boolean(poll), 'Server masih hidup setelah order');
} else if (order.status === 'failed' && order.refunded) {
  log(true, `Pesanan gagal & saldo direfund otomatis (${order.error_message})`);
  log(userAfter.balance === me.balance, 'Saldo kembali penuh setelah refund');
} else {
  log(false, `Status pesanan tak terduga: ${order.status}`);
}
