import { applySecurityHeaders } from './security-headers.js';
import { handle } from './server.js';
import { CONFIG, cleanupSessions, assertSecureConfig } from './lib.js';
import { seed } from './seed.js';
import * as services from './services.js';
import * as fyp from './fyp.js';

assertSecureConfig();
await seed();
cleanupSessions();
setInterval(cleanupSessions, 6 * 3600_000).unref?.();

// Job polling status pesanan (FYP).
const orderJob = async () => {
  try {
    const r = await services.pollOrders();
    if (r.updated) console.log(`[orders] ${r.updated} pesanan diperbarui dari FYP`);
  } catch (err) { console.error('[orders] poll gagal:', err.message); }
};
setTimeout(orderJob, 20_000).unref?.();
setInterval(orderJob, CONFIG.intervals.orderPoll).unref?.();

// Job polling status deposit (TristanPay).
const depositJob = async () => {
  try {
    const r = await services.pollDeposits();
    if (r.settled) console.log(`[deposits] ${r.settled} deposit dilunasi`);
  } catch (err) { console.error('[deposits] poll gagal:', err.message); }
};
setInterval(depositJob, CONFIG.intervals.depositPoll).unref?.();

// Sinkron katalog berkala dari FYP (default 6 jam).
if (fyp.isEnabled() && process.env.SERVICE_SYNC !== '0') {
  const syncJob = async () => {
    try { await services.syncServices(); } catch (err) { console.error('[sync] gagal:', err.message); }
  };
  setTimeout(syncJob, 45_000).unref?.();
  setInterval(syncJob, CONFIG.intervals.serviceSync).unref?.();
}

const server = Bun.serve({
  port: CONFIG.port,
  hostname: CONFIG.host,
  fetch(req) {
    return handle(req).then(applySecurityHeaders).catch((err) => {
      console.error('Request error:', err);
      return applySecurityHeaders(new Response('Terjadi kesalahan server', { status: 500 }));
    });
  },
  error(err) {
    console.error('Server error:', err);
    return applySecurityHeaders(new Response('Server error', { status: 500 }));
  },
});

console.log(`${CONFIG.brand} berjalan di http://${CONFIG.host}:${CONFIG.port} (${CONFIG.env})`);
console.log(`FYP: ${fyp.isEnabled() ? 'aktif' : 'nonaktif'} · TristanPay: ${CONFIG.tp.apiKey ? 'aktif' : 'NONAKTIF (API key kosong)'} · WhatsApp: ${CONFIG.wa.enabled ? 'aktif' : 'nonaktif'}`);
