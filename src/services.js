import { db, now, getSetting, setSetting, orderCode } from './db.js';
import { CONFIG, rupiah, adjustBalance, userById } from './lib.js';
import * as fyp from './fyp.js';
import * as tp from './tristanpay.js';
import * as wa from './wa.js';
import { randomBytes } from 'node:crypto';

/* ---------------------------------------------------------------------------
 * Katalog layanan
 * ------------------------------------------------------------------------- */
export function listServices({ platform = '', q = '', activeOnly = true } = {}) {
  const where = [];
  const params = [];
  if (activeOnly) where.push('active = 1');
  if (platform && platform !== 'all') { where.push('platform = ?'); params.push(platform); }
  if (q) { where.push('(name LIKE ? OR category LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
  const sql = `SELECT * FROM services ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY platform, category, rate, name`;
  return db.query(sql).all(...params);
}

export function serviceById(id) {
  return db.query('SELECT * FROM services WHERE id = ?').get(id);
}

export function platformsWithCounts() {
  const rows = db.query(`SELECT platform, COUNT(*) AS n FROM services WHERE active = 1 GROUP BY platform ORDER BY n DESC`).all();
  return rows.map((r) => ({ key: r.platform, label: fyp.platformLabel(r.platform), count: r.n }));
}

/**
 * Harga jual per 1000 = hargi modal FYP × (1 + markup%).
 * Harga FYP berupa IDR per 1000 (string). Biaya = rate/1000 × qty.
 */
export function sellRate(service) {
  const pct = Number(service.markup_pct ?? CONFIG.economy.defaultMarkupPct);
  return Math.round(Number(service.rate) * (1 + pct / 100));
}
export function priceFor(service, qty) {
  const charge = Math.ceil((sellRate(service) * Number(qty)) / 1000);
  return Math.max(charge, CONFIG.economy.minOrderTotal);
}

/* ---------------------------------------------------------------------------
 * Sinkronisasi katalog dari FYP
 * ------------------------------------------------------------------------- */
export async function syncServices() {
  if (!fyp.isEnabled()) return { ok: false, skipped: 'fyp-disabled', count: 0 };
  const rows = await fyp.fetchServices();
  const defaultMarkup = Number(getSetting('default_markup_pct', String(CONFIG.economy.defaultMarkupPct)));
  let added = 0, updated = 0;
  const tx = db.transaction(() => {
    for (const s of rows) {
      const fypId = Number(s.service ?? s.id);
      if (!fypId) continue;
      const platform = fyp.detectPlatform(s.category || '', s.name || '');
      const rate = Number(s.rate || 0);
      const exists = db.query('SELECT id, markup_pct, rate FROM services WHERE fyp_id = ?').get(fypId);
      if (exists) {
        db.query(`
          UPDATE services SET name=?, type=?, category=?, platform=?, rate=?, min=?, max=?,
            refill=?, cancel=?, dripfeed=?, sort=?, updated_at=?
          WHERE fyp_id=?`).run(
          s.name || '', s.type || 'Default', s.category || '', platform, rate,
          Number(s.min || 0), Number(s.max || 0), s.refill ? 1 : 0, s.cancel ? 1 : 0,
          s.dripfeed ? 1 : 0, Number(s.service || 0), now(), fypId,
        );
        updated++;
      } else {
        db.query(`
          INSERT INTO services (fyp_id, name, type, category, platform, rate, markup_pct, min, max,
            refill, cancel, dripfeed, active, sort, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`).run(
          fypId, s.name || '', s.type || 'Default', s.category || '', platform, rate, defaultMarkup,
          Number(s.min || 0), Number(s.max || 0), s.refill ? 1 : 0, s.cancel ? 1 : 0,
          s.dripfeed ? 1 : 0, Number(s.service || 0), now(),
        );
        added++;
      }
    }
    setSetting('last_sync_at', String(now()));
  });
  tx();
  console.log(`[sync] katalog FYP: ${added} baru, ${updated} diperbarui, ${rows.length} total`);
  return { ok: true, count: rows.length, added, updated };
}

export function lastSyncAt() {
  return Number(getSetting('last_sync_at', '0')) || 0;
}

/* ---------------------------------------------------------------------------
 * Pesanan (order)
 * ------------------------------------------------------------------------- */
export const VALID_ORDER_STATUS = ['pending', 'processing', 'partial', 'completed', 'canceled', 'refunded', 'failed'];

export async function createOrder({ user, serviceId, link, quantity }) {
  const service = serviceById(serviceId);
  if (!service || !service.active) throw new Error('Layanan tidak tersedia');
  const qty = Math.round(Number(quantity));
  if (!Number.isFinite(qty) || qty <= 0) throw new Error('Jumlah pesanan tidak valid');
  if (qty < Number(service.min)) throw new Error(`Jumlah minimal ${service.min}`);
  if (Number(service.max) > 0 && qty > Number(service.max)) throw new Error(`Jumlah maksimal ${service.max}`);
  if (!String(link || '').trim()) throw new Error('Link wajib diisi');
  const price = priceFor(service, qty);
  if (Number(user.balance) < price) throw new Error('Saldo tidak mencukupi. Silakan deposit.');

  const code = orderCode();
  // Potong saldo lebih dahulu, idempoten lewat kode order.
  adjustBalance(user.id, -price, { kind: 'order', ref: code, note: `Order ${service.name}` });
  const info = db.query(`
    INSERT INTO orders (code, user_id, service_id, service_name, link, quantity, price, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`)
    .run(code, user.id, service.id, service.name, String(link).trim(), qty, price, now(), now());
  const orderId = Number(info.lastInsertRowid);
  const order = db.query('SELECT * FROM orders WHERE id = ?').get(orderId);

  // Kirim ke FYP. Bila gagal, kembalikan saldo & tandai gagal.
  try {
    if (!fyp.isEnabled()) throw new Error('API FYP belum dikonfigurasi');
    const fypOrderId = await fyp.addOrder({
      service: service.fyp_id, link: order.link, quantity: qty,
      runs: service.dripfeed ? undefined : undefined, interval: undefined,
    });
    db.query(`UPDATE orders SET fyp_order_id = ?, status = 'processing', updated_at = ? WHERE id = ?`)
      .run(fypOrderId, now(), orderId);
    order.fyp_order_id = fypOrderId;
    order.status = 'processing';
    if (CONFIG.wa.notifyEnabled) {
      wa.notify(user.phone, wa.orderCreatedMessage(order), {
        idempotencyKey: `smm:order:${order.code}:${user.phone}`,
      }).catch(() => {});
    }
    return db.query('SELECT * FROM orders WHERE id = ?').get(orderId);
  } catch (e) {
    const msg = friendlyFypError(e);
    // Tandai refunded + kembalikan saldo dalam satu transaksi (idempoten).
    db.transaction(() => {
      const marked = db.query(`UPDATE orders SET status = 'failed', error_message = ?, refunded = 1, updated_at = ? WHERE id = ? AND refunded = 0`)
        .run(msg, now(), orderId);
      if (marked.changes) {
        adjustBalance(user.id, price, { kind: 'refund', ref: code, note: 'Gagal kirim ke FYP' });
      }
    })();
    throw new Error(msg);
  }
}

/** Terjemahkan error FYP yang umum ke pesan yang ramah untuk pengguna. */
export function friendlyFypError(e) {
  const m = String(e?.message || e || '');
  if (/not enough funds|insufficient|saldo.*(kurang|tidak cukup)/i.test(m)) {
    return 'Pesanan gagal: stok/saldo penyedia layanan sedang habis. Saldo Anda sudah dikembalikan penuh, coba lagi nanti.';
  }
  if (/incorrect service|service.*(invalid|tidak)/i.test(m)) {
    return 'Pesanan gagal: layanan tidak tersedia di penyedia. Saldo Anda sudah dikembalikan penuh.';
  }
  if (/link|url/i.test(m)) return 'Pesanan gagal: link tidak valid. Saldo Anda sudah dikembalikan penuh.';
  return `Pesanan gagal dikirim: ${m.slice(0, 200)}. Saldo Anda sudah dikembalikan penuh.`;
}

export function userOrders(userId, limit = 60) {
  return db.query(`SELECT o.*, s.category, s.platform FROM orders o JOIN services s ON s.id = o.service_id
    WHERE o.user_id = ? ORDER BY o.id DESC LIMIT ?`).all(userId, limit);
}
export function orderByCode(code, userId = null) {
  return userId
    ? db.query('SELECT * FROM orders WHERE code = ? AND user_id = ?').get(code, userId)
    : db.query('SELECT * FROM orders WHERE code = ?').get(code);
}

const STATUS_LABEL = {
  pending: 'Menunggu', processing: 'Diproses', partial: 'Sebagian',
  completed: 'Selesai', canceled: 'Dibatalkan', refunded: 'Dikembalikan', failed: 'Gagal',
};
export const statusLabel = (s) => STATUS_LABEL[s] || s;

/**
 * Polling status pesanan aktif. Dipanggil job latar.
 */
export async function pollOrders() {
  if (!fyp.isEnabled()) return { updated: 0 };
  const active = db.query(`SELECT * FROM orders WHERE status IN ('pending','processing','partial')
    AND fyp_order_id IS NOT NULL ORDER BY updated_at ASC LIMIT 100`).all();
  if (!active.length) return { updated: 0 };
  const map = await fyp.multiStatus(active.map((o) => o.fyp_order_id));
  let updated = 0;
  for (const order of active) {
    const raw = map?.[order.fyp_order_id] ?? map?.[String(order.fyp_order_id)];
    if (!raw) continue;
    if (raw.error) {
      db.query(`UPDATE orders SET error_message = ?, updated_at = ? WHERE id = ?`)
        .run(String(raw.error).slice(0, 200), now(), order.id);
      continue;
    }
    const norm = fyp.normalizeStatus(raw.status);
    const remains = Number(raw.remains ?? raw.start_count ?? 0);
    const startCount = Number(raw.start_count ?? 0);
    const prev = order.status;
    if (norm.status !== prev || remains !== order.remains) {
      db.query(`UPDATE orders SET status = ?, remains = ?, start_count = ?, error_message = '', updated_at = ? WHERE id = ?`)
        .run(norm.status, remains, startCount, now(), order.id);
      updated++;
      const user = userById(order.user_id);
      if (prev !== norm.status && (norm.status === 'completed' || norm.status === 'partial' || norm.status === 'canceled' || norm.status === 'refunded' || norm.status === 'failed')) {
        const fresh = db.query('SELECT * FROM orders WHERE id = ?').get(order.id);
        // Refund otomatis bila dibatalkan / gagal.
        if ((norm.status === 'canceled' || norm.status === 'failed') && !fresh.refunded) {
          // Kunci idempotensi + saldo dalam satu transaksi: hanya satu proses
          // yang boleh menandai & merefund.
          db.transaction(() => {
            const marked = db.query('UPDATE orders SET refunded = 1, updated_at = ? WHERE id = ? AND refunded = 0')
              .run(now(), order.id);
            if (marked.changes) {
              adjustBalance(order.user_id, order.price, { kind: 'refund', ref: order.code, note: `Refund ${norm.status}` });
            }
          })();
          fresh.refunded = 1;
        }
        if (CONFIG.wa.notifyEnabled && user?.phone) {
          wa.notify(user.phone, wa.orderStatusMessage(fresh, statusLabel(norm.status))).catch(() => {});
        }
      }
    }
  }
  return { updated };
}

export async function requestRefill(order, user) {
  if (!order.fyp_order_id) throw new Error('Pesanan belum terkirim ke FYP');
  if (Number(order.refunded)) throw new Error('Pesanan sudah direfund');
  await fyp.createRefill(order.fyp_order_id);
  db.query(`UPDATE orders SET status = 'processing', updated_at = ? WHERE id = ?`).run(now(), order.id);
  if (CONFIG.wa.notifyEnabled && user?.phone) {
    wa.notify(user.phone, wa.orderStatusMessage(order, 'Refill diajukan')).catch(() => {});
  }
}

/* ---------------------------------------------------------------------------
 * Deposit (topup saldo via TristanPay QRIS)
 * ------------------------------------------------------------------------- */
export function userDeposits(userId, limit = 40) {
  return db.query('SELECT * FROM deposits WHERE user_id = ? ORDER BY id DESC LIMIT ?').all(userId, limit);
}
export function depositByCode(code, userId = null) {
  return userId
    ? db.query('SELECT * FROM deposits WHERE code = ? AND user_id = ?').get(code, userId)
    : db.query('SELECT * FROM deposits WHERE code = ?').get(code);
}

export async function createDeposit({ user, amount }) {
  const amt = Math.round(Number(amount));
  if (!Number.isFinite(amt) || amt < CONFIG.economy.minDeposit) throw new Error(`Minimal deposit ${rupiah(CONFIG.economy.minDeposit)}`);
  if (amt > CONFIG.economy.maxDeposit) throw new Error(`Maksimal deposit ${rupiah(CONFIG.economy.maxDeposit)}`);
  const code = `DEP-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;
  const total = amt; // tanpa biaya
  db.query(`INSERT INTO deposits (code, user_id, amount, fee, total, status, created_at)
    VALUES (?, ?, ?, 0, ?, 'pending', ?)`).run(code, user.id, amt, total, now());
  const payment = await tp.createPayment({
    orderId: code, amount: total,
    description: `Deposit saldo ${CONFIG.brand} — ${code}`,
    customerName: user.name, customerPhone: user.phone,
    callbackUrl: CONFIG.tp.callbackUrl || `${CONFIG.baseUrl}/webhook/tristanpay`,
    returnUrl: `${CONFIG.baseUrl}/dashboard/deposit/${code}`,
  });
  if (!payment.ok) {
    db.query(`UPDATE deposits SET status='failed' WHERE code = ?`).run(code);
    throw new Error(payment.error || 'Gagal membuat pembayaran');
  }
  db.query(`UPDATE deposits SET tp_id = ?, qris_content = ?, checkout_url = ?, expires_at = ? WHERE code = ?`)
    .run(payment.id, payment.qris_content || '', payment.checkout_url || '',
      payment.expires_at ? Date.parse(payment.expires_at) : now() + 30 * 60000, code);
  return depositByCode(code, user.id);
}

/** Tandai deposit lunas secara idempoten. */
export async function settleDeposit(code, { paidAt = now() } = {}) {
  const dep = depositByCode(code);
  if (!dep) return { ok: false, error: 'Deposit tidak ditemukan' };
  if (dep.status === 'paid') return { ok: true, already: true, deposit: dep };
  let newBalance;
  try {
    newBalance = db.transaction(() => {
      const fresh = depositByCode(code);
      if (fresh.status === 'paid') return userById(fresh.user_id).balance;
      db.query(`UPDATE deposits SET status = 'paid', paid_at = ? WHERE code = ?`).run(paidAt, code);
      return adjustBalance(fresh.user_id, fresh.total, { kind: 'deposit', ref: code, note: 'Deposit QRIS TristanPay' });
    })();
  } catch (e) {
    return { ok: false, error: e.message };
  }
  const fresh = depositByCode(code);
  const user = userById(fresh.user_id);
  if (CONFIG.wa.notifyEnabled && user?.phone) {
    wa.notify(user.phone, wa.depositPaidMessage(fresh, newBalance), {
      idempotencyKey: `smm:deposit:${fresh.code}:${user.phone}`,
    }).catch(() => {});
  }
  return { ok: true, deposit: fresh, balance: newBalance };
}

export async function pollDeposits() {
  const pending = db.query(`SELECT * FROM deposits WHERE status = 'pending' AND tp_id IS NOT NULL
    ORDER BY created_at ASC LIMIT 50`).all();
  let settled = 0;
  for (const dep of pending) {
    const p = await tp.getPayment(dep.tp_id);
    if (p.ok && (p.status === 'paid' || p.status === 'settled' || p.status === 'success')) {
      const r = await settleDeposit(dep.code);
      if (r.ok) settled++;
    } else if (p.ok && (p.status === 'expired' || p.status === 'failed' || p.status === 'refunded')) {
      db.query(`UPDATE deposits SET status = ? WHERE code = ? AND status = 'pending'`).run(p.status, dep.code);
    } else if (dep.expires_at && dep.expires_at < now() - 3600_000) {
      db.query(`UPDATE deposits SET status = 'expired' WHERE code = ? AND status = 'pending'`).run(dep.code);
    }
  }
  return { settled };
}

/* ---------------------------------------------------------------------------
 * Statistik untuk landing & dashboard
 * ------------------------------------------------------------------------- */
export function publicStats() {
  const users = db.query('SELECT COUNT(*) AS n FROM users').get()?.n || 0;
  const orders = db.query("SELECT COUNT(*) AS n FROM orders WHERE status IN ('completed','partial')").get()?.n || 0;
  const services = db.query('SELECT COUNT(*) AS n FROM services WHERE active = 1').get()?.n || 0;
  const processed = db.query(`SELECT COALESCE(SUM(quantity),0) AS n FROM orders WHERE status IN ('completed','partial','processing')`).get()?.n || 0;
  return { users, orders, services, processed };
}

export function ledgerFor(userId, limit = 60) {
  return db.query('SELECT * FROM ledger WHERE user_id = ? ORDER BY id DESC LIMIT ?').all(userId, limit);
}