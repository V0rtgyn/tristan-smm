// Uji CSPRNG token SMM (Fase 3.7): sesi, CSRF, dan API key wajib acak kuat,
// panjang tetap, dan tidak pernah berulang.
//   bun test/csprng.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-csprng-'));
process.env.DATA_DIR = dir;
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'rahasia-uji-csprng-smm-panjang';

const { db } = await import('../src/db.js');
const { createSession } = await import('../src/lib.js');
const { generateApiKey } = await import('../src/lib.js');

let failed = 0;
const ok = (cond, msg) => { if (!cond) failed++; console.log(`${cond ? '✓' : '✗'} ${msg}`); };

// User minimal untuk FK sesi.
db.query("INSERT INTO users (name, email, phone, password_hash, ref_code, created_at) VALUES ('Uji', 'uji@x.id', '628111', 'x', 'UJI001', ?)")
  .run(Date.now());
const userId = db.query("SELECT id FROM users WHERE email = 'uji@x.id'").get().id;

const sessions = new Set();
let sessionShape = true;
for (let i = 0; i < 300; i++) {
  const t = createSession(userId);
  sessions.add(t);
  if (!/^[0-9a-f]{64}$/.test(t)) sessionShape = false;
}
ok(sessions.size === 300, `300 token sesi unik (${sessions.size})`);
ok(sessionShape, 'token sesi 64 karakter hex');

const keys = new Set();
let keyShape = true;
for (let i = 0; i < 300; i++) {
  const k = generateApiKey();
  keys.add(k);
  if (!/^smm_[0-9a-f]{32}$/.test(k)) keyShape = false;
}
ok(keys.size === 300, `300 API key unik (${keys.size})`);
ok(keyShape, 'API key berpola smm_ + 32 hex');

// Token sesi tidak boleh tersimpan mentah: kolom token berisi hash SHA-256.
const row = db.query('SELECT token FROM sessions LIMIT 1').get();
ok(/^[0-9a-f]{64}$/.test(row.token) && !sessions.has(row.token), 'sesi disimpan sebagai hash, bukan token mentah');

// Enumerasi acak: distribusi hex tidak konstan (deteksi Math.random ber-seed).
const chars = new Set([...sessions].join(''));
ok(chars.size >= 14, `variasi karakter token (${chars.size} jenis)`);

fs.rmSync(dir, { recursive: true, force: true });
console.log(failed ? `\n${failed} uji gagal` : '\nSemua uji CSPRNG lulus');
process.exit(failed ? 1 : 0);
