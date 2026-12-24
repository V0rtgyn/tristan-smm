import { Database } from 'bun:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomInt, randomBytes } from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR || './data';
// Batasi permission file DB/WAL/SHM ke 600 (hanya pemilik) dan direktori data
// ke 700 — berkas berisi hash password, token sesi, API key, dan catatan
// transaksi. Tanpa ini, SQLite membuat file dengan mode 644 (world-readable).
// Kegagalan chmod (mis. filesystem tanpa dukungan izin) tidak menggagalkan start.
process.umask(0o077);
fs.mkdirSync(path.join(DATA_DIR), { recursive: true, mode: 0o700 });
try { fs.chmodSync(DATA_DIR, 0o700); } catch { /* mungkin sudah benar */ }
const DB_PATH = path.join(DATA_DIR, 'smm.db');
export const db = new Database(DB_PATH, { create: true });

function hardenDbPermissions() {
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.chmodSync(DB_PATH + suffix, 0o600); } catch { /* file mungkin belum ada */ }
  }
}
hardenDbPermissions();

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member',
  status TEXT NOT NULL DEFAULT 'active',
  balance INTEGER NOT NULL DEFAULT 0,
  ref_code TEXT NOT NULL UNIQUE,
  parent_id INTEGER REFERENCES users(id),
  created_at INTEGER NOT NULL,
  consent_privacy_version TEXT,
  consent_tos_version TEXT,
  consent_accepted_at INTEGER,
  marketing_wa_consent INTEGER NOT NULL DEFAULT 0,
  marketing_wa_consent_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_users_parent ON users(parent_id);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS otps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  code TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'register',
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otps_phone ON otps(phone, purpose);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fyp_id INTEGER NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'Default',
  category TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'other',
  rate REAL NOT NULL DEFAULT 0,
  markup_pct REAL NOT NULL DEFAULT 30,
  min INTEGER NOT NULL DEFAULT 0,
  max INTEGER NOT NULL DEFAULT 0,
  refill INTEGER NOT NULL DEFAULT 0,
  cancel INTEGER NOT NULL DEFAULT 0,
  dripfeed INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_services_platform ON services(platform, active);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  service_name TEXT NOT NULL DEFAULT '',
  fyp_order_id TEXT,
  refill_id TEXT,
  link TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  cost INTEGER NOT NULL DEFAULT 0,
  price INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  start_count INTEGER NOT NULL DEFAULT 0,
  remains INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  refunded INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

CREATE TABLE IF NOT EXISTS deposits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  amount INTEGER NOT NULL,
  fee INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  tp_id TEXT,
  qris_content TEXT,
  checkout_url TEXT,
  expires_at INTEGER,
  created_at INTEGER NOT NULL,
  paid_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_deposits_user ON deposits(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_deposits_status ON deposits(status);

CREATE TABLE IF NOT EXISTS ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  ref TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON ledger(user_id, created_at);
-- Ledger append-only: koreksi harus lewat entri baru, bukan mengubah/menghapus.
CREATE TRIGGER IF NOT EXISTS ledger_append_only_update BEFORE UPDATE ON ledger
BEGIN SELECT RAISE(ABORT, 'ledger append-only: UPDATE ditolak'); END;
CREATE TRIGGER IF NOT EXISTS ledger_append_only_delete BEFORE DELETE ON ledger
BEGIN SELECT RAISE(ABORT, 'ledger append-only: DELETE ditolak'); END;

CREATE TABLE IF NOT EXISTS webhook_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL DEFAULT '',
  ref TEXT NOT NULL DEFAULT '',
  ok INTEGER NOT NULL DEFAULT 0,
  detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  payload_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS api_keys (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT '',
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL DEFAULT '',
  last_used_at INTEGER,
  requests INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_id);

CREATE TABLE IF NOT EXISTS api_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  api_key_id INTEGER,
  user_id INTEGER,
  action TEXT NOT NULL DEFAULT '',
  ip TEXT NOT NULL DEFAULT '',
  ok INTEGER NOT NULL DEFAULT 1,
  detail TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_api_logs_key ON api_logs(api_key_id, created_at);
`);

// WAL/SHM dibuat oleh PRAGMA journal_mode=WAL dan transaksi skema; chmod ulang
// setelah file ada agar permission 600 benar-benar berlaku.
hardenDbPermissions();

// Migrasi aditif: bukti persetujuan pendaftaran (T-LEG-05).
try {
  const ucols = db.query('PRAGMA table_info(users)').all().map(c => c.name);
  const consentCols = [
    ['consent_privacy_version', 'TEXT'],
    ['consent_tos_version', 'TEXT'],
    ['consent_accepted_at', 'INTEGER'],
    ['marketing_wa_consent', 'INTEGER NOT NULL DEFAULT 0'],
    ['marketing_wa_consent_at', 'INTEGER'],
  ];
  for (const [name, def] of consentCols) {
    if (!ucols.includes(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${def}`);
  }
} catch {}

export const now = () => Date.now();
export const num = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

export function getSetting(key, def = '') {
  const row = db.query('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : def;
}
export function setSetting(key, value) {
  db.query(`INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(String(key), String(value));
}

export function refCode(seed = '') {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const base = String(seed).replace(/[^a-z0-9]/gi, '').toUpperCase();
  for (let i = 0; i < 3 && base.length; i++) out += base[i] || '';
  while (out.length < 6) out += alphabet[randomInt(alphabet.length)];
  // Pastikan unik
  let candidate = out;
  let tries = 0;
  while (db.query('SELECT 1 FROM users WHERE ref_code = ?').get(candidate) && tries++ < 20) {
    candidate = out.slice(0, 4) + alphabet[randomInt(alphabet.length)]
      + alphabet[randomInt(alphabet.length)];
  }
  return candidate;
}

export function orderCode() {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rand = randomBytes(4).toString('hex').slice(0, 5).toUpperCase();
  return `SMM-${ymd}-${rand}`;
}

// Migrasi sekali: token sesi lama (plaintext) diganti hash SHA-256.
if (!db.query("SELECT value FROM settings WHERE key = 'sessions_hashed_v1'").get()) {
  const rows = db.query('SELECT token FROM sessions').all();
  for (const r of rows) {
    const h = createHash('sha256').update(String(r.token)).digest('hex');
    db.query('UPDATE sessions SET token = ? WHERE token = ?').run(h, r.token);
  }
  db.query("INSERT INTO settings (key, value) VALUES ('sessions_hashed_v1', '1')").run();
}

export function rateLimit(key, max, windowMs) {
  const t = Date.now();
  const row = db.query(`
    INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
    ON CONFLICT(key) DO UPDATE SET
      count = CASE WHEN window_start <= ? THEN 1 ELSE count + 1 END,
      window_start = CASE WHEN window_start <= ? THEN ? ELSE window_start END
    RETURNING window_start, count`).get(key, t, t - windowMs, t - windowMs, t);
  if (row.count === 1 && Math.random() < 0.01) {
    db.query('DELETE FROM rate_limits WHERE window_start < ?').run(t - 24 * 3600_000);
  }
  const reset = row.window_start + windowMs;
  return { allowed: row.count <= max, remaining: Math.max(0, max - row.count), retryAfter: Math.max(0, Math.ceil((reset - t) / 1000)), reset };
}

/** Klaim event webhook; false bila sudah pernah diproses (replay). */
export function claimWebhookEvent(eventId, provider, payloadHash) {
  const res = db.query(
    `INSERT INTO webhook_events (event_id, provider, received_at, payload_hash)
     VALUES (?, ?, ?, ?) ON CONFLICT(event_id) DO NOTHING`,
  ).run(String(eventId), String(provider), Date.now(), String(payloadHash));
  if (Math.random() < 0.01) {
    db.query('DELETE FROM webhook_events WHERE received_at < ?').run(Date.now() - 7 * 86400_000);
  }
  return res.changes === 1;
}

export function releaseWebhookEvent(eventId) {
  db.query('DELETE FROM webhook_events WHERE event_id = ?').run(String(eventId));
}
