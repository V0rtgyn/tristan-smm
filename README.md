# Tristan SMM

Panel **Social Media Marketing (SMM)** modern dengan tema **dark neon glow**, dibangun
dengan **Bun** dan di-deploy di Proxmox (CT 161) melalui **Cloudflare Tunnel**.

- Produksi: <https://smm.tristan.center>
- Merek: **Tristan SMM** — Social Media Marketing Panel
- Katalog & eksekusi order: **FYP SMM Panel** (`https://fyp.id`)
- Pembayaran: **TristanPay** (QRIS)
- Notifikasi & OTP: **Tristan WhatsApp Gateway**

## Fitur

### Landing page
- Hero neon glow, statistik live (pengguna, pesanan, layanan), kartu platform & layanan unggulan
- Cara kerja, keunggulan, paket harga, testimoni, FAQ, dan CTA
- Responsif (mobile-first), animasi halus, latar grid neon + orb gradient

### Akun & keamanan
- Registrasi dengan verifikasi **OTP WhatsApp** (kode 6 digit, kedaluwarsa 5 menit, anti-spam 60 detik)
- Reset kata sandi via OTP WhatsApp
- Sesi httpOnly di SQLite, CSRF double-submit, Turnstile opsional (fail-open bila belum diisi)
- Peran `admin` dan `member`
- **Cloudflare Turnstile** dapat diaktifkan/dimatikan dari Admin Panel tanpa restart:
  widget muncul di form login, daftar, dan lupa sandi; verifikasi di sisi server memakai
  `siteverify` dan menolak token kosong. Konfigurasi lewat `.env` atau Admin → Turnstile.

### API publik & dokumentasi
- **REST API v1** (`/api/v1/*`) dan **API v2** format panel SMM klasik (`POST /api/v2`, field `key` + `action`)
- Autentikasi `X-Api-Key: smm_…` atau `Authorization: Bearer smm_…`; key disimpan sebagai HMAC di database
- Endpoint: profil, saldo, daftar/detail layanan, buat pesanan, status & refill, pembatalan + refund, deposit QRIS, riwayat deposit, sinkron & statistik (admin)
- Rate limit per key (default 60 permintaan/menit) dengan header `X-RateLimit-*`, log permintaan, CORS terbuka
- Halaman dokumentasi interaktif di **`/docs/api`** (contoh curl, kode status, tabel endpoint)
- Pengelolaan API key mandiri di **Dashboard → API & Integrasi** (maks. 4 key aktif, cabut kapan saja)

### Dashboard pengguna
- Ringkasan saldo, pesanan aktif/selesai, total belanja, mutasi saldo
- Katalog **498 layanan FYP** yang dikelompokkan per platform & kategori, lengkap pencarian
- Form pesanan dengan validasi min/max dan perhitungan harga real-time
- Riwayat pesanan + detail progres (start count, sisa, status), ajukan **refill**
- Deposit QRIS via **TristanPay** (QR ditampilkan langsung, status menyegarkan otomatis)
- Dompet & riwayat mutasi, profil, ganti kata sandi

### Admin panel
- Statistik pengguna/pesanan/layanan, **saldo FYP** live
- Sinkronisasi katalog FYP on-demand (juga otomatis tiap 6 jam)
- Pengaturan **markup global** (%)
- Daftar pengguna, pesanan, dan deposit terbaru

### Integrasi latar (job)
- **Polling status pesanan** ke FYP tiap 60 detik; refund otomatis saat gagal/batal
- **Polling status deposit** ke TristanPay tiap 45 detik (fallback webhook)
- **Sinkron katalog** tiap 6 jam
- Notifikasi WhatsApp: OTP, selamat datang, deposit masuk, pesanan dibuat/selesai/gagal

## Stack

- Bun 1.4 + `Bun.serve` + `bun:sqlite`
- HTML server-rendered dengan design system CSS neon glow (tanpa framework frontend)
- `qrcode` untuk render QRIS

## Struktur

```
src/
  index.js          bootstrap + job latar
  server.js         router & handler
  lib.js            konfigurasi, sesi, OTP, ledger, CSRF, HMAC, Turnstile
  db.js             skema SQLite
  services.js       katalog, order, deposit, polling, statistik
  fyp.js            klien FYP API v2
  tristanpay.js     klien TristanPay Merchant API
  wa.js             klien WhatsApp + template pesan
  theme.js          CSS dark neon glow
  layout.js         layout, nav, sidebar, badge
  landing.js        landing page
  auth-pages.js     login/daftar/lupa sandi
  pages.js          halaman dashboard & admin
  api.js            API publik v1 (REST) + v2 (panel klasik), rate limit, log
  api-pages.js      dokumentasi /docs/api + pengelolaan API key
  seed.js           admin + katalog demo (bila FYP nonaktif)
scripts/
  provision-tunnel.mjs   buat tunnel + DNS smm.tristan.center
test/
  smoke.mjs / auth-flow.mjs / csrf-flow.mjs / integration.mjs / order-flow.mjs / webhook.mjs
deploy/
  smm.service
deploy.sh            kirim ke CT 161 + restart + health check
```

## Konfigurasi

Salin `.env.example` menjadi `.env`. Variabel penting:

| Variabel | Keterangan |
| --- | --- |
| `PUBLIC_BASE_URL` | `https://smm.tristan.center` (wajib https di produksi) |
| `SESSION_SECRET` | Rahasia sesi ≥ 32 karakter |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Akun admin awal |
| `FYP_API_KEY` | API key FYP (Account → API) |
| `DEFAULT_MARKUP_PCT` | Markup harga jual di atas modal FYP (%) |
| `TRISTANPAY_API_KEY` / `TRISTANPAY_WEBHOOK_SECRET` | Kredensial merchant TristanPay |
| `WAGATEWAY_BASE_URL` / `WAGATEWAY_DEVICE_TOKEN` | Gateway WhatsApp + token perangkat |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Opsional |

## Menjalankan lokal

```bash
bun install
bun run dev          # http://localhost:3000
```

Saat `FYP_API_KEY` kosong, panel memakai katalog demo dan order tidak dikirim ke FYP.
Saat `TRISTANPAY_API_KEY` kosong, deposit memakai halaman checkout simulator `/dev/checkout`.

## Harga

Harga modal FYP adalah IDR per 1.000 unit. Harga jual dihitung:

```
harga per 1.000 = round(rate × (1 + markup%))
total          = max(ceil(harga per 1.000 × qty / 1000), MIN_ORDER_TOTAL)
```

Markup default 30% dan dapat diubah dari Admin → Markup global.

## Webhook TristanPay

`POST /webhook/tristanpay` — verifikasi `X-TristanPay-Signature` = HMAC-SHA256(raw body, webhook secret).
Event `payment.paid`/`payment.settled`/`payment.success` melunasi deposit secara idempoten.
Event `expired`/`failed`/`refunded` menandai deposit gagal.

## Deploy

```bash
./deploy.sh
```

Skrip mengirim kode ke CT 161 (`10.0.32.87`), memasang dependensi, dan me-restart
`smm.service`. Tunnel `cloudflared-smm` meneruskan `https://smm.tristan.center` → `http://10.0.32.87:3000`.

DNS internal `smm.tristan.center` juga didaftarkan di PowerDNS CT 102 (zone `tristan.center`)
agar CT lain (TristanPay/TristanPay gateway) bisa me-resolve callback webhook.

## CI

GitHub Actions: `.github/workflows/ci.yml` (push `main`/`feat/orchestration`,
pull request ke `main`, dan manual).

- **test** — Bun `1.4.5`, `bun install --frozen-lockfile`, uji CSPRNG, start server
  test, smoke test halaman inti, signature webhook/WA, dan `bun audit --audit-level=high`.
- **security** — gitleaks (blocking) + Semgrep OSS `--config=auto` (SARIF artifact).
- Allowlist gitleaks hanya untuk fixture uji dan contoh env (`.gitleaks.toml`).