/**
 * Pemeriksaan konfigurasi keamanan saat start — Fase 0.3.
 *
 * Modul ini murni (tanpa I/O dan tanpa impor database) supaya gampang diuji
 * sebagai unit test dan tidak menimbulkan efek samping saat diimpor.
 *
 * Aturan (checklist `REFACTOR_PLAN.md` §0.3):
 * - `SESSION_SECRET` minimal 32 byte di produksi (fail-closed).
 * - `ADMIN_PASSWORD` minimal 32 byte UTF-8 di produksi (fail-closed), bukan
 *   `admin123`/kosong. Password produksi yang sudah ada dan lebih pendek tidak
 *   dipaksa rotasi mendadak: `ADMIN_PASSWORD_ALLOW_SHORT=1` menurunkannya
 *   menjadi `[ALERT]` yang keras dan sementara (hapus flag setelah rotasi).
 * - `TRISTANPAY_API_KEY` wajib terisi di produksi (fail-closed); kosong berarti
 *   pembayaran TristanPay senyap nonaktif. Di non-produksi hanya `[ALERT]`.
 * - Di luar produksi tidak ada yang fail-closed (dev/test tetap jalan).
 */

export const ADMIN_PASSWORD_MIN_BYTES = 32;
export const SESSION_SECRET_MIN_BYTES = 32;
export const DEFAULT_ADMIN_PASSWORD = 'admin123';

/** Apakah NODE_ENV menandakan produksi. */
export const isProductionEnv = (env = process.env) => (env.NODE_ENV || 'development') === 'production';

/**
 * Evaluasi konfigurasi keamanan tanpa melempar error.
 * @param {Record<string, string | undefined>} env
 * @param {{ isProd?: boolean }} [opts]
 * @returns {{ fatal: string[], warnings: string[] }}
 */
export function evaluateConfigSecurity(env = process.env, { isProd = isProductionEnv(env) } = {}) {
  const fatal = [];
  const warnings = [];

  const sessionSecret = env.SESSION_SECRET || '';
  if (isProd && sessionSecret.length < SESSION_SECRET_MIN_BYTES) {
    fatal.push(`SESSION_SECRET wajib diisi minimal ${SESSION_SECRET_MIN_BYTES} byte acak.`);
  }

  const adminPassword = env.ADMIN_PASSWORD || '';
  const adminPasswordBytes = Buffer.byteLength(adminPassword, 'utf8');
  const allowShort = env.ADMIN_PASSWORD_ALLOW_SHORT === '1';
  if (!adminPassword || adminPassword === DEFAULT_ADMIN_PASSWORD) {
    if (isProd) {
      fatal.push('ADMIN_PASSWORD wajib diisi dengan sandi kuat (bukan "admin123").');
    }
  } else if (adminPasswordBytes < ADMIN_PASSWORD_MIN_BYTES) {
    const detail = `ADMIN_PASSWORD hanya ${adminPasswordBytes} byte (standar minimal `
      + `${ADMIN_PASSWORD_MIN_BYTES} byte).`;
    if (isProd && !allowShort) {
      fatal.push(`${detail} Perbarui ADMIN_PASSWORD lalu reset hash admin, atau set `
        + 'ADMIN_PASSWORD_ALLOW_SHORT=1 sementara bila rotasi belum memungkinkan.');
    } else if (isProd) {
      warnings.push(`[ALERT] ${detail} ADMIN_PASSWORD_ALLOW_SHORT=1 aktif — segera rotasi lalu hapus flag.`);
    } else {
      warnings.push(`[ALERT] ${detail} Non-produksi: tidak fail-closed.`);
    }
  }

  const apiKey = String(env.TRISTANPAY_API_KEY || '').trim();
  if (!apiKey) {
    const msg = 'TRISTANPAY_API_KEY kosong: pembuatan & verifikasi pembayaran TristanPay akan gagal.';
    if (isProd) fatal.push(msg);
    else warnings.push(`[ALERT] ${msg}`);
  }

  return { fatal, warnings };
}

/**
 * Panggil saat start. Mencetak `[ALERT]` untuk semua peringatan lalu melempar
 * error bila ada pelanggaran fatal (produksi).
 * @param {Record<string, string | undefined>} [env]
 * @param {{ isProd?: boolean, log?: Pick<Console, 'warn'> }} [opts]
 * @returns {{ warnings: string[] }}
 */
export function assertSecureConfig(env = process.env, { isProd = isProductionEnv(env), log = console } = {}) {
  const { fatal, warnings } = evaluateConfigSecurity(env, { isProd });
  for (const warning of warnings) log.warn(warning);
  if (fatal.length) throw new Error(`Konfigurasi tidak aman: ${fatal.join(' ')}`);
  return { warnings };
}
