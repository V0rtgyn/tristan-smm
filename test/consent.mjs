// Uji unit bukti persetujuan pendaftaran (T-LEG-05).
// Memastikan kolom aditif ada, nilai tersimpan, dan instalasi lama tetap aman.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'smm-consent-'));
process.env.DATA_DIR = tmp;
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'uji-consent-session-secret-panjang-0123456789';

const { db } = await import('../src/db.js');
const { createUser } = await import('../src/lib.js');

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

const cols = db.query('PRAGMA table_info(users)').all().map((c) => c.name);
for (const name of ['consent_privacy_version', 'consent_tos_version', 'consent_accepted_at', 'marketing_wa_consent', 'marketing_wa_consent_at']) {
  ok(cols.includes(name), `kolom ${name} tersedia`);
}

const a = await createUser({
  name: 'Uji Consent A', email: 'consent-a@uji.id', phone: '6281200000001', password: 'rahasia123',
  consentPrivacyVersion: '1.1', consentTosVersion: '1.1', consentAcceptedAt: 1700000000000,
});
ok(a.consent_privacy_version === '1.1' && a.consent_tos_version === '1.1', 'versi persetujuan utama tersimpan');
ok(a.consent_accepted_at === 1700000000000, 'waktu persetujuan utama tersimpan');
ok(a.marketing_wa_consent === 0 && a.marketing_wa_consent_at == null, 'opt-in pemasaran default 0 tanpa timestamp');

const b = await createUser({
  name: 'Uji Consent B', email: 'consent-b@uji.id', phone: '6281200000002', password: 'rahasia123',
  consentPrivacyVersion: '1.1', consentTosVersion: '1.1', consentAcceptedAt: 1700000000000,
  marketingWaConsent: 1,
});
ok(b.marketing_wa_consent === 1 && b.marketing_wa_consent_at > 0, 'opt-in pemasaran tersimpan + timestamp');

// Simulasi INSERT lama (tanpa kolom consent): default harus aman.
db.query(`INSERT INTO users (name, email, phone, password_hash, role, ref_code, status, created_at)
  VALUES ('User Lama', 'lama@uji.id', '', 'x', 'member', 'LAMA01', 'active', 1)`).run();
const old = db.query("SELECT * FROM users WHERE email='lama@uji.id'").get();
ok(old.consent_privacy_version == null && old.marketing_wa_consent === 0 && old.marketing_wa_consent_at == null, 'INSERT lama tetap berhasil dengan default aman');

console.log(`\n== HASIL: ${pass} lulus, ${fail} gagal ==`);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(fail ? 1 : 0);