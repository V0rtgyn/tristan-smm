// Uji unit modul badge PSE (K51b: netral tanpa nomor root; modul tidak dirender).
// Memastikan modul tidak memuat nomor TDPSE root dan aset logo tetap tersedia.
import fs from 'node:fs';
import path from 'node:path';
import { PSE_BADGE_CSS, PSE_BADGE_HTML, PSE_BADGE_TEXT } from '../src/pse-badge.js';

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

ok(PSE_BADGE_HTML.includes('Portal & Direktori Ekosistem Tristan'), 'menyebut nama SE yang terdaftar');
ok(PSE_BADGE_HTML.includes('PSE Lingkup Privat'), 'menyebut status PSE Lingkup Privat');
ok(PSE_BADGE_HTML === PSE_BADGE_HTML.replace(/031820/g, ''), 'tidak memuat nomor TDPSE root');
ok(!PSE_BADGE_HTML.includes('Tristan SMM terdaftar'), 'tidak mengklaim SMM terdaftar');
ok(PSE_BADGE_HTML.includes(PSE_BADGE_TEXT), 'teks netral sesuai PSE_BADGE_TEXT');
ok(PSE_BADGE_HTML.includes('role="note"') && PSE_BADGE_HTML.includes('aria-label='), 'markup aksesibel');
ok(!PSE_BADGE_HTML.includes('logo-pse.png'), 'tidak merujuk logo bernomor');
ok(PSE_BADGE_CSS.includes('.pse-badge') && PSE_BADGE_CSS.includes('[data-theme="dark"]'), 'CSS badge + mode gelap ada');

const logoPse = path.join(import.meta.dir, '..', 'public', 'logo-pse.png');
const logoKomdigi = path.join(import.meta.dir, '..', 'public', 'logo-komdigi.png');
ok(fs.existsSync(logoPse) && fs.statSync(logoPse).size > 1000, 'public/logo-pse.png tersedia di repo');
ok(fs.existsSync(logoKomdigi) && fs.statSync(logoKomdigi).size > 1000, 'public/logo-komdigi.png tersedia di repo');

console.log(`\n== HASIL: ${pass} lulus, ${fail} gagal ==`);
process.exit(fail ? 1 : 0);