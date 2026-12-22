// Uji unit modul badge PSE (aditif, disamakan dengan runtime CT155/CT161).
// Memastikan nomor TDPSE, atribusi Komdigi, dan aset logo yang dirujuk ada.
import fs from 'node:fs';
import path from 'node:path';
import { PSE_BADGE_CSS, PSE_BADGE_HTML } from '../src/pse-badge.js';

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

ok(PSE_BADGE_HTML.includes('Penyelenggara Sistem Elektronik'), 'teks status PSE ada');
ok(PSE_BADGE_HTML.includes('031820.01/DJAI.PSE/12/2026'), 'nomor TDPSE tercantum');
ok(PSE_BADGE_HTML.includes('09 Desember 2026'), 'tanggal pendaftaran tercantum');
ok(PSE_BADGE_HTML.includes('src="/logo-pse.png"'), 'badge merujuk /logo-pse.png');
ok(PSE_BADGE_HTML.includes('role="note"') && PSE_BADGE_HTML.includes('aria-label='), 'markup aksesibel');
ok(PSE_BADGE_CSS.includes('.pse-badge') && PSE_BADGE_CSS.includes('[data-theme="dark"]'), 'CSS badge + mode gelap ada');

const logoPse = path.join(import.meta.dir, '..', 'public', 'logo-pse.png');
const logoKomdigi = path.join(import.meta.dir, '..', 'public', 'logo-komdigi.png');
ok(fs.existsSync(logoPse) && fs.statSync(logoPse).size > 1000, 'public/logo-pse.png tersedia di repo');
ok(fs.existsSync(logoKomdigi) && fs.statSync(logoKomdigi).size > 1000, 'public/logo-komdigi.png tersedia di repo');

console.log(`\n== HASIL: ${pass} lulus, ${fail} gagal ==`);
process.exit(fail ? 1 : 0);
