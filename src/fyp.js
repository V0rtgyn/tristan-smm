import { CONFIG } from './lib.js';

/* ---------------------------------------------------------------------------
 * Klien FYP SMM Panel API v2.
 *
 * Kontrak: POST https://fyp.id/api/v2, body form-urlencoded dengan `key` dan
 * `action`. Respons JSON. Action yang dipakai:
 *   - services  → daftar layanan (harga sebagai string, satuan IDR per 1000)
 *   - add       → buat pesanan
 *   - status    → status pesanan (satu / banyak lewat `orders`)
 *   - refill    → ajukan refill
 *   - cancel    → batalkan pesanan
 *   - balance   → saldo akun FYP
 * ------------------------------------------------------------------------- */

async function call(action, params = {}, { timeoutMs = 30000 } = {}) {
  if (!CONFIG.fyp.apiKey) throw new Error('FYP API key belum dikonfigurasi');
  const body = new URLSearchParams({ key: CONFIG.fyp.apiKey, action, ...params });
  const res = await fetch(CONFIG.fyp.baseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: body.toString(),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const raw = await res.text();
  let data;
  try { data = JSON.parse(raw); } catch {
    throw new Error(`FYP membalas bukan JSON (HTTP ${res.status}): ${raw.slice(0, 160)}`);
  }
  if (data && typeof data === 'object' && !Array.isArray(data) && data.error) {
    throw new Error(String(data.error));
  }
  return data;
}

export async function fetchServices() {
  const data = await call('services', {}, { timeoutMs: 60000 });
  if (!Array.isArray(data)) throw new Error('Format services FYP tidak valid');
  return data;
}

export function isEnabled() {
  return CONFIG.fyp.enabled;
}

export async function addOrder({ service, link, quantity, runs, interval }) {
  const params = { service: String(service), link, quantity: String(quantity) };
  if (runs) params.runs = String(runs);
  if (interval) params.interval = String(interval);
  const data = await call('add', params);
  const orderId = data?.order ?? data?.order_id ?? data;
  if (!orderId || typeof orderId === 'object') {
    throw new Error(data?.error ? String(data.error) : 'FYP tidak mengembalikan ID pesanan');
  }
  return String(orderId);
}

/** Status satu pesanan. Mengembalikan objek mentah FYP. */
export async function orderStatus(orderId) {
  return call('status', { order: String(orderId) }, { timeoutMs: 20000 });
}

/** Status banyak pesanan sekaligus (maks 100). Mengembalikan map id → status. */
export async function multiStatus(orderIds) {
  const ids = orderIds.map(String).slice(0, 100);
  if (!ids.length) return {};
  return call('status', { orders: ids.join(',') }, { timeoutMs: 25000 });
}

export async function createRefill(orderId) {
  return call('refill', { order: String(orderId) });
}

export async function cancelOrder(orderIds) {
  const ids = (Array.isArray(orderIds) ? orderIds : [orderIds]).map(String).join(',');
  return call('cancel', { orders: ids });
}

export async function balance() {
  return call('balance', {}, { timeoutMs: 15000 });
}

/* ---------------------------------------------------------------------------
 * Normalisasi status FYP → status internal.
 * ------------------------------------------------------------------------- */
export function normalizeStatus(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (!s) return { status: 'processing', remains: 0, start_count: 0 };
  if (s.includes('complete')) return { status: 'completed' };
  if (s.includes('partial')) return { status: 'partial' };
  if (s.includes('progress') || s.includes('processing') || s.includes('active')) return { status: 'processing' };
  if (s.includes('pending')) return { status: 'processing' };
  if (s.includes('cancel')) return { status: 'canceled' };
  if (s.includes('refund')) return { status: 'refunded' };
  if (s.includes('fail') || s.includes('error')) return { status: 'failed' };
  return { status: 'processing' };
}

export const PLATFORM_MAP = [
  { key: 'instagram', label: 'Instagram', match: /instagram|^ig\b/i },
  { key: 'tiktok', label: 'TikTok', match: /tiktok|^tt\b/i },
  { key: 'youtube', label: 'YouTube', match: /youtube|^yt\b/i },
  { key: 'facebook', label: 'Facebook', match: /facebook|^fb\b/i },
  { key: 'twitter', label: 'X / Twitter', match: /twitter|^x\b|\bx \//i },
  { key: 'telegram', label: 'Telegram', match: /telegram|^tg\b/i },
  { key: 'shopee', label: 'Shopee', match: /shopee/i },
  { key: 'threads', label: 'Threads', match: /threads/i },
  { key: 'whatsapp', label: 'WhatsApp', match: /whatsapp/i },
];

export function detectPlatform(category, name = '') {
  const hay = `${category} ${name}`;
  for (const p of PLATFORM_MAP) if (p.match.test(hay)) return p.key;
  return 'other';
}

export function platformLabel(key) {
  return PLATFORM_MAP.find((p) => p.key === key)?.label || 'Lainnya';
}
