import { CONFIG } from './lib.js';

/* ---------------------------------------------------------------------------
 * Klien TristanPay Merchant API (pembayaran QRIS).
 *
 *   POST /api/v1/payments        → buat transaksi
 *   GET  /api/v1/payments/:id    → cek status
 *
 * Respons selalu { success, data } dan `data` berisi id, checkout_url,
 * qris_content, expires_at, status, dsb.
 * ------------------------------------------------------------------------- */

function headers() {
  if (!CONFIG.tp.apiKey) throw new Error('TRISTANPAY_API_KEY belum diset');
  return { 'X-Api-Key': CONFIG.tp.apiKey, 'Content-Type': 'application/json' };
}

export async function createPayment({ orderId, amount, description, customerName = '', customerPhone = '', callbackUrl, returnUrl }) {
  if (!CONFIG.tp.apiKey) {
    // Mode pengembangan: QR tiruan agar alur tetap bisa diuji tanpa kredensial.
    return {
      ok: true, dev: true,
      id: `DEV-${orderId}`,
      checkout_url: `${CONFIG.baseUrl}/dev/checkout/${encodeURIComponent(orderId)}`,
      qris_content: '00020101021226670016ID.CO.QRIS.WWW01189360091400123456780215',
      expires_at: new Date(Date.now() + 30 * 60000).toISOString(),
      status: 'pending',
    };
  }
  const body = {
    order_id: orderId,
    amount,
    pay_method: CONFIG.tp.method,
    customer: { name: customerName || 'Pelanggan', phone: customerPhone || '' },
    description: description || 'Deposit saldo Tristan SMM',
    callback_url: callbackUrl || `${CONFIG.baseUrl}/webhook/tristanpay`,
    return_url: returnUrl || `${CONFIG.baseUrl}/dashboard/deposit`,
    metadata: { source: 'tristan-smm' },
  };
  const res = await fetch(`${CONFIG.tp.baseUrl}/api/v1/payments`, {
    method: 'POST', headers: headers(), body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  const j = await res.json().catch(() => null);
  const okFlag = j?.success ?? j?.ok;
  if (!res.ok || !okFlag) {
    return { ok: false, status: res.status, error: j?.error?.message || j?.error || j?.message || `HTTP ${res.status}` };
  }
  const d = j.data;
  return {
    ok: true, id: d.id, checkout_url: d.checkout_url,
    qris_content: d.qris_content || d.qr_string || '',
    expires_at: d.expires_at, status: d.status || 'pending',
  };
}

export async function getPayment(tpId) {
  if (!tpId || tpId.startsWith('DEV-') || !CONFIG.tp.apiKey) return { ok: true, dev: true, status: 'pending' };
  const res = await fetch(`${CONFIG.tp.baseUrl}/api/v1/payments/${encodeURIComponent(tpId)}`, {
    headers: headers(), signal: AbortSignal.timeout(15000),
  });
  const j = await res.json().catch(() => null);
  const okFlag = j?.success ?? j?.ok;
  if (!res.ok || !okFlag) return { ok: false, status: res.status, error: j?.error?.message || j?.error || `HTTP ${res.status}` };
  return { ok: true, ...j.data };
}
