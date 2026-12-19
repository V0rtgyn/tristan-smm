import { CONFIG } from './lib.js';
import { TristanPayClient } from './clients/tristan-pay-client.js';

/* ---------------------------------------------------------------------------
 * Klien TristanPay Merchant API (pembayaran QRIS).
 *
 * Implementasi transport ada di `clients/tristan-pay-client.js` (kontrak
 * `shared-contracts/core-api.json`): endpoint internal 127.0.0.1, field
 * `business_code: "SMM"`, verifikasi webhook v1 + legacy.
 *
 *   POST /api/v1/payments        → buat transaksi
 *   GET  /api/v1/payments/:id    → cek status
 * ------------------------------------------------------------------------- */

export const client = new TristanPayClient({
  baseUrl: CONFIG.tp.internalUrl || CONFIG.tp.baseUrl,
  apiKey: CONFIG.tp.apiKey,
  webhookSecret: CONFIG.tp.webhookSecret,
  businessCode: 'SMM',
});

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
      business_code: 'SMM',
    };
  }
  return client.createPayment({
    orderId,
    amount,
    payMethod: CONFIG.tp.method,
    description: description || 'Deposit saldo Tristan SMM',
    customerName,
    customerPhone,
    callbackUrl: callbackUrl || CONFIG.tp.callbackUrl || `${CONFIG.baseUrl}/webhook/tristanpay`,
    returnUrl: returnUrl || `${CONFIG.baseUrl}/dashboard/deposit`,
    metadata: { source: 'tristan-smm' },
    businessCode: 'SMM',
  });
}

export async function getPayment(tpId) {
  if (!tpId || tpId.startsWith('DEV-') || !CONFIG.tp.apiKey) return { ok: true, dev: true, status: 'pending' };
  return client.getPayment(tpId);
}
