// Uji verifikasi tanda tangan webhook pembayaran (legacy + internal v1).
// Jalankan: bun test/webhook-signature.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const secret = 'whsec-uji-tristan';
process.env.TRISTANPAY_WEBHOOK_SECRET = secret;
process.env.SESSION_SECRET ||= '0123456789abcdef0123456789abcdef';
const { verifyTpSignature, verifyTristanSignature } = await import('../src/lib.js');
const raw = JSON.stringify({ event: 'payment.paid', data: { order_id: 'TRX-1', status: 'paid' } });
const now = Math.floor(Date.now() / 1000);

const legacy = crypto.createHmac('sha256', secret).update(String(now)).update(raw).digest('hex');
assert.equal(verifyTpSignature(raw, legacy, String(now)), true);
assert.equal(verifyTpSignature(raw, legacy, String(now - 600)), false);
assert.equal(verifyTpSignature(`${raw} `, legacy, String(now)), false);

const v1 = crypto.createHmac('sha256', secret).update(String(now)).update('.').update(raw).digest('hex');
assert.equal(verifyTristanSignature(raw, `t=${now},v1=${v1}`, secret, now), true);
assert.equal(verifyTristanSignature(raw, `t=${now},kid=pay-1,v1=${v1}`, secret, now), true);
assert.equal(verifyTristanSignature(raw, `t=${now},v1=${'0'.repeat(64)}`, secret, now), false);
assert.equal(verifyTristanSignature(raw, 'bukan-header', secret, now), false);

const oldTs = now - 600;
const oldV1 = crypto.createHmac('sha256', secret).update(String(oldTs)).update('.').update(raw).digest('hex');
assert.equal(verifyTristanSignature(raw, `t=${oldTs},v1=${oldV1}`, secret, now), false);

const futureTs = now + 120;
const futureV1 = crypto.createHmac('sha256', secret).update(String(futureTs)).update('.').update(raw).digest('hex');
assert.equal(verifyTristanSignature(raw, `t=${futureTs},v1=${futureV1}`, secret, now), false);

console.log('webhook-signature SMM: semua asersi lulus');
