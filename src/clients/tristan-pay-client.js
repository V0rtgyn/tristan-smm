/**
 * Klien internal standar TristanPay (kontrak: shared-contracts/core-api.json).
 *
 * Semua panggilan server-to-server memakai endpoint internal (default
 * `http://127.0.0.1:3000`) dan menyertakan `business_code` lini bisnis.
 * Verifikasi webhook mendukung `X-Tristan-Signature` v1 dan legacy
 * `X-TristanPay-Signature` (HMAC-SHA256 atas `timestamp + raw body`).
 */
import crypto from 'node:crypto';

export const BUSINESS_CODES = ['HOSTING', 'TRISATEL', 'HYDRO', 'SMM', 'PPOB'];

export function normalizeBusinessCode(value, fallback = null) {
  const code = String(value ?? '').trim().toUpperCase();
  if (!code) return fallback;
  if (!BUSINESS_CODES.includes(code)) {
    throw new Error(`business_code tidak dikenal: ${code}`);
  }
  return code;
}

function timingSafeEqualHex(a, b) {
  const left = Buffer.from(String(a || ''), 'utf8');
  const right = Buffer.from(String(b || ''), 'utf8');
  return left.length === right.length && left.length > 0 && crypto.timingSafeEqual(left, right);
}

export function parseSignatureHeader(header) {
  let t = '';
  let v1 = '';
  for (const part of String(header || '').split(',')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === 't') t = value;
    else if (key === 'v1') v1 = value;
  }
  return { t, v1 };
}

/**
 * Verifikasi webhook TristanPay. `headers` boleh berupa objek Header WHATWG
 * (Request ⇄ Fetch) atau objek biasa. Mengembalikan { ok, mode, error? }.
 */
export function verifyTristanPayWebhook(headers, rawBody, secret, { toleranceSec = 300 } = {}) {
  const get = (name) => {
    if (!headers) return '';
    if (typeof headers.get === 'function') return String(headers.get(name) || '');
    const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
    return key ? String(headers[key] || '') : '';
  };
  if (!secret) return { ok: false, mode: 'none', error: 'webhook secret kosong' };
  const raw = typeof rawBody === 'string' ? rawBody : Buffer.from(rawBody || '').toString('utf8');
  const v1Header = get('x-tristan-signature');
  if (v1Header) {
    const { t, v1 } = parseSignatureHeader(v1Header);
    const nowSec = Math.floor(Date.now() / 1000);
    const tsNum = Number(t);
    if (!/^\d+$/.test(t) || !/^[a-f0-9]{64}$/i.test(v1)
      || tsNum > nowSec + 60 || Math.abs(nowSec - tsNum) > toleranceSec) {
      return { ok: false, mode: 'v1', error: 'timestamp atau format signature tidak valid' };
    }
    const expected = crypto.createHmac('sha256', secret).update(t).update('.').update(raw, 'utf8').digest('hex');
    return timingSafeEqualHex(v1.toLowerCase(), expected)
      ? { ok: true, mode: 'v1' }
      : { ok: false, mode: 'v1', error: 'signature tidak cocok' };
  }
  const legacy = get('x-tristanpay-signature');
  const ts = get('x-tristanpay-timestamp').trim();
  if (!legacy) return { ok: false, mode: 'none', error: 'signature tidak ada' };
  const nowSec = Math.floor(Date.now() / 1000);
  if (!/^\d+$/.test(ts) || Math.abs(nowSec - Number(ts)) > toleranceSec) {
    return { ok: false, mode: 'legacy', error: 'timestamp tidak valid' };
  }
  const expected = crypto.createHmac('sha256', secret).update(ts).update(raw, 'utf8').digest('hex');
  return timingSafeEqualHex(legacy, expected)
    ? { ok: true, mode: 'legacy' }
    : { ok: false, mode: 'legacy', error: 'signature tidak cocok' };
}

export class TristanPayClient {
  constructor({
    baseUrl = process.env.TRISTANPAY_INTERNAL_URL
      || process.env.TRISTANPAY_BASE_URL
      || 'http://127.0.0.1:3000',
    apiKey = process.env.TRISTANPAY_API_KEY || '',
    webhookSecret = process.env.TRISTANPAY_WEBHOOK_SECRET || '',
    businessCode = process.env.TRISTAN_BUSINESS_CODE || 'SMM',
    timeoutMs = Number(process.env.TRISTANPAY_TIMEOUT_MS || 30000),
  } = {}) {
    this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.apiKey = apiKey;
    this.webhookSecret = webhookSecret;
    this.businessCode = normalizeBusinessCode(businessCode, 'SMM');
    this.timeoutMs = timeoutMs;
  }

  headers() {
    if (!this.apiKey) throw new Error('TRISTANPAY_API_KEY belum diset');
    return { 'X-Api-Key': this.apiKey, 'Content-Type': 'application/json' };
  }

  async createPayment({
    orderId, amount, payMethod = 'ID_QRIS', bankCode, description,
    customerName = '', customerPhone = '', customerEmail = '',
    callbackUrl, returnUrl, metadata, businessCode,
  }) {
    const code = normalizeBusinessCode(businessCode, this.businessCode);
    const body = {
      order_id: orderId,
      amount,
      pay_method: payMethod,
      business_code: code,
      customer: {
        name: customerName || 'Pelanggan',
        phone: customerPhone || '',
        email: customerEmail || undefined,
      },
      description,
      metadata: { ...(metadata || {}), business_code: code },
    };
    if (bankCode) body.bank_code = bankCode;
    if (callbackUrl) body.callback_url = callbackUrl;
    if (returnUrl) body.return_url = returnUrl;
    const res = await fetch(`${this.baseUrl}/api/v1/payments`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const j = await res.json().catch(() => null);
    const okFlag = j?.success ?? j?.ok;
    if (!res.ok || !okFlag) {
      return {
        ok: false,
        status: res.status,
        error: j?.error?.message || j?.error || j?.message || `HTTP ${res.status}`,
      };
    }
    const d = j.data;
    return {
      ok: true,
      id: d.id,
      checkout_url: d.checkout_url,
      qris_content: d.qris_content || d.qr_string || '',
      expires_at: d.expires_at,
      status: d.status || 'pending',
      business_code: d.business_code || code,
    };
  }

  async getPayment(tpId) {
    const res = await fetch(`${this.baseUrl}/api/v1/payments/${encodeURIComponent(tpId)}`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(15000),
    });
    const j = await res.json().catch(() => null);
    const okFlag = j?.success ?? j?.ok;
    if (!res.ok || !okFlag) {
      return {
        ok: false,
        status: res.status,
        error: j?.error?.message || j?.error || j?.message || `HTTP ${res.status}`,
      };
    }
    return { ok: true, ...j.data };
  }

  verifyWebhook(headers, rawBody, opts) {
    return verifyTristanPayWebhook(headers, rawBody, this.webhookSecret, opts);
  }
}

export function createTristanPayClient(options) {
  return new TristanPayClient(options);
}

export default TristanPayClient;
