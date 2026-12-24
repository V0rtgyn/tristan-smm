import { createHash, createHmac, timingSafeEqual, randomInt, randomBytes } from 'node:crypto';
import { db, now, refCode, getSetting, setSetting } from './db.js';
import { verifyTristanPayWebhook } from './clients/tristan-pay-client.js';

const env = (k, d = '') => process.env[k] ?? d;
const isProd = env('NODE_ENV', 'development') === 'production';

export const CONFIG = {
  env: env('NODE_ENV', 'development'),
  port: Number(env('PORT', '3000')),
  // Default loopback: server berada di belakang Cloudflare Tunnel/reverse proxy.
  // Set HOST=0.0.0.0 eksplisit hanya bila memang perlu semua antarmuka.
  host: env('HOST', '127.0.0.1'),
  baseUrl: env('PUBLIC_BASE_URL', 'http://localhost:3000').replace(/\/$/, ''),
  brand: env('BRAND_NAME', 'Tristan SMM'),
  brandTagline: env('BRAND_TAGLINE', 'Social Media Marketing Panel'),
  supportEmail: env('SUPPORT_EMAIL', 'support@tristan.center'),
  supportWa: env('SUPPORT_WA', ''),
  sessionSecret: env('SESSION_SECRET', isProd ? '' : randomBytes(32).toString('hex')),
  devPayments: !isProd && env('ALLOW_DEV_PAYMENTS', '0') === '1',
  sessionTtlDays: Number(env('SESSION_TTL_DAYS', '14')),
  admin: {
    email: env('ADMIN_EMAIL', 'admin@tristan.center'),
    password: env('ADMIN_PASSWORD', isProd ? '' : 'admin123'),
    name: env('ADMIN_NAME', 'Admin Tristan SMM'),
    phone: env('ADMIN_PHONE', '628000000000'),
  },
  fyp: {
    baseUrl: env('FYP_BASE_URL', 'https://fyp.id/api/v2').replace(/\/$/, ''),
    apiKey: env('FYP_API_KEY', ''),
    enabled: Boolean(env('FYP_API_KEY', '')),
  },
  tp: {
    baseUrl: env('TRISTANPAY_BASE_URL', 'https://pay.tristan.center').replace(/\/$/, ''),
    internalUrl: env('TRISTANPAY_INTERNAL_URL', '').replace(/\/+$/, ''),
    businessCode: env('TRISTANPAY_BUSINESS_CODE', 'SMM'),
    apiKey: env('TRISTANPAY_API_KEY', ''),
    webhookSecret: env('TRISTANPAY_WEBHOOK_SECRET', ''),
    method: env('TRISTANPAY_METHOD', 'ID_QRIS'),
    // Callback internal (loopback) agar webhook tidak melewati edge publik.
    callbackUrl: env('TRISTANPAY_CALLBACK_URL', `http://127.0.0.1:${Number(env('PORT', '3000'))}/webhook/tristanpay`),
  },
  wa: {
    baseUrl: env('WAGATEWAY_BASE_URL', 'https://wagateway.tristan.center').replace(/\/+$/, ''),
    internalUrl: env('WAGATEWAY_INTERNAL_URL', '').replace(/\/+$/, ''),
    internalKey: env('TRISTAN_INTERNAL_SEND_KEY', ''),
    businessCode: env('WAGATEWAY_BUSINESS_CODE', 'SMM'),
    token: env('WAGATEWAY_DEVICE_TOKEN', ''),
    enabled: Boolean(env('WAGATEWAY_DEVICE_TOKEN', '')),
    hmacSecret: env('WAGATEWAY_HMAC_SECRET', ''),
    keyId: env('WAGATEWAY_HMAC_KEY_ID', 'smm'),
    notifyEnabled: env('WA_NOTIFY_ENABLED', '1') !== '0',
  },
  turnstile: {
    siteKey: env('TURNSTILE_SITE_KEY', ''),
    secretKey: env('TURNSTILE_SECRET_KEY', ''),
    required: Boolean(env('TURNSTILE_SITE_KEY', '') && env('TURNSTILE_SECRET_KEY', '')),
    // Halaman tempat widget dipasang (login, register, forgot, deposit).
    pages: env('TURNSTILE_PAGES', 'login,register,forgot').split(',').map((s) => s.trim()).filter(Boolean),
  },
  api: {
    enabled: env('API_ENABLED', '1') !== '0',
    rateLimitPerMin: Number(env('API_RATE_LIMIT_PER_MIN', '60')),
  },
  economy: {
    defaultMarkupPct: Number(env('DEFAULT_MARKUP_PCT', '30')),
    minDeposit: Number(env('MIN_DEPOSIT', '10000')),
    maxDeposit: Number(env('MAX_DEPOSIT', '10000000')),
    minOrderTotal: Number(env('MIN_ORDER_TOTAL', '100')),
  },
  intervals: {
    orderPoll: Number(env('ORDER_POLL_INTERVAL_MS', '60000')),
    depositPoll: Number(env('DEPOSIT_POLL_INTERVAL_MS', '45000')),
    serviceSync: Number(env('SERVICE_SYNC_INTERVAL_MS', '21600000')),
  },
};

export const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
export const dt = (ms) => (ms ? new Date(ms).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '-');

export const esc = (s) => String(s ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

/* ---------------------------------------------------------------------------
 * Password & sesi
 * ------------------------------------------------------------------------- */
export async function hashPassword(plain) {
  return Bun.password.hash(plain, { algorithm: 'bcrypt', cost: 10 });
}
export async function verifyPassword(plain, hash) {
  try { return await Bun.password.verify(plain, hash); } catch { return false; }
}

const tokenHash = (token) => createHash('sha256').update(String(token)).digest('hex');
export function createSession(userId) {
  const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
  db.query('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .run(tokenHash(token), userId, now() + CONFIG.sessionTtlDays * 86400_000);
  return token;
}
export function sessionUser(token) {
  if (!token) return null;
  const row = db.query(`
    SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ?`).get(tokenHash(token));
  if (!row || row.expires_at < now() || row.status !== 'active') return null;
  delete row.expires_at;
  return row;
}
export function destroySession(token) {
  if (token) db.query('DELETE FROM sessions WHERE token = ?').run(tokenHash(token));
}
export function revokeAllSessions(userId) {
  db.query('DELETE FROM sessions WHERE user_id = ?').run(userId);
}
export function cleanupSessions() {
  db.query('DELETE FROM sessions WHERE expires_at < ?').run(now());
}

/* ---------------------------------------------------------------------------
 * User helpers
 * ------------------------------------------------------------------------- */
export function userById(id) {
  return db.query('SELECT * FROM users WHERE id = ?').get(id);
}
export function userByEmail(email) {
  return db.query('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase());
}
export async function createUser({
  name, email, phone, password, parentId, role = 'member',
  consentPrivacyVersion = null, consentTosVersion = null, consentAcceptedAt = null,
  marketingWaConsent = 0, marketingWaConsentAt = null,
}) {
  const hash = await hashPassword(password);
  const mk = marketingWaConsent ? 1 : 0;
  const info = db.query(`
    INSERT INTO users (name, email, phone, password_hash, role, ref_code, parent_id, status, created_at,
      consent_privacy_version, consent_tos_version, consent_accepted_at, marketing_wa_consent, marketing_wa_consent_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)`)
    .run(name, String(email).toLowerCase(), phone || '', hash, role, refCode(name), parentId ?? null, now(),
      consentPrivacyVersion, consentTosVersion, consentAcceptedAt, mk, mk ? (marketingWaConsentAt ?? now()) : null);
  return userById(Number(info.lastInsertRowid));
}

/* ---------------------------------------------------------------------------
 * Ledger saldo — satu-satunya pintu perubahan saldo.
 * amount positif = kredit, negatif = debit. Mengembalikan saldo baru.
 * ------------------------------------------------------------------------- */
export function adjustBalance(userId, amount, { kind = 'adjust', ref = '', note = '' } = {}) {
  const amt = Math.round(Number(amount) || 0);
  if (!amt) return userById(userId)?.balance ?? 0;
  const tx = db.transaction(() => {
    const u = db.query('SELECT balance FROM users WHERE id = ?').get(userId);
    if (!u) throw new Error('Pengguna tidak ditemukan');
    const after = u.balance + amt;
    if (after < 0) throw new Error('Saldo tidak mencukupi');
    db.query('UPDATE users SET balance = ? WHERE id = ?').run(after, userId);
    db.query(`INSERT INTO ledger (user_id, kind, amount, balance_after, ref, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(userId, kind, amt, after, ref, note, now());
    return after;
  });
  return tx();
}

export const hasBalance = (user, amount) => Number(user?.balance || 0) >= Number(amount || 0);

/* ---------------------------------------------------------------------------
 * OTP
 * ------------------------------------------------------------------------- */
export function normalizePhone(input) {
  let n = String(input ?? '').replace(/[^0-9]/g, '');
  if (!n) return '';
  if (n.startsWith('0')) n = '62' + n.slice(1);
  else if (n.startsWith('8')) n = '62' + n;
  else if (n.startsWith('620')) n = '62' + n.slice(3);
  return n;
}
export function genOtp() {
  return String(randomInt(100000, 1000000));
}
export function saveOtp({ phone, email = '', purpose = 'register' }) {
  const code = genOtp();
  const expires = now() + 5 * 60_000;
  db.query('DELETE FROM otps WHERE phone = ? AND purpose = ?').run(phone, purpose);
  db.query(`INSERT INTO otps (phone, email, code, purpose, attempts, expires_at, created_at)
    VALUES (?, ?, ?, ?, 0, ?, ?)`).run(phone, String(email).toLowerCase(), code, purpose, expires, now());
  return code;
}
export function verifyOtp({ phone, email = '', code, purpose = 'register' }) {
  const row = db.query(`SELECT * FROM otps WHERE phone = ? AND purpose = ? ORDER BY id DESC LIMIT 1`)
    .get(phone, purpose);
  if (!row) return { ok: false, error: 'Kode OTP tidak ditemukan. Kirim ulang.' };
  if (row.expires_at < now()) return { ok: false, error: 'Kode OTP sudah kedaluwarsa.' };
  if (row.attempts >= 5) return { ok: false, error: 'Terlalu banyak percobaan. Kirim ulang OTP.' };
  if (email && row.email && row.email !== String(email).toLowerCase()) {
    return { ok: false, error: 'OTP tidak cocok dengan email.' };
  }
  if (String(code).trim() !== row.code) {
    db.query('UPDATE otps SET attempts = attempts + 1 WHERE id = ?').run(row.id);
    return { ok: false, error: 'Kode OTP salah.' };
  }
  db.query('DELETE FROM otps WHERE id = ?').run(row.id);
  return { ok: true };
}

/* ---------------------------------------------------------------------------
 * CSRF (double-submit cookie)
 * ------------------------------------------------------------------------- */
export function boundCsrfForSession(sessionToken) {
  return createHmac('sha256', CONFIG.sessionSecret || '').update(`csrf:${tokenHash(sessionToken)}`).digest('hex').slice(0, 40);
}
export function csrfToken(req) {
  const sessionToken = req.cookie?.['smm_session'];
  if (sessionToken) return boundCsrfForSession(sessionToken);
  let c = req.cookie?.['smm_csrf'];
  if (!c || c.length < 20) c = crypto.randomUUID().replace(/-/g, '');
  return c;
}
export function csrfOk(req) {
  const cookie = req.cookie?.['smm_csrf'];
  const body = req.body?.csrf ?? req.headers?.get?.('x-csrf-token');
  if (!cookie || !body || cookie !== body || String(body).length < 20) return false;
  const sessionToken = req.cookie?.['smm_session'];
  if (sessionToken) return cookie === boundCsrfForSession(sessionToken);
  return true;
}

/* ---------------------------------------------------------------------------
 * HMAC webhook TristanPay
 * ------------------------------------------------------------------------- */
// Header wajib: signature + timestamp. Tolak selisih > 5 menit (anti-replay).
const WEBHOOK_MAX_SKEW_SEC = 300;
export function verifyTpSignature(rawBody, header, timestamp = '') {
  if (!CONFIG.tp.webhookSecret || !header) return false;
  const ts = String(timestamp || '').trim();
  const tsNum = Number(ts);
  if (!/^\d+$/.test(ts) || !Number.isFinite(tsNum)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - tsNum) > WEBHOOK_MAX_SKEW_SEC) return false;
  const expected = createHmac('sha256', CONFIG.tp.webhookSecret).update(ts).update(rawBody).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(header).trim());
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---- Tanda tangan internal v1 (shared-contracts/webhook-signature.md) ----
export function parseTristanSignature(header) {
  if (!header) return null;
  let t = '';
  let v1 = '';
  for (const part of String(header).split(',')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === 't') t = value;
    else if (key === 'v1') v1 = value;
  }
  if (!/^\d+$/.test(t) || !/^[a-f0-9]{64}$/i.test(v1)) return null;
  return { t: Number(t), v1: v1.toLowerCase() };
}

export function verifyTristanSignature(
  rawBody,
  header,
  secret = CONFIG.tp.webhookSecret,
  nowSec = Math.floor(Date.now() / 1000),
) {
  if (!secret) return false;
  const parsed = parseTristanSignature(header);
  if (!parsed) return false;
  if (parsed.t > nowSec + 60 || Math.abs(nowSec - parsed.t) > 300) return false;
  const expected = createHmac('sha256', secret).update(String(parsed.t)).update('.').update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(parsed.v1, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyTpRequest(rawBody, headers) {
  // Delegasi ke klien standar TristanPay (kontrak shared-contracts/core-api.json):
  // header v1 diutamakan, lalu legacy X-TristanPay-Signature + timestamp.
  const result = verifyTristanPayWebhook(headers, rawBody, CONFIG.tp.webhookSecret);
  return { ok: result.ok, mode: result.mode, ...(result.error ? { error: result.error } : {}) };
}

// Pemeriksaan konfigurasi keamanan (Fase 0.3) ada di modul murni terpisah agar
// dapat diuji tanpa membuka database. Lihat `./config-security.js`.
export { assertSecureConfig, evaluateConfigSecurity } from './config-security.js';

export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
export const badRequest = (msg) => json({ ok: false, error: msg }, 400);
export const unauthorized = (msg = 'Tidak diizinkan') => json({ ok: false, error: msg }, 401);

/* ---------------------------------------------------------------------------
 * Cloudflare Turnstile — fail-open bila belum dikonfigurasi.
 * Konfigurasi bisa dari .env atau diubah dari Admin Panel (settings).
 * ------------------------------------------------------------------------- */
export function turnstileConfig() {
  const siteKey = getSetting('turnstile_site_key', CONFIG.turnstile.siteKey) || '';
  const secretKey = getSetting('turnstile_secret_key', CONFIG.turnstile.secretKey) || '';
  const flag = getSetting('turnstile_enabled', CONFIG.turnstile.required ? '1' : '0');
  const pages = (getSetting('turnstile_pages', CONFIG.turnstile.pages.join(',')) || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  return { siteKey, secretKey, required: Boolean(siteKey && secretKey && flag !== '0'), pages };
}
export function turnstileEnabled() {
  return turnstileConfig().required;
}
export async function verifyTurnstile(token, ip) {
  const cfg = turnstileConfig();
  if (!cfg.required) return { ok: true, skipped: true };
  if (!token) return { ok: false, error: 'Verifikasi keamanan belum selesai. Muat ulang halaman.' };
  try {
    const form = new FormData();
    form.append('secret', cfg.secretKey);
    form.append('response', String(token));
    if (ip) form.append('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: form, signal: AbortSignal.timeout(10000),
    });
    const j = await res.json().catch(() => null);
    if (j?.success) return { ok: true };
    return { ok: false, error: 'Verifikasi keamanan gagal. Coba lagi.' };
  } catch (e) {
    console.error('Turnstile verify error:', e.message);
    return { ok: false, error: 'Gagal menghubungi layanan verifikasi.' };
  }
}

/* ---------------------------------------------------------------------------
 * API key — token bearer per akun. Disimpan sebagai HMAC (bukan plaintext).
 * ------------------------------------------------------------------------- */
export function maskKey(key) {
  return key.length <= 12 ? key : `${key.slice(0, 8)}…${key.slice(-4)}`;
}
export function apiKeyHash(key) {
  return createHmac('sha256', CONFIG.sessionSecret).update(String(key)).digest('hex');
}
export function generateApiKey() {
  return 'smm_' + randomBytes(16).toString('hex');
}
export function createApiKey(userId, label = '') {
  const key = generateApiKey();
  db.query(`INSERT INTO api_keys (user_id, label, key_hash, key_prefix, created_at)
    VALUES (?, ?, ?, ?, ?)`).run(userId, String(label).slice(0, 60), apiKeyHash(key), key.slice(0, 12), now());
  return key;
}
export function apiKeysFor(userId) {
  return db.query('SELECT * FROM api_keys WHERE user_id = ? ORDER BY id DESC').all(userId);
}
export function revokeApiKey(id, userId) {
  db.query(`UPDATE api_keys SET status = 'revoked' WHERE id = ? AND user_id = ?`).run(id, userId);
}
export function userByApiKey(key) {
  const hash = apiKeyHash(key);
  const row = db.query(`
    SELECT u.*, k.id AS api_key_id, k.status AS api_key_status FROM api_keys k
    JOIN users u ON u.id = k.user_id WHERE k.key_hash = ?`).get(hash);
  if (!row || row.api_key_status !== 'active' || row.status !== 'active') return null;
  db.query('UPDATE api_keys SET last_used_at = ?, requests = requests + 1 WHERE id = ?')
    .run(now(), row.api_key_id);
  return row;
}

/* ---------------------------------------------------------------------------
 * QR code data URL (untuk QRIS deposit)
 * ------------------------------------------------------------------------- */
export async function qrDataUrl(text, size = 420) {
  if (!text) return null;
  try {
    const QRCode = (await import('qrcode')).default;
    return await QRCode.toDataURL(text, {
      margin: 1, width: size,
      color: { dark: '#06121f', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    });
  } catch (e) {
    console.error('QR gen error:', e.message);
    return null;
  }
}

/* ---------------------------------------------------------------------------
 * Deposit fee (dibebankan ke pelanggan)
 * ------------------------------------------------------------------------- */
export function depositFee(amount) {
  // Biaya tetap kecil, tanpa persentase — pembulatan ke atas kelipatan 100.
  const raw = 0;
  return Math.round(Math.max(raw, 0) / 100) * 100;
}
