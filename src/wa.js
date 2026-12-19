import { createHmac, randomUUID } from 'node:crypto';
import { CONFIG, rupiah, dt, normalizePhone } from './lib.js';

/* ---------------------------------------------------------------------------
 * Klien Tristan WhatsApp Gateway.
 *
 *   POST {WAGATEWAY_BASE_URL}/send
 *   Header: Authorization: <token-perangkat>
 *   Body JSON: { target, message }
 *   Balasan: { status: true, data: [...] } atau { status: false, reason }
 *
 * Semua pengiriman bersifat best-effort: kegagalan WhatsApp tidak boleh
 * menggagalkan alur bisnis (order/deposit/registrasi).
 * ------------------------------------------------------------------------- */

export function isConfigured() {
  return CONFIG.wa.enabled && Boolean(CONFIG.wa.baseUrl);
}

const WA_IDEMPOTENCY_RE = /^[A-Za-z0-9._:-]{8,128}$/;

function signedHeaders(body, idempotencyKey) {
  const headers = { Authorization: CONFIG.wa.token, 'Content-Type': 'application/json' };
  if (CONFIG.wa.hmacSecret) {
    const ts = String(Math.floor(Date.now() / 1000));
    const v1 = createHmac('sha256', CONFIG.wa.hmacSecret).update(`${ts}.${body}`).digest('hex');
    headers['X-Tristan-Signature'] = `t=${ts},v1=${v1}`;
    headers['X-Tristan-Key-Id'] = CONFIG.wa.keyId || 'smm';
    headers['X-Tristan-Delivery'] = randomUUID();
  }
  if (idempotencyKey && WA_IDEMPOTENCY_RE.test(String(idempotencyKey))) {
    headers['Idempotency-Key'] = String(idempotencyKey);
  }
  return headers;
}

export async function sendMessage(target, message, { timeoutMs = 15000, idempotencyKey } = {}) {
  const to = normalizePhone(target);
  if (!to) return { ok: false, error: 'Nomor tujuan tidak valid' };
  if (!isConfigured()) return { ok: false, error: 'Gateway WhatsApp belum dikonfigurasi' };
  if (!String(message || '').trim()) return { ok: false, error: 'Pesan kosong' };
  try {
    const body = JSON.stringify({ target: to, message });
    const res = await fetch(`${CONFIG.wa.baseUrl}/send`, {
      method: 'POST',
      headers: signedHeaders(body, idempotencyKey),
      body,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const raw = await res.text().catch(() => '');
    let data = null;
    try { data = JSON.parse(raw); } catch { data = null; }
    if (data?.status === true) {
      const id = data.data?.[0]?.id || data.id || '';
      return { ok: true, id, target: to };
    }
    const reason = data?.reason || data?.error || raw.slice(0, 200) || `HTTP ${res.status}`;
    return { ok: false, error: String(reason), status: res.status };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* ---------------------------------------------------------------------------
 * Template pesan
 * ------------------------------------------------------------------------- */
export function otpMessage(code) {
  return [
    `*${CONFIG.brand}*`,
    '',
    `Kode verifikasi Anda: *${code}*`,
    'Berlaku 5 menit. Jangan bagikan kode ini ke siapa pun.',
    '',
    `Bukan Anda? Abaikan pesan ini.`,
  ].join('\n');
}

export function welcomeMessage(user) {
  return [
    `*${CONFIG.brand}*`,
    '',
    `Halo ${user.name}, akun Anda sudah aktif! 🎉`,
    '',
    'Mulai naikkan engagement sosial media Anda:',
    '1. Deposit saldo',
    '2. Pilih layanan Instagram / TikTok / YouTube / dll',
    '3. Masukkan link & jumlah',
    '4. Pantau progres secara real-time',
    '',
    `Login: ${CONFIG.baseUrl}/login`,
    'Ada pertanyaan? Balas pesan ini.',
  ].join('\n');
}

export function depositPaidMessage(dep, newBalance) {
  return [
    `*${CONFIG.brand}*`,
    '',
    '✅ *Deposit Berhasil*',
    `Kode: ${dep.code}`,
    `Nominal: ${rupiah(dep.amount)}`,
    `Total dibayar: ${rupiah(dep.total)}`,
    `Saldo sekarang: ${rupiah(newBalance)}`,
    `Waktu: ${dt(dep.paid_at || Date.now())}`,
    '',
    'Saldo siap dipakai untuk order. Terima kasih!',
  ].join('\n');
}

export function orderCreatedMessage(order) {
  return [
    `*${CONFIG.brand}*`,
    '',
    '🧾 *Pesanan Dibuat*',
    `Kode: ${order.code}`,
    `Layanan: ${order.service_name}`,
    `Jumlah: ${Number(order.quantity).toLocaleString('id-ID')}`,
    `Link: ${order.link}`,
    `Harga: ${rupiah(order.price)}`,
    '',
    'Pesanan sedang diproses otomatis. Cek dashboard untuk progres.',
  ].join('\n');
}

export function orderStatusMessage(order, statusLabel) {
  const lines = [
    `*${CONFIG.brand}*`,
    '',
    `📦 *Update Pesanan*`,
    `Kode: ${order.code}`,
    `Layanan: ${order.service_name}`,
    `Status: *${statusLabel}*`,
  ];
  if (order.start_count) lines.push(`Awal: ${Number(order.start_count).toLocaleString('id-ID')}`);
  if (order.remains) lines.push(`Sisa: ${Number(order.remains).toLocaleString('id-ID')}`);
  if (order.status === 'refunded' && order.refunded) lines.push(`Saldo dikembalikan: ${rupiah(order.price)}`);
  lines.push('', `Detail: ${CONFIG.baseUrl}/dashboard/order/${order.code}`);
  return lines.join('\n');
}

export function orderFailedMessage(order) {
  return [
    `*${CONFIG.brand}*`,
    '',
    `❌ *Pesanan Gagal*`,
    `Kode: ${order.code}`,
    `Layanan: ${order.service_name}`,
    order.error_message ? `Alasan: ${order.error_message}` : '',
    order.refunded ? `Saldo ${rupiah(order.price)} telah dikembalikan.` : '',
    '',
    `Buka dashboard: ${CONFIG.baseUrl}/dashboard/order/${order.code}`,
  ].filter(Boolean).join('\n');
}

/* ---------------------------------------------------------------------------
 * Pengirim best-effort
 * ------------------------------------------------------------------------- */
export async function notify(phone, message, { idempotencyKey } = {}) {
  if (!CONFIG.wa.notifyEnabled) return { sent: false, skipped: 'disabled' };
  const target = normalizePhone(phone);
  if (!target || !/^62\d{8,14}$/.test(target)) return { sent: false, skipped: 'no-phone' };
  const r = await sendMessage(target, message, { idempotencyKey });
  if (!r.ok) console.error('WA gagal:', target, r.error);
  return { sent: r.ok, error: r.ok ? undefined : r.error };
}
