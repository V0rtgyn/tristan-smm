/* Teks status PSE netral — TIDAK dirender di halaman SMM.
   Verdict legal K51b: nomor TDPSE root hanya berlaku untuk
   "Portal & Direktori Ekosistem Tristan", bukan Tristan SMM. Modul ini
   disiapkan untuk masa depan bila TDPSE per-SE terbit; sampai saat itu jangan
   mengimpor PSE_BADGE_HTML ke halaman mana pun. */

export const PSE_BADGE_TEXT =
  'PT Tristan Digital Teknologi · Portal & Direktori Ekosistem Tristan terdaftar sebagai PSE Lingkup Privat (Kementerian Komunikasi dan Digital).';

export const PSE_BADGE_HTML = `<div class="pse-strip"><div class="pse-badge" role="note" aria-label="${PSE_BADGE_TEXT}">
  <span class="pb-text"><b>${PSE_BADGE_TEXT}</b></span>
</div></div>`;

export const PSE_BADGE_CSS = `
.pse-strip{padding:16px 16px 24px;display:flex;justify-content:center}
.pse-badge{display:flex;align-items:center;gap:16px;flex-wrap:wrap;max-width:820px;padding:14px 18px;border:1px solid #e2e6ef;border-radius:16px;background:#fff}
.pse-badge .pb-text{display:flex;flex-direction:column;gap:3px;min-width:0}
.pse-badge .pb-text b{font-size:.8rem;font-weight:700;line-height:1.4;color:#1f2733}
[data-theme="dark"] .pse-badge{border-color:rgba(255,255,255,.14);background:rgba(255,255,255,.05)}
[data-theme="dark"] .pse-badge .pb-text b{color:#e6ecfb}
`;