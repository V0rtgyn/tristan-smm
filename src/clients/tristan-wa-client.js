/**
 * Klien internal standar Tristan WA Gateway (kontrak: shared-contracts/core-api.json).
 *
 * Dua jalur:
 *   1. Internal — `POST /api/internal/send-message` dengan
 *      `X-Tristan-Internal-Key` (+ opsional `X-Tristan-Signature` v1).
 *   2. Legacy device token — `POST /send` dengan `Authorization: <token>`.
 *
 * Pengiriman bersifat best-effort: pemanggil tidak boleh menganggap kegagalan
 * WhatsApp sebagai kegagalan transaksi bisnis.
 */
import crypto from 'node:crypto';

export const TEMPLATE_NAMES = ['INVOICE_NEW', 'PAYMENT_PAID', 'SERVICE_SUSPENDED', 'SYSTEM_ALERT'];

export function normalizePhone(input) {
  let n = String(input ?? '').replace(/[^0-9]/g, '');
  if (!n) return '';
  if (n.startsWith('0')) n = `62${n.slice(1)}`;
  else if (n.startsWith('8')) n = `62${n}`;
  else if (n.startsWith('620')) n = `62${n.slice(3)}`;
  return n;
}

export function normalizeTarget(value) {
  const t = String(value ?? '').trim().toLowerCase();
  if (/^\d{10,25}(-\d{10,25})?@g\.us$/.test(t)) return t;
  return normalizePhone(t);
}

export class TristanWaClient {
  constructor({
    baseUrl = process.env.WAGATEWAY_INTERNAL_URL
      || process.env.WAGATEWAY_BASE_URL
      || 'http://127.0.0.1:3210',
    deviceToken = process.env.WAGATEWAY_DEVICE_TOKEN || '',
    internalKey = process.env.TRISTAN_INTERNAL_SEND_KEY || '',
    hmacSecret = process.env.WAGATEWAY_HMAC_SECRET || '',
    keyId = process.env.WAGATEWAY_HMAC_KEY_ID || 'smm',
    businessCode = process.env.TRISTAN_BUSINESS_CODE || 'SMM',
    timeoutMs = Number(process.env.WAGATEWAY_TIMEOUT_MS || 15000),
    legacyFormat = 'form',
  } = {}) {
    this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.deviceToken = deviceToken;
    this.internalKey = internalKey;
    this.hmacSecret = hmacSecret;
    this.keyId = keyId;
    this.businessCode = businessCode;
    this.timeoutMs = timeoutMs;
    this.legacyFormat = legacyFormat;
  }

  isConfigured() {
    return Boolean(this.baseUrl && (this.internalKey || this.deviceToken));
  }

  useInternal() {
    return Boolean(this.internalKey);
  }

  signedHeaders(body) {
    const internal = this.useInternal();
    const jsonLegacy = !internal && this.legacyFormat === 'json';
    const headers = internal || jsonLegacy
      ? { 'Content-Type': 'application/json' }
      : { 'Content-Type': 'application/x-www-form-urlencoded' };
    if (internal) headers['X-Tristan-Internal-Key'] = this.internalKey;
    else headers.Authorization = this.deviceToken;
    if (this.hmacSecret) {
      const ts = String(Math.floor(Date.now() / 1000));
      const v1 = crypto.createHmac('sha256', this.hmacSecret).update(`${ts}.${body}`).digest('hex');
      headers['X-Tristan-Signature'] = `t=${ts},v1=${v1}`;
      headers['X-Tristan-Key-Id'] = this.keyId;
      headers['X-Tristan-Delivery'] = crypto.randomUUID();
    }
    return headers;
  }

  async send({ target, message, template, vars, businessCode, idempotencyKey, delay } = {}) {
    const to = normalizeTarget(target);
    if (!to) return { ok: false, error: 'Nomor tujuan tidak valid' };
    if (!this.isConfigured()) return { ok: false, error: 'Gateway WhatsApp belum dikonfigurasi' };
    if (!template && !String(message || '').trim()) return { ok: false, error: 'Pesan kosong' };
    const code = String(businessCode || this.businessCode || '').trim().toUpperCase() || undefined;

    let url;
    let body;
    let headers;
    if (this.useInternal()) {
      url = `${this.baseUrl}/api/internal/send-message`;
      const payload = { target: to, business_code: code };
      if (template) payload.template = template;
      if (message) payload.message = message;
      if (vars && typeof vars === 'object') payload.vars = vars;
      if (delay != null) payload.delay = delay;
      body = JSON.stringify(payload);
      headers = this.signedHeaders(body);
    } else {
      url = `${this.baseUrl}/send`;
      if (this.legacyFormat === 'json') {
        const payload = { target: to, message: String(message || '') };
        if (code) payload.business_code = code;
        body = JSON.stringify(payload);
      } else {
        const form = { target: to, message: String(message || '') };
        if (code) form.business_code = code;
        body = new URLSearchParams(form).toString();
      }
      headers = this.signedHeaders(body);
    }
    if (idempotencyKey && /^[A-Za-z0-9._:-]{8,128}$/.test(String(idempotencyKey))) {
      headers['Idempotency-Key'] = String(idempotencyKey);
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      const raw = await res.text().catch(() => '');
      let data = null;
      try { data = JSON.parse(raw); } catch { data = null; }
      if (data?.status === true) {
        const id = data.data?.[0]?.id || data.id || '';
        return { ok: true, id, target: to, business_code: code || null };
      }
      const reason = data?.reason || data?.error || raw.slice(0, 200) || `HTTP ${res.status}`;
      return { ok: false, error: String(reason), status: res.status };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  async sendTemplate(target, template, vars = {}, opts = {}) {
    return this.send({ target, template, vars, ...opts });
  }
}

export function createTristanWaClient(options) {
  return new TristanWaClient(options);
}

export default TristanWaClient;
