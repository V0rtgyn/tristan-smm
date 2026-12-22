// Uji unit header keamanan (K51 / F-K50-04): direktif CSP inti, penambahan
// header tanpa menimpa header rute, redirect, dan respons tanpa body.
// Jalankan: bun test/security-headers.mjs (tanpa server/database).
import {
  CONTENT_SECURITY_POLICY,
  SECURITY_HEADERS,
  applySecurityHeaders,
} from '../src/security-headers.js';

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) { pass++; console.log('  ✓', msg); }
  else { fail++; console.log('  ✗ FAIL:', msg); }
};

const csp = CONTENT_SECURITY_POLICY;
for (const directive of [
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
]) ok(csp.includes(directive), `CSP memuat ${directive}`);
ok(!csp.includes("'unsafe-eval'"), 'CSP tanpa unsafe-eval');
ok(!/(^|[\s;])\*([\s;]|$)/.test(csp), 'CSP tanpa wildcard *');
{
  // K51c: direktif harus persis, bukan sekadar substring.
  const directives = csp.split(';').map((d) => d.trim());
  ok(directives.includes("object-src 'none'"), "object-src ditutup total ('none')");
  ok(directives.includes("worker-src 'self'"), "worker-src hanya origin sendiri (tanpa blob:/wildcard)");
}

console.log('== Header nilai tetap ==');
ok(SECURITY_HEADERS['X-Frame-Options'] === 'DENY', 'X-Frame-Options DENY');
ok(SECURITY_HEADERS['X-Content-Type-Options'] === 'nosniff', 'X-Content-Type-Options nosniff');
ok(SECURITY_HEADERS['Referrer-Policy'] === 'strict-origin-when-cross-origin', 'Referrer-Policy ketat');
ok(SECURITY_HEADERS['Permissions-Policy'] === 'camera=(), microphone=(), geolocation=()', 'Permissions-Policy menutup kamera/mikrofon/lokasi');

console.log('== Penambahan header ==');
{
  const res = applySecurityHeaders(new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } }));
  ok(res.headers.get('content-type') === 'application/json', 'Content-Type rute tidak ditimpa');
  ok(res.headers.get('x-frame-options') === 'DENY', 'X-Frame-Options ditambahkan');
  ok(res.headers.get('content-security-policy') === csp, 'CSP ditambahkan');
  ok((await res.text()).includes('"ok":true'), 'body dipertahankan');
}
{
  const custom = "default-src 'none'";
  const res = applySecurityHeaders(new Response('x', { headers: { 'Content-Security-Policy': custom, 'Cache-Control': 'public, max-age=60' } }));
  ok(res.headers.get('content-security-policy') === custom, 'CSP khusus rute tidak ditimpa');
  ok(res.headers.get('cache-control') === 'public, max-age=60', 'Cache-Control rute tidak ditimpa');
  ok(res.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'header lain tetap ditambahkan');
}
{
  const res = applySecurityHeaders(new Response(null, { status: 302, headers: { Location: '/login' } }));
  ok(res.status === 302 && res.headers.get('location') === '/login', 'redirect mempertahankan status + Location');
  ok(res.headers.get('x-frame-options') === 'DENY', 'header keamanan ada pada redirect');
}
{
  // K51c: wrapper tidak boleh menggabungkan/menghapus multiple Set-Cookie.
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', Location: '/dashboard' });
  h.append('Set-Cookie', 'sesi_uji=abc123; Path=/; HttpOnly; SameSite=Lax');
  h.append('Set-Cookie', 'csrf_uji=def456; Path=/; SameSite=Lax');
  const res = applySecurityHeaders(new Response(null, { status: 302, headers: h }));
  const cookies = res.headers.getSetCookie();
  ok(res.status === 302 && res.headers.get('location') === '/dashboard', 'multi-header: status + Location dipertahankan');
  ok(res.headers.get('content-type') === 'text/html; charset=utf-8', 'multi-header: Content-Type dipertahankan');
  ok(cookies.length === 2 && cookies[0].startsWith('sesi_uji=') && cookies[1].startsWith('csrf_uji='),
    'multi-header: dua Set-Cookie tetap terpisah');
  ok(res.headers.get('x-frame-options') === 'DENY', 'multi-header: header keamanan ditambahkan');
}
{
  const res = applySecurityHeaders(new Response(null, { status: 204 }));
  ok(res.status === 204 && res.body === null, 'status 204 tetap tanpa body');
  ok(res.headers.get('x-content-type-options') === 'nosniff', 'header keamanan ada pada 204');
}

console.log(`\n== HASIL: ${pass} lulus, ${fail} gagal ==`);
process.exit(fail ? 1 : 0);
