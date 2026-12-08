import { CONFIG, esc, rupiah } from './lib.js';
import { page, nav, footer, ICONS, platformIcon } from './layout.js';
import { listServices, platformsWithCounts, publicStats, sellRate } from './services.js';

function fmtNum(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace('.0', '') + ' jt';
  if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + 'rb';
  return String(n);
}

function popularCards() {
  // Ambil layanan unggulan tiap platform (harga termurah, batas wajar).
  const platforms = ['instagram', 'tiktok', 'youtube', 'facebook'];
  const cards = platforms.map((p) => {
    const items = listServices({ platform: p }).slice(0, 1);
    const svc = items[0];
    const label = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', facebook: 'Facebook' }[p];
    if (!svc) {
      return `<div class="card feature"><div class="ic">${platformIcon(p)}</div>
        <h3>${label}</h3><p>Followers, likes, views & komentar.</p>
        <div class="divider"></div><div class="tiny muted">Harga menyesuaikan layanan</div></div>`;
    }
    const per1000 = sellRate(svc);
    return `<div class="card feature">
      <div class="ic">${platformIcon(p)}</div>
      <h3>${label}</h3>
      <p class="small muted" style="min-height:40px">${esc(svc.name).slice(0, 64)}</p>
      <div class="between" style="margin-top:14px">
        <div><div class="tiny muted">Mulai</div><div style="font-weight:800;font-size:19px" class="neon-text">${rupiah(per1000)}<span class="tiny muted" style="font-weight:500"> /1rb</span></div></div>
        <a class="btn btn-ghost btn-sm" href="/register">Order ${ICONS.arrow}</a>
      </div>
    </div>`;
  });
  return cards.join('');
}

function categoryChips() {
  return platformsWithCounts().map((p) =>
    `<div class="card card-pad-sm feature" style="padding:16px;text-align:center">
      <div style="font-size:24px;margin-bottom:8px">${platformIcon(p.key)}</div>
      <div style="font-weight:700;font-size:14px">${esc(p.label)}</div>
      <div class="tiny muted">${p.count} layanan</div>
    </div>`).join('');
}

export function landingPage(user) {
  const stats = publicStats();
  const body = `
${nav(user)}
<section class="hero">
  <div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div>
  <div class="wrap hero-grid">
    <div class="fade-up">
      <span class="eyebrow">Panel SMM #1 Indonesia</span>
      <h1>Naikkan <span class="neon-text">Engagement</span> Sosial Media Anda Secara Instan</h1>
      <p class="lead">${esc(CONFIG.brand)} membantu Anda menambah followers, likes, views, komentar, dan engagement untuk Instagram, TikTok, YouTube, Shopee, dan platform lainnya. Proses otomatis 24/7, harga terjangkau, pembayaran QRIS instan.</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="/register">Mulai Gratis ${ICONS.arrow}</a>
        <a class="btn btn-ghost btn-lg" href="/#layanan">Lihat Layanan</a>
      </div>
      <div class="hero-trust">
        <div class="t"><b class="tnum">${fmtNum(stats.users)}</b><span>Pengguna terdaftar</span></div>
        <div class="t"><b class="tnum">${fmtNum(stats.orders)}</b><span>Pesanan selesai</span></div>
        <div class="t"><b class="tnum">${stats.services}</b><span>Layanan tersedia</span></div>
        <div class="t"><b class="tnum">${fmtNum(stats.processed)}</b><span>Total engagement</span></div>
      </div>
    </div>
    <div class="hero-visual fade-up">
      <div class="float-card glow">
        <div class="between" style="margin-bottom:16px">
          <div class="row"><span style="font-size:20px">◉</span><b>Instagram Followers</b></div>
          <span class="badge completed">Selesai</span>
        </div>
        <div class="between small muted" style="margin-bottom:8px"><span>Progres pengiriman</span><span>100%</span></div>
        <div style="height:9px;border-radius:6px;background:rgba(255,255,255,.06);overflow:hidden">
          <div style="height:100%;width:100%;background:var(--grad);box-shadow:0 0 18px rgba(34,211,238,.8)"></div>
        </div>
        <div class="grid grid-3" style="margin-top:18px;gap:10px">
          <div><div class="tiny muted">Jumlah</div><b class="tnum">5.000</b></div>
          <div><div class="tiny muted">Awal</div><b class="tnum">1.240</b></div>
          <div><div class="tiny muted">Sekarang</div><b class="tnum neon-text">6.240</b></div>
        </div>
      </div>
      <div class="float-card">
        <div class="between">
          <div class="row"><span style="font-size:18px">♪</span><b>TikTok Views</b></div>
          <span class="badge processing">Diproses</span>
        </div>
        <div class="between small muted" style="margin:12px 0 8px"><span>Estimasi selesai</span><span>~ 8 menit</span></div>
        <div style="height:9px;border-radius:6px;background:rgba(255,255,255,.06);overflow:hidden">
          <div style="height:100%;width:74%;background:linear-gradient(90deg,#22d3ee,#8b5cf6);box-shadow:0 0 18px rgba(139,92,246,.8)"></div>
        </div>
      </div>
    </div>
  </div>
</section>

<section class="section" id="layanan">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">Semua Platform</span>
      <h2>Layanan Lengkap untuk <span class="neon-text">Setiap Platform</span></h2>
      <p class="lead">${stats.services} layanan aktif untuk membantu pertumbuhan sosial media Anda di satu panel.</p>
    </div>
    <div class="grid grid-4" style="margin-bottom:34px">${categoryChips()}</div>
    <div class="grid grid-4">${popularCards()}</div>
  </div>
</section>

<section class="section" style="padding-top:20px">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">Kenapa ${esc(CONFIG.brand.replace('Tristan ', ''))}</span>
      <h2>Dibangun untuk <span class="neon-text">Hasil Nyata</span></h2>
    </div>
    <div class="grid grid-3">
      <div class="card feature"><div class="ic">⚡</div><h3>Proses Otomatis Cepat</h3><p>Pesanan dikirim otomatis ke penyedia dan diproses 24/7 tanpa perlu login ke akun sosial media Anda.</p></div>
      <div class="card feature"><div class="ic">◈</div><h3>Pembayaran QRIS Instan</h3><p>Deposit saldo dengan QRIS yang diproses instan. Saldo langsung masuk setelah pembayaran terkonfirmasi.</p></div>
      <div class="card feature"><div class="ic">▤</div><h3>Monitoring Real-time</h3><p>Pantau status, sisa, dan progres setiap pesanan langsung dari dashboard yang rapi.</p></div>
      <div class="card feature"><div class="ic">✆</div><h3>Notifikasi WhatsApp</h3><p>Dapatkan notifikasi otomatis via WhatsApp saat deposit masuk dan pesanan selesai.</p></div>
      <div class="card feature"><div class="ic">♻</div><h3>Garansi Refill</h3><p>Layanan dengan refill memberikan garansi pengisian ulang bila jumlah menurun.</p></div>
      <div class="card feature"><div class="ic">🔒</div><h3>Aman & Terpercaya</h3><p>Kami tidak pernah meminta password akun Anda. Semua pesanan hanya butuh link atau username.</p></div>
    </div>
  </div>
</section>

<section class="section" id="cara">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">Cara Kerja</span>
      <h2>Mulai dalam <span class="neon-text">4 Langkah Mudah</span></h2>
      <p class="lead">Dari daftar hingga pesanan berjalan, semuanya kurang dari 5 menit.</p>
    </div>
    <div class="grid grid-2" style="gap:22px">
      <div class="card step"><div class="num">1</div><div><h3>Daftar & Verifikasi</h3><p>Buat akun gratis dengan email dan nomor WhatsApp. Verifikasi lewat kode OTP yang dikirim ke WhatsApp Anda.</p></div></div>
      <div class="card step"><div class="num">2</div><div><h3>Deposit Saldo</h3><p>Isi saldo lewat QRIS. Pembayaran terkonfirmasi otomatis dan saldo langsung masuk ke akun.</p></div></div>
      <div class="card step"><div class="num">3</div><div><h3>Pilih & Pesan</h3><p>Pilih layanan Instagram, TikTok, YouTube, atau lainnya. Masukkan link dan jumlah yang diinginkan.</p></div></div>
      <div class="card step"><div class="num">4</div><div><h3>Pantau Hasil</h3><p>Lihat progres pesanan secara real-time. Notifikasi WhatsApp otomatis saat pesanan selesai.</p></div></div>
    </div>
  </div>
</section>

<section class="section" id="harga">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">Harga Transparan</span>
      <h2>Bayar Sesuai <span class="neon-text">Kebutuhan</span></h2>
      <p class="lead">Tanpa biaya langganan. Harga per layanan sudah tertera jelas, mulai dari harga terjangkau per 1.000.</p>
    </div>
    <div class="grid grid-3">
      <div class="card price-card"><h3>Pemula</h3><div class="amount neon-text">Gratis</div><p class="muted small">Cocok untuk mencoba</p>
        <ul><li>Daftar akun gratis</li><li>Akses semua layanan</li><li>Deposit mulai ${rupiah(CONFIG.economy.minDeposit)}</li><li>Notifikasi WhatsApp</li><li>Support standar</li></ul>
        <a class="btn btn-ghost btn-block" href="/register">Mulai Sekarang</a></div>
      <div class="card price-card pop"><span class="tag">Terpopuler</span><h3>Kreator</h3><div class="amount neon-text">Hemat</div><p class="muted small">Untuk creator & UMKM</p>
        <ul><li>Semua fitur Pemula</li><li>Progres real-time</li><li>Garansi refill layanan tertentu</li><li>Riwayat transaksi lengkap</li><li>Support WhatsApp</li></ul>
        <a class="btn btn-primary btn-block" href="/register">Daftar Gratis</a></div>
      <div class="card price-card"><h3>Agency</h3><div class="amount neon-text">Skala</div><p class="muted small">Kelola banyak akun klien</p>
        <ul><li>Semua fitur Kreator</li><li>Order dalam jumlah besar</li><li>Kelola banyak pesanan</li><li>Prioritas support</li><li>API akses (segera)</li></ul>
        <a class="btn btn-ghost btn-block" href="/register">Hubungi Kami</a></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">Testimoni</span>
      <h2>Dipercaya <span class="neon-text">Ribuan Pengguna</span></h2>
    </div>
    <div class="grid grid-3">
      ${[
        ['Raka Pratama', '@raka.prt', 'Order Instagram views langsung masuk dan progresnya kelihatan jelas di dashboard. Alurnya simpel: deposit, pilih layanan, submit link, beres.'],
        ['Nadya Salsabila', '@nadya.slb', 'Metode pembayaran QRIS lengkap dan konfirmasi depositnya cepat. Buat yang baru pertama pakai SMM panel, ini paling gampang dipahami.'],
        ['Fajar Hidayat', '@fajarhdyt', 'Saya pakai untuk TikTok engagement saat launching konten. Enak karena tinggal pantau status order tanpa harus chat admin.'],
        ['Dina Aulia', '@dinaaulia.id', 'Layanan YouTube views-nya konsisten, dan ada info detail di setiap layanan (min/max, speed). Jadi bisa pilih sesuai kebutuhan.'],
        ['Rizky Mahendra', '@rizky.mhd', 'Harganya masuk akal untuk kebutuhan campaign. UI-nya rapi, nggak bikin bingung, dan responsnya cepat.'],
        ['Sarah Putri', '@sarahputri.co', 'Sebagai agency, saya butuh panel yang stabil. Enak karena order history jelas dan gampang tracking banyak pesanan sekaligus.'],
      ].map(([n, h, q]) => `<div class="card quote"><div style="color:#fbbf24;font-size:14px;margin-bottom:10px">★★★★★</div><p>"${esc(q)}"</p><div class="who"><span class="av">${esc(n[0])}</span><div><b>${esc(n)}</b><span>${esc(h)}</span></div></div></div>`).join('')}
    </div>
  </div>
</section>

<section class="section" id="faq">
  <div class="wrap-narrow">
    <div class="section-head center">
      <span class="eyebrow">FAQ</span>
      <h2>Pertanyaan <span class="neon-text">Umum</span></h2>
    </div>
    <div class="faq">
      <details open><summary>Apa itu ${esc(CONFIG.brand)}?</summary><p>${esc(CONFIG.brand)} adalah panel Social Media Marketing (SMM) yang membantu menambah followers, likes, views, komentar, dan engagement akun sosial media secara otomatis melalui dashboard, tanpa perlu login ke akun sosial media Anda.</p></details>
      <details><summary>Bagaimana cara kerjanya?</summary><p>Daftar akun, isi saldo lewat QRIS, pilih layanan, masukkan link atau username sesuai instruksi, lalu kirim pesanan. Sistem memproses pesanan otomatis 24/7 dan progres dapat dipantau di menu Pesanan.</p></details>
      <details><summary>Apakah layanan aman untuk akun saya?</summary><p>Kami tidak pernah meminta password akun Anda. Semua pesanan diproses hanya menggunakan link atau username. Namun seperti layanan SMM pada umumnya, penggunaan tetap memiliki risiko yang perlu dipahami.</p></details>
      <details><summary>Metode pembayaran apa saja yang tersedia?</summary><p>Kami mendukung pembayaran QRIS melalui TristanPay yang dapat dibayar dari berbagai bank dan e-wallet (Dana, OVO, GoPay, ShopeePay, dan lainnya). Deposit diproses otomatis.</p></details>
      <details><summary>Berapa lama pesanan diproses?</summary><p>Estimasi waktu berbeda untuk setiap layanan. Beberapa layanan bersifat instant, sebagian lagi membutuhkan beberapa jam. Selalu cek bagian min/max dan deskripsi layanan sebelum memesan.</p></details>
      <details><summary>Apa itu layanan refill?</summary><p>Layanan refill memberikan garansi pengisian ulang jika jumlah followers/likes turun dalam periode tertentu. Layanan non-refill tidak memiliki garansi ketika terjadi penurunan.</p></details>
      <details><summary>Apakah ada notifikasi otomatis?</summary><p>Ya. Anda akan menerima notifikasi WhatsApp saat deposit berhasil dan saat pesanan selesai atau gagal. Pastikan nomor WhatsApp Anda aktif saat mendaftar.</p></details>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="cta-band">
      <span class="eyebrow">Siap Naik Level?</span>
      <h2 style="margin-top:16px">Tingkatkan <span class="neon-text">Social Proof</span> Hari Ini</h2>
      <p class="lead" style="max-width:560px;margin:0 auto 26px">Bergabung dengan ribuan kreator dan bisnis yang menggunakan ${esc(CONFIG.brand)} untuk pertumbuhan sosial media yang konsisten.</p>
      <a class="btn btn-primary btn-lg" href="/register">Daftar Gratis Sekarang ${ICONS.arrow}</a>
    </div>
  </div>
</section>
${footer()}`;

  return page({ title: 'Panel SMM Indonesia', body });
}
