/* Header keamanan respons HTTP (K51 / F-K50-04).
 *
 * Dipasang pada wrapper `Bun.serve` di src/index.js agar berlaku untuk semua
 * respons (HTML, API, aset, redirect). Nilai CSP disesuaikan dengan aset yang
 * benar-benar dipakai halaman:
 *   - script & style inline: layout memakai <script>/<style> inline (THEME_CSS,
 *     APP_JS, handler onclick) -> 'unsafe-inline';
 *   - Cloudflare Turnstile: script/frame/connect ke challenges.cloudflare.com;
 *   - Google Fonts: stylesheet fonts.googleapis.com & berkas font fonts.gstatic.com;
 *   - QR code dirender sebagai data: URL -> img-src data:.
 * K51c: object-src ditutup total (tidak ada <object>/<embed>) dan worker dibatasi
 * ke origin sendiri (tidak ada Worker/SharedWorker di template).
 * Tidak memakai 'unsafe-eval' maupun wildcard.
 */

const CSP = [
  "default-src 'self'",
  "img-src 'self' data: blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  'frame-src https://challenges.cloudflare.com',
  "connect-src 'self' https://challenges.cloudflare.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "base-uri 'self'",
  "object-src 'none'",
  "worker-src 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export const CONTENT_SECURITY_POLICY = CSP;

export const SECURITY_HEADERS = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': CSP,
};

// Status yang dilarang membawa body oleh spec fetch/Response.
const NULL_BODY_STATUS = new Set([101, 204, 205, 304]);

/**
 * Salin respons lalu tambahkan header keamanan yang belum ada.
 * Header yang sudah diset rute (mis. Content-Type, Cache-Control, CSP khusus)
 * tidak ditimpa agar respons biner/redirect tetap benar.
 */
export function applySecurityHeaders(res) {
  const headers = new Headers(res.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  const body = NULL_BODY_STATUS.has(res.status) ? null : res.body;
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
}
