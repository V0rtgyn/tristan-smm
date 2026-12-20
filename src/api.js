/* ---------------------------------------------------------------------------
 * Tristan SMM — Public API v1 (REST, JSON) + API v2 (format panel SMM klasik).
 *
 * Autentikasi: header `X-Api-Key: smm_...` ATAU `Authorization: Bearer smm_...`.
 * Rate limit: per API key (default 60 permintaan / menit).
 * ------------------------------------------------------------------------- */
import { db, now } from './db.js';
import { CONFIG, json, userByApiKey, turnstileConfig } from './lib.js';
import * as services from './services.js';
import * as fyp from './fyp.js';
import * as tp from './tristanpay.js';

const RATE = CONFIG.api.rateLimitPerMin;
const WINDOW = 60_000;
const buckets = new Map(); // api_key_id → { count, reset }

function rateLimit(keyId) {
  const b = buckets.get(keyId);
  const t = now();
  if (!b || b.reset < t) {
    buckets.set(keyId, { count: 1, reset: t + WINDOW });
    return { ok: true, remaining: RATE - 1 };
  }
  if (b.count >= RATE) return { ok: false, remaining: 0, retry: Math.ceil((b.reset - t) / 1000) };
  b.count++;
  return { ok: true, remaining: RATE - b.count };
}

function apiError(status, error, extra = {}) {
  return json({ ok: false, error, ...extra }, status);
}

// Allowlist CORS eksplisit untuk API key (bukan cookie): origin asing tidak
// menerima header ACAO. Dapat diperluas lewat env API_CORS_ORIGINS (dipisah koma).
const CORS_ORIGINS = new Set(
  String(process.env.API_CORS_ORIGINS || 'https://smm.tristan.center,https://www.smm.tristan.center')
    .split(',').map((s) => s.trim()).filter(Boolean),
);

function applyCors(req, res) {
  const h = new Headers(res.headers);
  const origin = req.headers.get('origin') || '';
  if (origin && CORS_ORIGINS.has(origin)) {
    h.set('Access-Control-Allow-Origin', origin);
    h.set('Vary', 'Origin');
    h.set('Access-Control-Allow-Headers', 'Content-Type, X-Api-Key, Authorization, X-Request-Id');
    h.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  h.set('Cache-Control', 'no-store');
  return new Response(res.body, { status: res.status, headers: h });
}

function cors(req, res) {
  return applyCors(req, res);
}

async function readJson(req) {
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    try { return await req.json(); } catch { return null; }
  }
  if (ct.includes('form')) {
    const fd = await req.formData().catch(() => null);
    return fd ? Object.fromEntries(fd.entries()) : null;
  }
  const raw = await req.text().catch(() => '');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return null; }
}

function extractKey(req, body) {
  const h = req.headers.get('x-api-key') || '';
  if (h) return h.trim();
  const auth = req.headers.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  if (body?.key) return String(body.key).trim();
  return '';
}

function logApi(keyId, userId, action, ip, ok, detail) {
  try {
    db.query(`INSERT INTO api_logs (api_key_id, user_id, action, ip, ok, detail, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(keyId || null, userId || null, action, ip || '', ok ? 1 : 0, String(detail || '').slice(0, 200), now());
  } catch {}
}

/** Bentuk respons layanan untuk API. */
const publicService = (s) => ({
  id: s.id,
  service: s.id,
  name: s.name,
  type: s.type,
  category: s.category,
  platform: s.platform,
  rate: s.rate,
  rate_per_1000: services.sellRate(s),
  min: s.min,
  max: s.max,
  refill: Boolean(s.refill),
  cancel: Boolean(s.cancel),
  dripfeed: Boolean(s.dripfeed),
});

const publicOrder = (o) => ({
  id: o.id,
  order: o.code,
  code: o.code,
  service_id: o.service_id,
  service: o.service_name,
  link: o.link,
  quantity: o.quantity,
  charge: o.price,
  price: o.price,
  status: o.status,
  start_count: o.start_count,
  remains: o.remains,
  currency: 'IDR',
  created_at: new Date(o.created_at).toISOString(),
  updated_at: new Date(o.updated_at).toISOString(),
  refunded: Boolean(o.refunded),
});

const publicDeposit = (d) => ({
  order: d.code,
  code: d.code,
  amount: d.amount,
  total: d.total,
  status: d.status,
  qris_content: d.qris_content || null,
  checkout_url: d.checkout_url || null,
  expires_at: d.expires_at ? new Date(d.expires_at).toISOString() : null,
  created_at: new Date(d.created_at).toISOString(),
});

export async function handleApi(req, url, path) {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    const origin = req.headers.get('origin') || '';
    const headers = { 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '86400' };
    if (origin && CORS_ORIGINS.has(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers.Vary = 'Origin';
      headers['Access-Control-Allow-Headers'] = 'Content-Type, X-Api-Key, Authorization';
    }
    return new Response(null, { status: 204, headers });
  }

  // ---------- OpenAPI index ----------
  if (path === '/api/v1' && req.method === 'GET') {
    return cors(req, json({
      name: CONFIG.brand, version: 'v1', base: `${CONFIG.baseUrl}/api/v1`,
      docs: `${CONFIG.baseUrl}/docs/api`,
      auth: 'X-Api-Key: smm_... atau Authorization: Bearer smm_...',
      endpoints: [
        'GET    /api/v1/profile', 'GET    /api/v1/balance',
        'GET    /api/v1/services', 'GET    /api/v1/services/:id',
        'POST   /api/v1/order', 'GET    /api/v1/orders', 'GET    /api/v1/orders/:code',
        'POST   /api/v1/orders/:code/refill', 'POST   /api/v1/orders/:code/cancel',
        'POST   /api/v1/deposit', 'GET    /api/v1/deposits', 'GET    /api/v1/deposits/:code',
      ],
    }));
  }

  // ---------- API v2 (kompatibel format panel SMM klasik) ----------
  if (path === '/api/v2') {
    if (req.method !== 'POST') return apiError(405, 'Gunakan POST');
    const body = await readJson(req);
    if (body == null) return apiError(400, 'Body tidak valid');
    return cors(req, await handleV2(req, body));
  }

  // ---------- API v1 (REST) ----------
  if (!path.startsWith('/api/v1/')) return null;

  const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readJson(req) : {};
  if (body === null) return apiError(400, 'Body JSON/form tidak valid');
  const key = extractKey(req, body);
  if (!CONFIG.api.enabled) return apiError(503, 'API dinonaktifkan');
  if (!key) return apiError(401, 'API key diperlukan (header X-Api-Key)');

  const user = userByApiKey(key);
  if (!user) return apiError(401, 'API key tidak valid atau sudah dicabut');
  const rl = rateLimit(user.api_key_id);
  if (!rl.ok) {
    logApi(user.api_key_id, user.id, path, req.headers.get('cf-connecting-ip') || '', false, 'rate limit');
    return apiError(429, `Batas permintaan tercapai. Coba lagi dalam ${rl.retry} detik.`, { retry_after: rl.retry });
  }

  const route = path.slice('/api/v1'.length) || '/';
  let result;
  try {
    result = await handleV1(req, route, url, body, user);
  } catch (e) {
    logApi(user.api_key_id, user.id, route, req.headers.get('cf-connecting-ip') || '', false, e.message);
    result = apiError(400, e.message || 'Permintaan gagal');
  }
  logApi(user.api_key_id, user.id, route, req.headers.get('cf-connecting-ip') || '', result.status < 400, '');
  if (result.headers.get('content-type')?.includes('json')) {
    const h = new Headers(result.headers);
    h.set('X-RateLimit-Limit', String(RATE));
    h.set('X-RateLimit-Remaining', String(rl.remaining));
    result = new Response(result.body, { status: result.status, headers: h });
  }
  return cors(req, result);
}

/* ---------------------------------------------------------------------------
 * Handler REST v1
 * ------------------------------------------------------------------------- */
async function handleV1(req, route, url, body, user) {
  const method = req.method;

  // Profil & saldo
  if (route === '/profile' && method === 'GET') {
    return json({ ok: true, user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, balance: user.balance, currency: 'IDR', ref_code: user.ref_code, created_at: new Date(user.created_at).toISOString() } });
  }
  if (route === '/balance' && method === 'GET') {
    return json({ ok: true, balance: user.balance, currency: 'IDR' });
  }

  // Layanan
  if (route === '/services' && method === 'GET') {
    const platform = url.searchParams.get('platform') || '';
    const q = url.searchParams.get('q') || '';
    const list = services.listServices({ platform, q });
    return json({ ok: true, count: list.length, services: list.map(publicService) });
  }
  const svc = route.match(/^\/services\/(\d+)$/);
  if (svc && method === 'GET') {
    const s = services.serviceById(Number(svc[1]));
    if (!s || !s.active) return apiError(404, 'Layanan tidak ditemukan');
    return json({ ok: true, service: publicService(s) });
  }

  // Buat pesanan
  if (route === '/order' && method === 'POST') {
    const order = await services.createOrder({
      user, serviceId: Number(body.service || body.service_id),
      link: body.link, quantity: body.quantity,
    });
    return json({ ok: true, order: publicOrder(order) }, 201);
  }

  // Daftar pesanan
  if (route === '/orders' && method === 'GET') {
    const limit = Math.min(Number(url.searchParams.get('limit') || 50), 200);
    const status = url.searchParams.get('status') || '';
    let orders = services.userOrders(user.id, limit);
    if (status) orders = orders.filter((o) => o.status === status);
    return json({ ok: true, count: orders.length, orders: orders.map(publicOrder) });
  }
  const one = route.match(/^\/orders\/([^/]+)$/);
  if (one && method === 'GET') {
    const o = services.orderByCode(decodeURIComponent(one[1]), user.id);
    if (!o) return apiError(404, 'Pesanan tidak ditemukan');
    return json({ ok: true, order: publicOrder(o) });
  }
  const ref = route.match(/^\/orders\/([^/]+)\/refill$/);
  if (ref && method === 'POST') {
    const o = services.orderByCode(decodeURIComponent(ref[1]), user.id);
    if (!o) return apiError(404, 'Pesanan tidak ditemukan');
    await services.requestRefill(o, user);
    return json({ ok: true, message: 'Refill diajukan', order: publicOrder(services.orderByCode(o.code, user.id)) });
  }
  const can = route.match(/^\/orders\/([^/]+)\/cancel$/);
  if (can && method === 'POST') {
    const o = services.orderByCode(decodeURIComponent(can[1]), user.id);
    if (!o) return apiError(404, 'Pesanan tidak ditemukan');
    if (!o.fyp_order_id) return apiError(400, 'Pesanan belum terkirim ke penyedia');
    if (['completed', 'canceled', 'refunded', 'failed'].includes(o.status)) {
      return apiError(400, `Pesanan berstatus ${o.status} tidak dapat dibatalkan`);
    }
    await fyp.cancelOrder(o.fyp_order_id);
    const fresh = db.query('SELECT * FROM orders WHERE id = ?').get(o.id);
    if (!fresh.refunded) {
      const { adjustBalance } = await import('./lib.js');
      adjustBalance(o.user_id, fresh.price, { kind: 'refund', ref: fresh.code, note: 'Refund pembatalan via API' });
      db.query(`UPDATE orders SET status = 'canceled', refunded = 1, updated_at = ? WHERE id = ?`).run(now(), o.id);
    }
    return json({ ok: true, message: 'Pesanan dibatalkan dan saldo dikembalikan', order: publicOrder(db.query('SELECT * FROM orders WHERE id = ?').get(o.id)) });
  }

  // Deposit
  if (route === '/deposit' && method === 'POST') {
    const dep = await services.createDeposit({ user, amount: body.amount });
    return json({ ok: true, deposit: publicDeposit(dep), message: 'Scan QRIS atau buka checkout_url untuk membayar' }, 201);
  }
  if (route === '/deposits' && method === 'GET') {
    const list = services.userDeposits(user.id, 100);
    return json({ ok: true, count: list.length, deposits: list.map(publicDeposit) });
  }
  const dOne = route.match(/^\/deposits\/([^/]+)$/);
  if (dOne && method === 'GET') {
    const d = services.depositByCode(decodeURIComponent(dOne[1]), user.id);
    if (!d) return apiError(404, 'Deposit tidak ditemukan');
    return json({ ok: true, deposit: publicDeposit(d) });
  }

  // Sinkronisasi manual (hanya admin)
  if (route === '/admin/sync' && method === 'POST') {
    if (user.role !== 'admin') return apiError(403, 'Khusus admin');
    const r = await services.syncServices();
    return json({ ok: true, ...r });
  }
  if (route === '/admin/stats' && method === 'GET') {
    if (user.role !== 'admin') return apiError(403, 'Khusus admin');
    return json({ ok: true, stats: services.publicStats() });
  }

  return apiError(404, `Endpoint ${method} ${route} tidak ditemukan`);
}

/* ---------------------------------------------------------------------------
 * Handler API v2 — format klasik panel SMM (POST form `key` + `action`).
 * Kompatibel dengan mayoritas skrip reseller.
 * ------------------------------------------------------------------------- */
async function handleV2(req, body) {
  if (!CONFIG.api.enabled) return apiError(503, 'API dinonaktifkan');
  const key = extractKey(req, body);
  const action = String(body.action || '').trim();
  if (!key) return apiError(401, 'API key diperlukan (field `key` atau header X-Api-Key)');
  const user = userByApiKey(key);
  if (!user) return apiError(401, 'API key tidak valid atau sudah dicabut');

  const rl = rateLimit(user.api_key_id);
  if (!rl.ok) return apiError(429, `Batas permintaan tercapai. Coba lagi dalam ${rl.retry} detik.`);

  const ip = req.headers.get('cf-connecting-ip') || '';
  let out;
  try {
    switch (action) {
      case 'balance':
        out = { balance: Number(user.balance), currency: 'IDR' };
        break;
      case 'services':
        out = services.listServices({}).map((s) => ({
          service: s.id, name: s.name, type: s.type, category: s.category, platform: s.platform,
          rate: services.sellRate(s), min: s.min, max: s.max, refill: s.refill ? 1 : 0, cancel: s.cancel ? 1 : 0,
        }));
        break;
      case 'add': {
        const o = await services.createOrder({
          user, serviceId: Number(body.service), link: body.link, quantity: body.quantity,
        });
        out = { order: o.code, charge: o.price, start_count: o.start_count, remains: o.remains, currency: 'IDR' };
        break;
      }
      case 'status': {
        if (body.orders) {
          const codes = String(body.orders).split(',').map((s) => s.trim()).filter(Boolean).slice(0, 100);
          const rows = codes.map((c) => services.orderByCode(c, user.id)).filter(Boolean);
          out = {};
          for (const o of rows) out[o.code] = { charge: o.price, start_count: o.start_count, status: o.status, remains: o.remains, currency: 'IDR' };
        } else {
          const o = services.orderByCode(String(body.order || ''), user.id);
          if (!o) throw new Error('Pesanan tidak ditemukan');
          out = { charge: o.price, start_count: o.start_count, status: o.status, remains: o.remains, currency: 'IDR' };
        }
        break;
      }
      case 'refill': {
        const o = services.orderByCode(String(body.order || ''), user.id);
        if (!o) throw new Error('Pesanan tidak ditemukan');
        await services.requestRefill(o, user);
        out = { refill: o.code, status: 'processing' };
        break;
      }
      case 'cancel': {
        const codes = String(body.orders || body.order || '').split(',').map((s) => s.trim()).filter(Boolean);
        out = [];
        for (const code of codes) {
          const o = services.orderByCode(code, user.id);
          if (!o || !o.fyp_order_id || ['completed', 'canceled', 'refunded', 'failed'].includes(o.status)) {
            out.push({ order: code, cancel: 0, error: 'Tidak dapat dibatalkan' });
            continue;
          }
          await fyp.cancelOrder(o.fyp_order_id);
          const fresh = db.query('SELECT * FROM orders WHERE id = ?').get(o.id);
          if (!fresh.refunded) {
            const { adjustBalance } = await import('./lib.js');
            adjustBalance(o.user_id, fresh.price, { kind: 'refund', ref: fresh.code, note: 'Refund pembatalan via API' });
            db.query(`UPDATE orders SET status = 'canceled', refunded = 1, updated_at = ? WHERE id = ?`).run(now(), o.id);
          }
          out.push({ order: code, cancel: 1 });
        }
        break;
      }
      default:
        return apiError(400, `Action tidak dikenal: ${action}`);
    }
  } catch (e) {
    logApi(user.api_key_id, user.id, action, ip, false, e.message);
    return apiError(400, e.message || 'Permintaan gagal');
  }
  logApi(user.api_key_id, user.id, action, ip, true, '');
  return json(out);
}

/* ---------------------------------------------------------------------------
 * Metadata untuk halaman dokumentasi
 * ------------------------------------------------------------------------- */
export function apiDocsModel() {
  const ts = turnstileConfig();
  return {
    baseUrl: CONFIG.baseUrl,
    rateLimit: RATE,
    turnstileEnabled: ts.required,
    endpoints: [
      { method: 'GET', path: '/api/v1/profile', desc: 'Profil akun & saldo', auth: true },
      { method: 'GET', path: '/api/v1/balance', desc: 'Saldo tersedia', auth: true },
      { method: 'GET', path: '/api/v1/services', desc: 'Daftar layanan aktif', auth: true },
      { method: 'GET', path: '/api/v1/services/:id', desc: 'Detail satu layanan', auth: true },
      { method: 'POST', path: '/api/v1/order', desc: 'Buat pesanan baru', auth: true, body: ['service', 'link', 'quantity'] },
      { method: 'GET', path: '/api/v1/orders', desc: 'Riwayat pesanan', auth: true },
      { method: 'GET', path: '/api/v1/orders/:code', desc: 'Detail & status pesanan', auth: true },
      { method: 'POST', path: '/api/v1/orders/:code/refill', desc: 'Ajukan refill', auth: true },
      { method: 'POST', path: '/api/v1/orders/:code/cancel', desc: 'Batalkan pesanan (refund saldo)', auth: true },
      { method: 'POST', path: '/api/v1/deposit', desc: 'Buat deposit QRIS', auth: true, body: ['amount'] },
      { method: 'GET', path: '/api/v1/deposits', desc: 'Riwayat deposit', auth: true },
      { method: 'GET', path: '/api/v1/deposits/:code', desc: 'Status deposit', auth: true },
      { method: 'POST', path: '/api/v1/admin/sync', desc: 'Sinkron katalog (admin)', auth: true },
      { method: 'GET', path: '/api/v1/admin/stats', desc: 'Statistik panel (admin)', auth: true },
    ],
    v2: [
      { action: 'balance', desc: 'Saldo akun', params: [] },
      { action: 'services', desc: 'Daftar layanan', params: [] },
      { action: 'add', desc: 'Buat pesanan', params: ['service', 'link', 'quantity'] },
      { action: 'status', desc: 'Status pesanan', params: ['order', 'orders (opsional, maks 100)'] },
      { action: 'refill', desc: 'Ajukan refill', params: ['order'] },
      { action: 'cancel', desc: 'Batalkan pesanan', params: ['order / orders'] },
    ],
  };
}
