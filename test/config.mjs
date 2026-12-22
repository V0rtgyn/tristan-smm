// Uji unit pemeriksaan konfigurasi keamanan (Fase 0.3): ambang password 32 byte,
// kompatibilitas non-produksi, dan peringatan/fail-closed TRISTANPAY_API_KEY.
// Jalankan: bun test/config.mjs (tanpa server, tanpa database).
import {
  ADMIN_PASSWORD_MIN_BYTES,
  assertSecureConfig,
  evaluateConfigSecurity,
} from '../src/config-security.js';

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) {
    pass++;
    console.log('  ✓', msg);
  } else {
    fail++;
    console.log('  ✗ FAIL:', msg);
  }
};

const SECRET64 = 's'.repeat(64);
const PASSWORD32 = 'p'.repeat(32);
const API_KEY = 'k'.repeat(56);

const base = {
  NODE_ENV: 'production',
  SESSION_SECRET: SECRET64,
  ADMIN_PASSWORD: PASSWORD32,
  TRISTANPAY_API_KEY: API_KEY,
};

const evalWith = (overrides, opts) => evaluateConfigSecurity({ ...base, ...overrides }, opts);
const mentions = (list, needle) => list.some((m) => m.toLowerCase().includes(needle.toLowerCase()));

console.log('== Baseline produksi ==');
let r = evalWith({});
ok(r.fatal.length === 0, 'konfigurasi lengkap tidak fatal');
ok(r.warnings.length === 0, 'konfigurasi lengkap tanpa peringatan');
ok(ADMIN_PASSWORD_MIN_BYTES === 32, `ambang password = 32 byte (${ADMIN_PASSWORD_MIN_BYTES})`);

console.log('== Password produksi < 32 byte ==');
r = evalWith({ ADMIN_PASSWORD: 'p'.repeat(22) });
ok(r.fatal.length === 1, 'password 22 byte ditolak di produksi');
ok(mentions(r.fatal, '22 byte') && mentions(r.fatal, '32 byte'), 'pesan galat menyebut jumlah byte dan ambang');
ok(mentions(r.fatal, 'ADMIN_PASSWORD_ALLOW_SHORT'), 'pesan galat menyebut jalur kompatibilitas sementara');

console.log('== Kompatibilitas sementara (ADMIN_PASSWORD_ALLOW_SHORT=1) ==');
r = evalWith({ ADMIN_PASSWORD: 'p'.repeat(22), ADMIN_PASSWORD_ALLOW_SHORT: '1' });
ok(r.fatal.length === 0, 'tidak fail-closed saat flag kompatibilitas aktif');
ok(r.warnings.length === 1 && r.warnings[0].startsWith('[ALERT]'), 'peringatan [ALERT] tetap dicetak');
ok(mentions(r.warnings, 'segera rotasi'), 'peringatan meminta rotasi');

console.log('== Password default / kosong ==');
r = evalWith({ ADMIN_PASSWORD: 'admin123' });
ok(r.fatal.length === 1 && mentions(r.fatal, 'admin123'), 'admin123 ditolak');
r = evalWith({ ADMIN_PASSWORD: '' });
ok(r.fatal.length === 1, 'password kosong ditolak di produksi');

console.log('== Byte UTF-8, bukan jumlah karakter ==');
r = evalWith({ ADMIN_PASSWORD: 'é'.repeat(16) });
ok(r.fatal.length === 0, '16 karakter multibyte = 32 byte diterima');
r = evalWith({ ADMIN_PASSWORD: 'é'.repeat(15) + 'a' });
ok(r.fatal.length === 1 && mentions(r.fatal, '31 byte'), '31 byte ditolak (dihitung per byte)');

console.log('== TRISTANPAY_API_KEY ==');
r = evalWith({ TRISTANPAY_API_KEY: '' });
ok(r.fatal.length === 1 && mentions(r.fatal, 'TRISTANPAY_API_KEY'), 'API key kosong fatal di produksi');
r = evalWith({ TRISTANPAY_API_KEY: '   ' });
ok(r.fatal.length === 1, 'API key hanya spasi dianggap kosong');
r = evaluateConfigSecurity({ NODE_ENV: 'test', SESSION_SECRET: SECRET64, ADMIN_PASSWORD: 'p'.repeat(22) });
ok(r.fatal.length === 0, 'non-produksi tidak fail-closed');
ok(r.warnings.length === 2 && r.warnings.every((m) => m.startsWith('[ALERT]')), 'non-produksi tetap memberi [ALERT]');
ok(mentions(r.warnings, 'TRISTANPAY_API_KEY'), 'API key kosong diperingatkan di non-produksi');

console.log('== SESSION_SECRET ==');
r = evalWith({ SESSION_SECRET: 'x'.repeat(31) });
ok(r.fatal.length === 1 && mentions(r.fatal, 'SESSION_SECRET'), 'SESSION_SECRET < 32 byte fatal di produksi');

console.log('== assertSecureConfig ==');
const warner = {
  messages: [],
  warn(msg) { this.messages.push(msg); },
};
let threw = null;
try {
  assertSecureConfig({ ...base, ADMIN_PASSWORD: 'p'.repeat(22) }, { log: warner });
} catch (err) {
  threw = err;
}
ok(threw instanceof Error && mentions([threw.message], '32 byte'), 'assertSecureConfig melempar error di produksi');
warner.messages = [];
assertSecureConfig({ NODE_ENV: 'development', ADMIN_PASSWORD: 'pendek' }, { log: warner });
ok(warner.messages.length === 2, 'assertSecureConfig mencetak 2 [ALERT] di dev (password + API key)');
ok(warner.messages.every((m) => m.startsWith('[ALERT]')), 'semua pesan dev diawali [ALERT]');
let devThrew = false;
try {
  assertSecureConfig({ NODE_ENV: 'development', ADMIN_PASSWORD: 'pendek' }, { log: warner });
} catch {
  devThrew = true;
}
ok(!devThrew, 'assertSecureConfig tidak melempar di dev');

console.log(`\n== HASIL: ${pass} lulus, ${fail} gagal ==`);
process.exit(fail ? 1 : 0);
