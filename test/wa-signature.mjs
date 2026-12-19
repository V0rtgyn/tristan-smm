#!/usr/bin/env bun
/**
 * Uji tanda tangan internal v1 + Idempotency-Key pada pengirim WA SMM (body JSON).
 *   bun test/wa-signature.mjs
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-wa-'));
process.env.DATA_DIR = tmp;
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'rahasia-uji-panjang-sekali';
process.env.WAGATEWAY_BASE_URL = 'https://gw.uji/';
process.env.WAGATEWAY_DEVICE_TOKEN = 'twg_uji_smm';
process.env.WAGATEWAY_HMAC_SECRET = 'c'.repeat(64);
process.env.WAGATEWAY_HMAC_KEY_ID = 'smm';

const calls = [];
globalThis.fetch = async (url, opts) => {
  calls.push({ url: String(url), opts });
  return new Response(JSON.stringify({ status: true, data: [{ id: 'msg_1' }] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
};

const { sendMessage, notify } = await import('../src/wa.js');
const { CONFIG } = await import('../src/lib.js');

const target = '081298765432';
const message = 'Pesanan SMM selesai 🎉';
const res = await sendMessage(target, message, { idempotencyKey: 'smm:order:ORD-1:6281298765432' });
assert.equal(res.ok, true);
assert.equal(calls.length, 1);

const call = calls[0];
assert.equal(call.url, 'https://gw.uji/send');
assert.equal(call.opts.headers.Authorization, 'twg_uji_smm');
assert.equal(call.opts.headers['Content-Type'], 'application/json');
assert.equal(call.opts.headers['X-Tristan-Key-Id'], 'smm');
assert.equal(call.opts.headers['Idempotency-Key'], 'smm:order:ORD-1:6281298765432');

const match = /^t=(\d+),v1=([a-f0-9]{64})$/.exec(call.opts.headers['X-Tristan-Signature'] || '');
assert.ok(match, 'X-Tristan-Signature harus format v1');
const expected = crypto.createHmac('sha256', process.env.WAGATEWAY_HMAC_SECRET)
  .update(`${match[1]}.${call.opts.body}`)
  .digest('hex');
assert.equal(match[2], expected, 'HMAC harus atas byte JSON persis yang dikirim');
const json = JSON.parse(call.opts.body);
assert.equal(json.target, '6281298765432');
assert.equal(json.message, message);

// notify() meneruskan kunci idempotensi dan memvalidasi target.
calls.length = 0;
await notify('081298765432', 'Halo', { idempotencyKey: 'smm:deposit:DEP-1:6281298765432' });
assert.equal(calls[0].opts.headers['Idempotency-Key'], 'smm:deposit:DEP-1:6281298765432');

// Tanpa secret → mode legacy.
calls.length = 0;
const original = CONFIG.wa.hmacSecret;
CONFIG.wa.hmacSecret = '';
await sendMessage(target, message);
assert.equal(calls[0].opts.headers['X-Tristan-Signature'], undefined);
assert.equal(calls[0].opts.headers.Authorization, 'twg_uji_smm');
CONFIG.wa.hmacSecret = original;

fs.rmSync(tmp, { recursive: true, force: true });
console.log('wa-signature SMM: semua asersi lulus');
