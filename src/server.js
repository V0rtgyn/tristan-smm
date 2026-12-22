import { createHash } from 'node:crypto';
import {
  CONFIG, sessionUser, createSession, destroySession, revokeAllSessions, verifyPassword, hashPassword,
  json, esc, rupiah, createUser, qrDataUrl, verifyTurnstile, csrfToken, csrfOk,
  userByEmail, userById, adjustBalance, normalizePhone, saveOtp, verifyOtp, verifyTpRequest,
  turnstileConfig, createApiKey, apiKeysFor, revokeApiKey,
} from './lib.js';
import { db, now, getSetting, setSetting, rateLimit, claimWebhookEvent, releaseWebhookEvent } from './db.js';
import * as services from './services.js';
import * as fyp from './fyp.js';
import * as tp from './tristanpay.js';
import * as wa from './wa.js';
import { landingPage } from './landing.js';
import { loginPage, registerPage, forgotPage } from './auth-pages.js';
import {
  dashboardHome, servicesPage, orderNewPage, ordersPage, orderDetailPage,
  depositPage, depositDetailPage, walletPage, profilePage, adminPage,
} from './pages.js';
import { seed } from './seed.js';
import { handleApi, apiDocsModel } from './api.js';
import { apiDocsPage, apiKeysPage } from './api-pages.js';

/* ---------------------------------------------------------------------------
 * Utilitas request
 * ------------------------------------------------------------------------- */
const parseCookies = (req) => {
  const out = {};
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
};

const setCookie = (name, value, opts = {}) => {
  let c = `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict`;
  if (opts.maxAge) c += `; Max-Age=${opts.maxAge}`;
  if (CONFIG.env === 'production') c += '; Secure';
  return c;
};
const clearCookie = (name) => `${name}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
// Cookie CSRF harus bisa dibaca JS (bukan HttpOnly) untuk pola double-submit.
const setCsrfCookie = (value) =>
  `smm_csrf=${encodeURIComponent(value)}; Path=/; SameSite=Lax${CONFIG.env === 'production' ? '; Secure' : ''}`;

const redirect = (url, headers = {}) => new Response(null, { status: 302, headers: { Location: url, ...headers } });
const html = (s, status = 200, cookies = []) => {
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8' });
  for (const c of cookies) h.append('Set-Cookie', c);
  return new Response(s, { status, headers: h });
};
const redirectWith = (path, params, cookies = []) => {
  const u = new URL(path, CONFIG.baseUrl || 'http://localhost');
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, encodeURIComponent(String(v)));
  return redirect(u.pathname + u.search, cookies.length ? { 'Set-Cookie': cookies.join(', ') } : {});
};
const clientIp = (req) => req.headers.get('cf-connecting-ip')
  || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim()
  || req.headers.get('x-real-ip') || '';

// Batas ukuran body eksplisit: form/JSON 2 MB, webhook 1 MB.
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const MAX_WEBHOOK_BODY_BYTES = 1 * 1024 * 1024;
const tooLarge = (req, max = MAX_BODY_BYTES) => {
  const n = Number(req.headers.get('content-length') || 0);
  return Number.isFinite(n) && n > max;
};
async function readRawLimited(req, max = MAX_WEBHOOK_BODY_BYTES) {
  if (tooLarge(req, max)) return null;
  const raw = await req.text();
  if (Buffer.byteLength(raw, 'utf8') > max) return null;
  return raw;
}

async function readBody(req) {
  const ct = req.headers.get('content-type') || '';
  if (ct.includes('application/json')) return await req.json().catch(() => ({}));
  const fd = await req.formData().catch(() => new FormData());
  return Object.fromEntries(fd.entries());
}

function csrfGuard(req) {
  // Token terikat sesi (HMAC token sesi) bila sudah login; anonim memakai double-submit acak.
  return csrfToken({ cookie: parseCookies(req) });
}

async function auth(req) {
  const ck = parseCookies(req);
  const token = ck['smm_session'];
  const user = sessionUser(token);
  return { user, token };
}

const guard = (user) => user && ['admin', 'member'].includes(user.role);

/* ---------------------------------------------------------------------------
 * Route handler
 * ------------------------------------------------------------------------- */
export async function handle(req) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = req.method;
  const ck = parseCookies(req);

  // Tolak body yang melebihi batas sebelum diproses (anti-DoS).
  if (method !== 'GET' && method !== 'HEAD' && tooLarge(req)) {
    return json({ ok: false, error: 'Payload terlalu besar.' }, 413);
  }
  req.cookie = ck;

  // ---------- Health ----------
  // static-ish health — `integrations`/`degraded` aditif (Fase 0.3) agar monitor
  // bisa melihat TRISTANPAY_API_KEY kosong tanpa menunggu transaksi pertama gagal.
  if (path === '/health') {
    const tristanpay = CONFIG.tp.apiKey ? 'configured' : 'missing';
    return json({
      ok: true,
      ts: now(),
      brand: CONFIG.brand,
      integrations: { tristanpay },
      degraded: tristanpay === 'missing' ? ['tristanpay_api_key'] : [],
    });
  }

  // ---------- Public assets & dokumen hukum ----------
  // Aset logo PSE/Komdigi (publik, tanpa auth — dipakai badge footer).
  if ((path === '/logo-pse.png' || path === '/logo-komdigi.png') && method === 'GET') {
    const f = Bun.file(new URL(`../public${path}`, import.meta.url));
    if (await f.exists()) {
      return new Response(f, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
    }
  }
  const LEGAL_PAGES = {
    '/kebijakan-privasi': 'kebijakan-privasi.html',
    '/kebijakan-privasi.html': 'kebijakan-privasi.html',
    '/ketentuan-layanan': 'ketentuan-layanan.html',
    '/ketentuan-layanan.html': 'ketentuan-layanan.html',
  };
  if (LEGAL_PAGES[path] && method === 'GET') {
    const f = Bun.file(new URL(`../public/${LEGAL_PAGES[path]}`, import.meta.url));
    if (await f.exists()) {
      return new Response(f, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
    }
  }

  // ---------- Webhook TristanPay (raw body) ----------
  if ((path === '/webhook/tristanpay' || path === '/api/webhooks/tristan-pay') && method === 'POST') {
    if (!rateLimit(`webhook:tp:${clientIp(req) || 'local'}`, 300, 60_000).allowed) return json({ ok: false, error: 'rate limited' }, 429);
    const raw = await readRawLimited(req);
    if (raw === null) return json({ ok: false, error: 'Payload terlalu besar.' }, 413);
    // Terima format baru (X-Tristan-Signature v1) dan legacy selama transisi.
    const { ok } = verifyTpRequest(raw, req.headers);
    let payload = {};
    try { payload = JSON.parse(raw); } catch {}
    const orderId = payload?.data?.order_id || '';
    db.query('INSERT INTO webhook_logs (event, ref, ok, detail, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(payload?.event || '', orderId, ok ? 1 : 0, ok ? '' : 'invalid signature', now());
    if (!ok) return json({ ok: false, error: 'invalid signature' }, 401);
    const rawHash = createHash('sha256').update(raw).digest('hex');
    const eventId = req.headers.get('x-tristan-delivery') || `tristanpay:${rawHash}`;
    if (!claimWebhookEvent(eventId, 'tristanpay', rawHash)) return json({ ok: true, duplicate: true });
    const ev = payload.event || '';
    try {
      if (orderId) {
        const isPaid = ['payment.paid', 'payment.settled', 'payment.success'].includes(ev) || payload.data?.status === 'paid';
        if (isPaid) {
          const r = await services.settleDeposit(orderId);
          return json({ ok: true, settled: r.ok });
        }
        if (['payment.expired', 'payment.failed', 'payment.refunded'].includes(ev)) {
          db.query(`UPDATE deposits SET status = ? WHERE code = ? AND status = 'pending'`)
            .run(payload.data?.status || ev.replace('payment.', ''), orderId);
        }
      }
    } catch (err) {
      releaseWebhookEvent(eventId);
      throw err;
    }
    return json({ ok: true });
  }
  if ((path === '/webhook/tristanpay' || path === '/api/webhooks/tristan-pay') && method === 'GET') return json({ ok: true });

  // ---------- Dokumentasi API ----------
  if (path === '/docs/api' && method === 'GET') {
    const { user } = await auth(req);
    return html(apiDocsPage(apiDocsModel(), user));
  }

  // ---------- Public API (v1 REST + v2 panel klasik) ----------
  if (path === '/api/v2' || path.startsWith('/api/v1')) {
    const res = await handleApi(req, url, path);
    if (res) return res;
  }

  // ---------- Public ----------
  if (path === '/' && method === 'GET') {
    const { user } = await auth(req);
    return html(landingPage(user));
  }

  // ---------- Auth pages ----------
  if ((path === '/login' || path === '/register' || path === '/forgot') && method === 'GET') {
    const { user } = await auth(req);
    if (user) return redirect('/dashboard');
    const csrf = csrfGuard(req);
    const tsc = turnstileConfig();
    const key = path.slice(1);
    const ts = tsc.required && tsc.pages.includes(key) ? tsc : null;
    const page = path === '/login' ? loginPage(req, { csrf, turnstile: ts })
      : path === '/register' ? registerPage(req, { csrf, turnstile: ts })
      : forgotPage({ csrf, turnstile: ts });
    return html(page, 200, [setCsrfCookie(csrf)]);
  }

  if (path === '/logout' && method === 'POST') {
    const { token } = await auth(req);
    if (token && csrfOk({ cookie: ck, body: await readBody(req) })) destroySession(token);
    return redirect('/', { 'Set-Cookie': clearCookie('smm_session') });
  }

  // ---------- OTP API ----------
  if (path === '/api/otp/send' && method === 'POST') {
    const body = await readBody(req);
    if (!csrfOk({ ...req, body })) return json({ ok: false, error: 'Sesi kedaluwarsa. Muat ulang halaman.' }, 403);
    const ts = await verifyTurnstile(body['cf-turnstile-response'], clientIp(req));
    if (!ts.ok) return json({ ok: false, error: ts.error });
    const phone = normalizePhone(body.phone);
    const email = String(body.email || '').trim().toLowerCase();
    if (!/^62\d{8,14}$/.test(phone)) return json({ ok: false, error: 'Nomor WhatsApp tidak valid' });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: 'Email tidak valid' });
    if (userByEmail(email)) return json({ ok: false, error: 'Email sudah terdaftar. Silakan masuk.' });
    if (db.query('SELECT 1 FROM users WHERE phone = ?').get(phone)) return json({ ok: false, error: 'Nomor WhatsApp sudah terdaftar.' });
    // Batasi: maksimal 1 OTP per 60 detik per nomor.
    const recent = db.query('SELECT created_at FROM otps WHERE phone = ? ORDER BY id DESC LIMIT 1').get(phone);
    if (recent && now() - recent.created_at < 60_000) return json({ ok: false, error: 'Tunggu 60 detik sebelum meminta OTP lagi.' });
    const code = saveOtp({ phone, email, purpose: 'register' });
    const r = await wa.sendMessage(phone, wa.otpMessage(code));
    if (!r.ok) return json({ ok: false, error: `Gagal mengirim OTP: ${r.error}` });
    return json({ ok: true });
  }

  if (path === '/api/otp/forgot' && method === 'POST') {
    const body = await readBody(req);
    if (!csrfOk({ ...req, body })) return json({ ok: false, error: 'Sesi kedaluwarsa.' }, 403);
    const ip = clientIp(req) || 'local';
    // Throttle per IP & per email (anti-enumerasi + anti-spam OTP).
    if (!rateLimit(`forgot:ip:${ip}`, 10, 60 * 60_000).allowed
      || !rateLimit(`forgot:email:${String(body.email || '').trim().toLowerCase()}`, 5, 60 * 60_000).allowed) {
      return json({ ok: false, error: 'Terlalu banyak permintaan. Coba lagi nanti.' }, 429);
    }
    const ts = await verifyTurnstile(body['cf-turnstile-response'], ip);
    if (!ts.ok) return json({ ok: false, error: ts.error });
    const email = String(body.email || '').trim().toLowerCase();
    const user = userByEmail(email);
    // Respons seragam: email tidak terdaftar / nomor tidak valid tidak
    // dibedakan, agar endpoint tidak bisa dipakai memetakan akun.
    if (!user) return json({ ok: true });
    const phone = normalizePhone(user.phone);
    if (!/^62\d{8,14}$/.test(phone)) return json({ ok: true });
    const code = saveOtp({ phone, email, purpose: 'reset' });
    const r = await wa.sendMessage(phone, wa.otpMessage(code));
    if (!r.ok) return json({ ok: false, error: 'Gagal mengirim OTP. Coba lagi nanti.' });
    return json({ ok: true });
  }

  // ---------- Login POST ----------
  if (path === '/login' && method === 'POST') {
    const body = await readBody(req);
    const ip = clientIp(req) || 'local';
    const acct = String(body.email || '').trim().toLowerCase();
    if (!rateLimit(`login:ip:${ip}`, 20, 15 * 60_000).allowed
      || !rateLimit(`login:acct:${acct}`, 10, 15 * 60_000).allowed) {
      return html(loginPage(req, { error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.', csrf: body.csrf }), 429);
    }
    const tsc = turnstileConfig();
    const tsPage = tsc.required && tsc.pages.includes('login') ? tsc : null;
    const tsErr = (msg) => html(loginPage(req, { error: msg, csrf: body.csrf, turnstile: tsPage }), 400);
    if (!csrfOk({ ...req, body })) return tsErr('Sesi kedaluwarsa. Coba lagi.');
    const ts = await verifyTurnstile(body['cf-turnstile-response'], clientIp(req));
    if (!ts.ok) return tsErr(ts.error);
    const user = userByEmail(String(body.email || '').trim());
    if (!user || !(await verifyPassword(body.password, user.password_hash))) {
      return html(loginPage(req, { error: 'Email atau kata sandi salah.', csrf: body.csrf, turnstile: tsPage }), 401);
    }
    if (user.status !== 'active') return html(loginPage(req, { error: 'Akun Anda dinonaktifkan.', csrf: body.csrf, turnstile: tsPage }), 403);
    const token = createSession(user.id);
    return redirect('/dashboard', { 'Set-Cookie': setCookie('smm_session', token, { maxAge: CONFIG.sessionTtlDays * 86400 }) });
  }

  // ---------- Register POST ----------
  if (path === '/register' && method === 'POST') {
    const body = await readBody(req);
    if (!rateLimit(`register:ip:${clientIp(req) || 'local'}`, 10, 60 * 60_000).allowed) {
      return html(registerPage(req, { error: 'Terlalu banyak pendaftaran. Coba lagi nanti.', csrf: body.csrf }), 429);
    }
    const values = { name: body.name, email: body.email, phone: body.phone };
    const tsc = turnstileConfig();
    const tsPage = tsc.required && tsc.pages.includes('register') ? tsc : null;
    if (!csrfOk({ ...req, body })) return html(registerPage(req, { error: 'Sesi kedaluwarsa. Muat ulang halaman.', csrf: body.csrf, values, turnstile: tsPage }), 403);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = normalizePhone(body.phone);
    const password = String(body.password || '');
    const fail = (msg) => html(registerPage(req, { error: msg, csrf: body.csrf, values, turnstile: tsPage }), 400);
    if (name.length < 2) return fail('Nama minimal 2 karakter.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Email tidak valid.');
    if (!/^62\d{8,14}$/.test(phone)) return fail('Nomor WhatsApp tidak valid.');
    if (password.length < 6) return fail('Kata sandi minimal 6 karakter.');
    const granted = (v) => ['1', 'on', 'true', 'yes'].includes(String(v || '').toLowerCase());
    if (!granted(body.consent)) return fail('Anda harus menyetujui Ketentuan Layanan dan Kebijakan Privasi.');
    const marketingWa = granted(body.marketing_wa_consent);
    const acceptedAt = now();
    if (userByEmail(email)) return fail('Email sudah terdaftar.');
    if (db.query('SELECT 1 FROM users WHERE phone = ?').get(phone)) return fail('Nomor WhatsApp sudah terdaftar.');
    const otpCheck = verifyOtp({ phone, email, code: body.otp, purpose: 'register' });
    if (!otpCheck.ok) return fail(otpCheck.error);
    const parent = body.ref ? db.query('SELECT id FROM users WHERE ref_code = ?').get(String(body.ref).toUpperCase()) : null;
    const user = await createUser({
      name, email, phone, password, parentId: parent?.id ?? null,
      consentPrivacyVersion: '1.1', consentTosVersion: '1.1', consentAcceptedAt: acceptedAt,
      marketingWaConsent: marketingWa ? 1 : 0, marketingWaConsentAt: marketingWa ? acceptedAt : null,
    });
    const token = createSession(user.id);
    if (CONFIG.wa.enabled) wa.notify(user.phone, wa.welcomeMessage(user)).catch(() => {});
    return redirect('/dashboard', { 'Set-Cookie': setCookie('smm_session', token, { maxAge: CONFIG.sessionTtlDays * 86400 }) });
  }

  // ---------- Forgot POST ----------
  if (path === '/forgot' && method === 'POST') {
    const body = await readBody(req);
    const tsc = turnstileConfig();
    const tsPage = tsc.required && tsc.pages.includes('forgot') ? tsc : null;
    if (!csrfOk({ ...req, body })) return html(forgotPage({ error: 'Sesi kedaluwarsa.', csrf: body.csrf, turnstile: tsPage }), 403);
    const ip = clientIp(req) || 'local';
    if (!rateLimit(`reset:ip:${ip}`, 10, 60 * 60_000).allowed
      || !rateLimit(`reset:email:${String(body.email || '').trim().toLowerCase()}`, 5, 60 * 60_000).allowed) {
      return html(forgotPage({ error: 'Terlalu banyak percobaan. Coba lagi nanti.', csrf: body.csrf, turnstile: tsPage }), 429);
    }
    const email = String(body.email || '').trim().toLowerCase();
    const user = userByEmail(email);
    // Respons seragam untuk email tidak terdaftar (anti-enumerasi akun).
    if (!user) return html(forgotPage({ error: 'Kode OTP atau email tidak cocok.', csrf: body.csrf, turnstile: tsPage }), 400);
    const phone = normalizePhone(user.phone);
    const otpCheck = verifyOtp({ phone, code: body.otp, purpose: 'reset' });
    if (!otpCheck.ok) return html(forgotPage({ error: otpCheck.error, csrf: body.csrf, turnstile: tsPage }), 400);
    if (String(body.password || '').length < 6) return html(forgotPage({ error: 'Kata sandi baru minimal 6 karakter.', csrf: body.csrf, turnstile: tsPage }), 400);
    const hash = await hashPassword(body.password);
    db.query('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, user.id);
    db.query('DELETE FROM sessions WHERE user_id = ?').run(user.id);
    return html(loginPage(req, { ok: 'Kata sandi berhasil diubah. Silakan masuk.', csrf: body.csrf }));
  }

  // ---------- Dashboard (butuh login) ----------
  if (path.startsWith('/dashboard') || path.startsWith('/admin')) {
    const { user, token } = await auth(req);
    if (!guard(user)) return redirect('/login');
    const csrf = csrfGuard(req);
    const cookieHeader = setCsrfCookie(csrf);

    // --- Dashboard home ---
    if (path === '/dashboard' && method === 'GET') {
      const orders = services.userOrders(user.id);
      const deposits = services.userDeposits(user.id);
      const ledger = services.ledgerFor(user.id);
      const activeOrders = db.query(`SELECT COUNT(*) n FROM orders WHERE user_id=? AND status IN ('pending','processing','partial')`).get(user.id).n;
      const completedOrders = db.query(`SELECT COUNT(*) n FROM orders WHERE user_id=? AND status IN ('completed','partial')`).get(user.id).n;
      const spent = db.query(`SELECT COALESCE(SUM(price),0) n FROM orders WHERE user_id=? AND refunded=0`).get(user.id).n;
      return html(dashboardHome({ user, orders, deposits, ledger, stats: { balance: user.balance, activeOrders, completedOrders, spent } }), 200, [cookieHeader]);
    }

    // --- Services ---
    if (path === '/dashboard/services' && method === 'GET') {
      const platform = url.searchParams.get('platform') || 'all';
      const q = url.searchParams.get('q') || '';
      const list = services.listServices({ platform, q });
      return html(servicesPage({ user, services: list, platforms: services.platformsWithCounts(), platform, q }), 200, [cookieHeader]);
    }

    // --- New order form ---
    if (path === '/dashboard/order/new' && method === 'GET') {
      const svc = services.serviceById(Number(url.searchParams.get('service')));
      if (!svc || !svc.active) return redirect('/dashboard/services');
      return html(orderNewPage({ user, service: svc }), 200, [cookieHeader]);
    }
    if (path === '/dashboard/order/new' && method === 'POST') {
      const body = await readBody(req);
      if (!csrfOk({ ...req, body })) return redirectWith('/dashboard/orders', { err: 'Sesi kedaluwarsa.' });
      try {
        const order = await services.createOrder({ user, serviceId: Number(body.service), link: body.link, quantity: body.quantity });
        return redirect(`/dashboard/order/${order.code}`);
      } catch (e) {
        return redirectWith('/dashboard/order/new', { err: e.message, service: body.service });
      }
    }

    // --- Orders list ---
    if (path === '/dashboard/orders' && method === 'GET') {
      const status = url.searchParams.get('status') || 'all';
      let orders = services.userOrders(user.id, 200);
      if (status !== 'all') orders = orders.filter((o) => o.status === status);
      return html(ordersPage({ user, orders, status }), 200, [cookieHeader]);
    }

    // --- Order detail ---
    const orderDetail = path.match(/^\/dashboard\/order\/([^/]+)$/);
    if (orderDetail && method === 'GET') {
      const order = services.orderByCode(decodeURIComponent(orderDetail[1]), user.id);
      if (!order) return redirect('/dashboard/orders');
      const meta = db.query('SELECT category, platform FROM services WHERE id = ?').get(order.service_id) || {};
      return html(orderDetailPage({ user, order, category: meta.category, platform: meta.platform }), 200, [cookieHeader]);
    }
    const orderRefill = path.match(/^\/dashboard\/order\/([^/]+)\/refill$/);
    if (orderRefill && method === 'POST') {
      const body = await readBody(req);
      if (!csrfOk({ ...req, body })) return redirect('/dashboard/orders');
      const order = services.orderByCode(decodeURIComponent(orderRefill[1]), user.id);
      if (order) {
        try { await services.requestRefill(order, user); return redirectWith(`/dashboard/order/${order.code}`, { ok: 'Refill diajukan.' }); }
        catch (e) { return redirectWith(`/dashboard/order/${order.code}`, { err: e.message }); }
      }
      return redirect('/dashboard/orders');
    }

    // --- Deposit ---
    if (path === '/dashboard/deposit' && method === 'GET') {
      return html(depositPage({ user, deposits: services.userDeposits(user.id), minDep: CONFIG.economy.minDeposit, maxDep: CONFIG.economy.maxDeposit }), 200, [cookieHeader]);
    }
    if (path === '/dashboard/deposit' && method === 'POST') {
      const body = await readBody(req);
      if (!csrfOk({ ...req, body })) return redirectWith('/dashboard/deposit', { err: 'Sesi kedaluwarsa.' });
      try {
        const dep = await services.createDeposit({ user, amount: body.amount });
        return redirect(`/dashboard/deposit/${dep.code}`);
      } catch (e) {
        return redirectWith('/dashboard/deposit', { err: e.message });
      }
    }
    const depDetail = path.match(/^\/dashboard\/deposit\/([^/]+)$/);
    if (depDetail && method === 'GET') {
      const dep = services.depositByCode(decodeURIComponent(depDetail[1]), user.id);
      if (!dep) return redirect('/dashboard/deposit');
      // Refresh status dari TristanPay bila masih pending.
      if (dep.status === 'pending' && dep.tp_id) {
        const p = await tp.getPayment(dep.tp_id).catch(() => null);
        if (p?.ok && ['paid', 'settled', 'success'].includes(p.status)) {
          await services.settleDeposit(dep.code);
          return redirect(`/dashboard/deposit/${dep.code}`);
        }
      }
      const qr = dep.qris_content ? await qrDataUrl(dep.qris_content) : null;
      return html(depositDetailPage({ user, deposit: dep, qr }), 200, [cookieHeader]);
    }

    // --- API keys ---
    if (path === '/dashboard/api' && method === 'GET') {
      const newKey = url.searchParams.get('key') || '';
      return html(apiKeysPage({ user, keys: apiKeysFor(user.id), newKey }), 200, [cookieHeader]);
    }
    if (path === '/dashboard/api' && method === 'POST') {
      const body = await readBody(req);
      if (!csrfOk({ ...req, body })) return redirectWith('/dashboard/api', { err: 'Sesi kedaluwarsa.' });
      if (apiKeysFor(user.id).filter((k) => k.status === 'active').length >= 4) {
        return redirectWith('/dashboard/api', { err: 'Maksimal 4 API key aktif per akun.' });
      }
      const key = createApiKey(user.id, String(body.label || '').trim());
      return redirectWith('/dashboard/api', { key });
    }
    const revoke = path.match(/^\/dashboard\/api\/(\d+)\/revoke$/);
    if (revoke && method === 'POST') {
      const body = await readBody(req);
      if (!csrfOk({ ...req, body })) return redirectWith('/dashboard/api', { err: 'Sesi kedaluwarsa.' });
      revokeApiKey(Number(revoke[1]), user.id);
      return redirectWith('/dashboard/api', { ok: 'API key dicabut.' });
    }

    // --- Wallet ---
    if (path === '/dashboard/wallet' && method === 'GET') {
      return html(walletPage({ user, ledger: services.ledgerFor(user.id, 200), deposits: services.userDeposits(user.id, 200), orders: services.userOrders(user.id, 300) }), 200, [cookieHeader]);
    }

    // --- Profile ---
    if (path === '/dashboard/profile' && method === 'GET') {
      return html(profilePage({ user }), 200, [cookieHeader]);
    }
    if (path === '/dashboard/profile' && method === 'POST') {
      const body = await readBody(req);
      if (!csrfOk({ ...req, body })) return redirectWith('/dashboard/profile', { err: 'Sesi kedaluwarsa.' });
      const name = String(body.name || '').trim();
      const phone = normalizePhone(body.phone);
      if (name.length < 2) return redirectWith('/dashboard/profile', { err: 'Nama minimal 2 karakter.' });
      if (phone && !/^62\d{8,14}$/.test(phone)) return redirectWith('/dashboard/profile', { err: 'Nomor WhatsApp tidak valid.' });
      if (phone && phone !== user.phone) {
        const dup = db.query('SELECT 1 FROM users WHERE phone = ? AND id != ?').get(phone, user.id);
        if (dup) return redirectWith('/dashboard/profile', { err: 'Nomor WhatsApp sudah dipakai akun lain.' });
      }
      db.query('UPDATE users SET name = ?, phone = ? WHERE id = ?').run(name, phone, user.id);
      return redirectWith('/dashboard/profile', { ok: 'Profil diperbarui.' });
    }
    if (path === '/dashboard/password' && method === 'POST') {
      const body = await readBody(req);
      if (!csrfOk({ ...req, body })) return redirectWith('/dashboard/profile', { err: 'Sesi kedaluwarsa.' });
      if (!(await verifyPassword(body.current, user.password_hash))) return redirectWith('/dashboard/profile', { err: 'Kata sandi saat ini salah.' });
      if (String(body.password || '').length < 6) return redirectWith('/dashboard/profile', { err: 'Kata sandi baru minimal 6 karakter.' });
      const hash = await hashPassword(body.password);
      db.query('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, user.id);
      revokeAllSessions(user.id);
      const newToken = createSession(user.id);
      return redirectWith('/dashboard/profile', { ok: 'Kata sandi diubah.' }, [
        setCookie('smm_session', newToken, { maxAge: CONFIG.sessionTtlDays * 86400 }),
      ]);
    }

    // ---------- Admin ----------
    if (path.startsWith('/admin')) {
      if (user.role !== 'admin') return redirect('/dashboard');
      if (path === '/admin' && method === 'GET') {
        const stats = {
          users: db.query('SELECT COUNT(*) n FROM users').get().n,
          orders: db.query('SELECT COUNT(*) n FROM orders').get().n,
          markupPct: Number(getSetting('default_markup_pct', String(CONFIG.economy.defaultMarkupPct))),
        };
        const users = db.query('SELECT * FROM users ORDER BY id DESC LIMIT 15').all();
        const orders = db.query('SELECT * FROM orders ORDER BY id DESC LIMIT 12').all();
        const deposits = db.query('SELECT * FROM deposits ORDER BY id DESC LIMIT 12').all();
        const svcCount = db.query('SELECT COUNT(*) n FROM services WHERE active = 1').get().n;
        let fypBalance = null, fypRaw = null;
        if (fyp.isEnabled()) { try { const b = await fyp.balance(); fypRaw = b?.balance != null ? Number(b.balance) : null; fypBalance = fypRaw != null ? `${fypRaw.toLocaleString('id-ID')} ${b.currency || ''}`.trim() : null; } catch {} }
        const tsc = turnstileConfig();
        const apiStats = {
          keys: db.query('SELECT COUNT(*) n FROM api_keys').get().n,
          active: db.query("SELECT COUNT(*) n FROM api_keys WHERE status = 'active'").get().n,
          calls: db.query('SELECT COUNT(*) n FROM api_logs').get().n,
        };
        const apiKeys = db.query(`SELECT k.*, u.email FROM api_keys k JOIN users u ON u.id = k.user_id ORDER BY k.id DESC LIMIT 12`).all();
        const turnstile = { enabled: tsc.required, siteKey: tsc.siteKey ? tsc.siteKey.slice(0, 8) + '…' : '', hasSecret: Boolean(tsc.secretKey) };
        return html(adminPage({ user, stats, users, orders, deposits, services: svcCount, lastSync: services.lastSyncAt(), fypBalance, fypRaw, apiStats, apiKeys, turnstile }), 200, [cookieHeader]);
      }
      if (path === '/admin/sync' && method === 'POST') {
        const body = await readBody(req);
        if (!csrfOk({ ...req, body })) return redirectWith('/admin', { err: 'Sesi kedaluwarsa.' });
        try { const r = await services.syncServices(); return redirectWith('/admin', { ok: `Sinkron selesai: ${r.added} baru, ${r.updated} diperbarui.` }); }
        catch (e) { return redirectWith('/admin', { err: `Sinkron gagal: ${e.message}` }); }
      }
      if (path === '/admin/turnstile' && method === 'POST') {
        const body = await readBody(req);
        if (!csrfOk({ ...req, body })) return redirectWith('/admin', { err: 'Sesi kedaluwarsa.' });
        const siteKey = String(body.site_key || '').trim();
        const secretInput = String(body.secret_key || '').trim();
        const existing = turnstileConfig();
        const secretKey = secretInput || existing.secretKey;
        setSetting('turnstile_site_key', siteKey);
        setSetting('turnstile_secret_key', secretKey);
        setSetting('turnstile_enabled', body.enabled === '1' ? '1' : '0');
        const okMsg = siteKey && secretKey && body.enabled === '1'
          ? 'Turnstile diaktifkan. Verifikasi keamanan kini berlaku di form login/daftar/lupa.'
          : 'Turnstile dinonaktifkan.';
        return redirectWith('/admin', { ok: okMsg });
      }
      if (path === '/admin/markup' && method === 'POST') {
        const body = await readBody(req);
        if (!csrfOk({ ...req, body })) return redirectWith('/admin', { err: 'Sesi kedaluwarsa.' });
        const pct = Math.max(0, Math.min(500, Number(body.pct) || 0));
        setSetting('default_markup_pct', String(pct));
        // Markup global berlaku ke seluruh layanan aktif.
        db.query('UPDATE services SET markup_pct = ?').run(pct);
        return redirectWith('/admin', { ok: `Markup global diset ${pct}%.` });
      }
      return redirect('/admin');
    }

    return redirect('/dashboard');
  }

  // ---------- Dev checkout simulator: hanya dengan flag eksplisit ----------
  if (path.startsWith('/dev/checkout/') && method === 'GET') {
    if (CONFIG.tp.apiKey || !CONFIG.devPayments) return new Response('Not found', { status: 404 });
    const code = decodeURIComponent(path.split('/').pop());
    const dep = services.depositByCode(code);
    if (!dep) return new Response('Deposit tidak ditemukan', { status: 404 });
    return html(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dev Checkout</title>
      <style>body{font-family:sans-serif;max-width:420px;margin:40px auto;padding:20px;text-align:center;background:#05070f;color:#e7ecff}
      .btn{display:inline-block;padding:12px 24px;background:linear-gradient(135deg,#22d3ee,#8b5cf6);color:#05070f;border-radius:10px;text-decoration:none;margin-top:16px;font-weight:700}</style></head>
      <body><h1>Mode Pengembangan</h1><p>TristanPay belum dikonfigurasi.</p>
      <p>Deposit: <strong>${esc(code)}</strong></p><p>Total: <strong>${rupiah(dep.total)}</strong></p>
      <a class="btn" href="/dev/pay/${esc(code)}">Simulasikan Lunas</a></body></html>`);
  }
  if (path.startsWith('/dev/pay/') && method === 'GET') {
    if (CONFIG.tp.apiKey || !CONFIG.devPayments) return new Response('Not found', { status: 404 });
    const code = decodeURIComponent(path.split('/').pop());
    const dep = services.depositByCode(code);
    if (dep) await services.settleDeposit(code);
    return redirect(`/dashboard/deposit/${code}`);
  }

  // ---------- 404 ----------
  return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>404</title>
    <style>body{font-family:system-ui;background:#05070f;color:#e7ecff;display:grid;place-items:center;height:100vh;text-align:center;margin:0}
    a{color:#22d3ee;font-weight:700} h1{font-size:72px;margin:0;background:linear-gradient(135deg,#22d3ee,#8b5cf6);-webkit-background-clip:text;-webkit-text-fill-color:transparent}</style></head>
    <body><div><h1>404</h1><p>Halaman tidak ditemukan.</p><a href="/">← Kembali ke beranda</a></div></body></html>`,
    { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
