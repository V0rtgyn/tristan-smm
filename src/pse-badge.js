/* Badge status PSE — logo resmi PSE + Komdigi (berkas /logo-pse.png).
   Dipakai di footer seluruh halaman (termasuk halaman login).
   Nomor TDPSE: 031820.01/DJAI.PSE/12/2026 (09 Desember 2026). */

const TEKS =
  'Terdaftar sebagai Penyelenggara Sistem Elektronik (PSE) Lingkup Privat di Kementerian Komunikasi dan Digital Republik Indonesia';
const NOMOR = '031820.01/DJAI.PSE/12/2026';
const TANGGAL = '09 Desember 2026';

export const PSE_BADGE_HTML = `<div class="pse-strip"><div class="pse-badge" role="note" aria-label="${TEKS}">
  <span class="pb-logos"><img class="pb-logo" src="/logo-pse.png" alt="Logo PSE Lingkup Privat dan Komdigi Republik Indonesia" width="1051" height="316" loading="lazy" decoding="async"></span>
  <span class="pb-text"><b>${TEKS}</b><span>No. TDPSE ${NOMOR} &middot; ${TANGGAL}</span></span>
</div></div>`;

export const PSE_BADGE_CSS = `
.pse-strip{padding:16px 16px 24px;display:flex;justify-content:center}
.pse-badge{display:flex;align-items:center;gap:16px;flex-wrap:wrap;max-width:820px;padding:14px 18px;border:1px solid #e2e6ef;border-radius:16px;background:#fff}
.pse-badge .pb-logos{display:inline-flex;align-items:center;flex:none;background:#fff;border-radius:12px;padding:6px 9px}
.pse-badge .pb-logo{height:50px;width:auto;max-width:205px;display:block;object-fit:contain}
.pse-badge .pb-text{display:flex;flex-direction:column;gap:3px;min-width:0}
.pse-badge .pb-text b{font-size:.8rem;font-weight:700;line-height:1.4;color:#1f2733}
.pse-badge .pb-text span{font-size:.72rem;color:#5b6478;overflow-wrap:anywhere}
[data-theme="dark"] .pse-badge{border-color:rgba(255,255,255,.14);background:rgba(255,255,255,.05)}
[data-theme="dark"] .pse-badge .pb-text b{color:#e6ecfb}
[data-theme="dark"] .pse-badge .pb-text span{color:#93a0bd}
`;