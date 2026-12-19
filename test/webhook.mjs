// Uji webhook TristanPay end-to-end: tanda tangan HMAC valid → saldo terkredit.
import { createHmac } from 'node:crypto';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const SECRET = process.env.TP_WEBHOOK_SECRET;
const CODE = process.env.DEPOSIT_CODE;

// Baca saldo sebelum webhook.
const { Database } = await import('bun:sqlite');
const db = new Database('/opt/smm/data/smm.db');
const dep = db.query('SELECT * FROM deposits WHERE code = ?').get(CODE);
const userBefore = db.query('SELECT balance FROM users WHERE id = ?').get(dep.user_id);
console.log('sebelum:', { deposit: dep.status, saldo: userBefore.balance });

const payload = JSON.stringify({
  event: 'payment.paid',
  environment: 'live',
  created_at: new Date().toISOString(),
  data: { id: dep.tp_id, order_id: CODE, status: 'paid', amount: dep.total, currency: 'IDR' },
});
const ts = String(Math.floor(Date.now() / 1000));
const sig = createHmac('sha256', SECRET).update(ts).update(payload).digest('hex');
const res = await fetch(BASE + '/webhook/tristanpay', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-TristanPay-Signature': sig, 'X-TristanPay-Timestamp': ts },
  body: payload,
});
console.log('webhook →', res.status, await res.text());

// Webhook dengan signature salah harus ditolak.
const bad = await fetch(BASE + '/webhook/tristanpay', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-TristanPay-Signature': 'deadbeef' },
  body: payload,
});
console.log('webhook salah signature →', bad.status);

// Idempotensi: kirim ulang webhook yang sama.
// Timestamp dihitung ulang (retry pengirim) — dedupe berdasarkan isi event.
const ts2 = String(Math.floor(Date.now() / 1000));
const sig2 = createHmac('sha256', SECRET).update(ts2).update(payload).digest('hex');
const again = await fetch(BASE + '/webhook/tristanpay', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-TristanPay-Signature': sig2, 'X-TristanPay-Timestamp': ts2 },
  body: payload,
});
console.log('webhook ulang →', again.status, await again.text());

const depAfter = db.query('SELECT status, paid_at FROM deposits WHERE code = ?').get(CODE);
const userAfter = db.query('SELECT balance FROM users WHERE id = ?').get(dep.user_id);
const ledger = db.query('SELECT kind, amount, balance_after FROM ledger WHERE ref = ? ORDER BY id').all(CODE);
console.log('sesudah:', { deposit: depAfter, saldo: userAfter.balance, ledger });

const ok = depAfter.status === 'paid' && userAfter.balance === userBefore.balance + dep.total && bad.status === 401 && ledger.length === 1;
console.log(ok ? '\nWebhook end-to-end LOLOS (idempoten + signature terverifikasi)' : '\nGAGAL');
process.exit(ok ? 0 : 1);
