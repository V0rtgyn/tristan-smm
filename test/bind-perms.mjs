// Uji B-30 (audit B-01/P-01): start dengan env HOST kosong harus bind ke
// 127.0.0.1 (bukan 0.0.0.0) dan DB SQLite baru wajib mode 600 + data dir 700.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'tristan-smm-b30-'));
const dataDir = path.join(tmpRoot, 'data');
const port = await freePort();

// Env minimal: HOST sengaja tidak disetel agar fallback kode yang diuji.
const env = {
  PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin',
  HOME: tmpRoot,
  NODE_ENV: 'test',
  PORT: String(port),
  DATA_DIR: dataDir,
  ADMIN_EMAIL: 'admin@tristan.center',
  ADMIN_NAME: 'Admin SMM',
  ADMIN_PASSWORD: 'ci-admin-password-2026',
  SERVICE_SYNC: '0',
};

const child = spawn(process.execPath, ['src/index.js'], {
  cwd: ROOT,
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
});
let stdout = '';
let stderr = '';
child.stdout.on('data', (d) => { stdout += d; });
child.stderr.on('data', (d) => { stderr += d; });

async function waitForHealth(timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) return false;
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`);
      if (r.ok) return true;
    } catch { /* belum siap */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

try {
  console.log('== Boot dengan HOST kosong (B-30) ==');
  const healthy = await waitForHealth();
  ok(healthy, 'server start dan /health 200 lewat 127.0.0.1');
  if (!healthy) {
    console.log('--- stdout ---\n' + stdout);
    console.log('--- stderr ---\n' + stderr);
  }
  const bindLine = stdout.split('\n').find((l) => l.includes('berjalan di http://'));
  ok(Boolean(bindLine && bindLine.includes(`http://127.0.0.1:${port}`)),
    `log bind menunjukkan 127.0.0.1 (${bindLine ? bindLine.trim() : 'tidak ada'})`);
  ok(!/http:\/\/0\.0\.0\.0:/.test(stdout), 'tidak bind ke 0.0.0.0');

  const health = await fetch(`http://127.0.0.1:${port}/health`).then((r) => r.json()).catch(() => null);
  ok(health?.ok === true, 'health ok=true');

  console.log('== Izin berkas DB (B-30/P-01) ==');
  const dirMode = fs.existsSync(dataDir) ? fs.statSync(dataDir).mode & 0o777 : null;
  ok(dirMode === 0o700, `direktori data mode 700 (${dirMode === null ? 'tidak ada' : dirMode.toString(8)})`);
  for (const suffix of ['', '-wal', '-shm']) {
    const file = path.join(dataDir, `smm.db${suffix}`);
    const exists = fs.existsSync(file);
    const mode = exists ? fs.statSync(file).mode & 0o777 : null;
    ok(exists && mode === 0o600, `smm.db${suffix} ada dan mode 600 (${exists ? mode.toString(8) : 'tidak ada'})`);
  }
} finally {
  child.kill('SIGTERM');
  await new Promise((resolve) => {
    const t = setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* sudah mati */ } resolve(); }, 3000);
    child.once('exit', () => { clearTimeout(t); resolve(); });
  });
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}

console.log(`\n== HASIL bind-perms SMM: ${pass} lulus, ${fail} gagal ==`);
process.exit(fail ? 1 : 0);
