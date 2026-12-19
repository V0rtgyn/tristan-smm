import { CONFIG, esc, rupiah, dt } from './lib.js';
import { dashShell, statusBadge, platformIcon, ICONS, STATUS_LABEL_ID } from './layout.js';
import { platformLabel } from './fyp.js';

const fmtQty = (n) => Number(n || 0).toLocaleString('id-ID');

export function dashboardHome({ user, orders, deposits, ledger, stats }) {
  const recentOrders = orders.slice(0, 6);
  const content = `
    ${stats.balance < CONFIG.economy.minDeposit ? `<div class="alert info">Saldo Anda masih kecil. <a href="/dashboard/deposit" style="color:var(--neon-cyan);font-weight:700">Deposit sekarang</a> untuk mulai memesan.</div>` : ''}
    <div class="grid grid-4" style="margin-bottom:24px">
      <div class="card stat"><div class="k">Saldo</div><div class="v neon tnum">${rupiah(user.balance)}</div>
        <a class="btn btn-soft btn-sm" style="margin-top:12px" href="/dashboard/deposit">+ Top Up</a></div>
      <div class="card stat"><div class="k">Pesanan Aktif</div><div class="v tnum" style="color:var(--info)">${stats.activeOrders}</div>
        <div class="tiny muted" style="margin-top:8px">Sedang diproses</div></div>
      <div class="card stat"><div class="k">Pesanan Selesai</div><div class="v tnum" style="color:var(--success)">${stats.completedOrders}</div>
        <div class="tiny muted" style="margin-top:8px">Sepanjang waktu</div></div>
      <div class="card stat"><div class="k">Total Belanja</div><div class="v tnum">${rupiah(stats.spent)}</div>
        <div class="tiny muted" style="margin-top:8px">Dari order</div></div>
    </div>

    <div class="grid-split">
      <div>
        <div class="card">
          <div class="section-title">Pesanan Terbaru</div>
          ${recentOrders.length ? `<div class="table-wrap"><table class="table">
            <thead><tr><th>Kode</th><th>Layanan</th><th>Jumlah</th><th>Status</th><th>Tanggal</th></tr></thead>
            <tbody>${recentOrders.map(o => `<tr>
              <td><a href="/dashboard/order/${esc(o.code)}" class="mono" style="color:var(--neon-cyan)">${esc(o.code)}</a></td>
              <td><div style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(o.service_name)}</div>
                <div class="tiny muted">${platformIcon(o.platform)} ${platformLabel(o.platform)}</div></td>
              <td class="tnum">${fmtQty(o.quantity)}</td>
              <td>${statusBadge(o.status)}</td>
              <td class="tiny muted">${dt(o.created_at)}</td>
            </tr>`).join('')}</tbody></table></div>`
            : `<div class="empty"><div class="ic">▤</div>Belum ada pesanan.<br><a class="btn btn-primary btn-sm" style="margin-top:14px" href="/dashboard/services">Buat Pesanan Pertama</a></div>`}
          ${recentOrders.length ? `<div style="margin-top:16px"><a class="btn btn-ghost btn-sm" href="/dashboard/orders">Lihat semua pesanan ${ICONS.arrow}</a></div>` : ''}
        </div>
        <div class="card" style="margin-top:20px">
          <div class="section-title">Mutasi Saldo Terakhir</div>
          ${ledger.length ? `<div class="table-wrap"><table class="table">
            <thead><tr><th>Keterangan</th><th>Jumlah</th><th>Saldo</th><th>Waktu</th></tr></thead>
            <tbody>${ledger.slice(0, 5).map(l => `<tr>
              <td>${esc(l.note || l.kind)}</td>
              <td class="tnum" style="color:${l.amount >= 0 ? 'var(--success)' : 'var(--danger)'}">${l.amount >= 0 ? '+' : ''}${rupiah(l.amount)}</td>
              <td class="tnum muted">${rupiah(l.balance_after)}</td>
              <td class="tiny muted">${dt(l.created_at)}</td>
            </tr>`).join('')}</tbody></table></div>`
            : `<div class="empty"><div class="ic">▣</div>Belum ada mutasi saldo.</div>`}
        </div>
      </div>
      <div>
        <div class="card glow" style="background:var(--grad-soft)">
          <div style="font-size:13px;color:var(--ink-2);font-weight:600">Butuh saldo lebih?</div>
          <div style="font-size:22px;font-weight:800;margin:6px 0 4px">Deposit QRIS Instan</div>
          <p class="small muted" style="margin-bottom:16px">Bayar dengan QRIS dari bank atau e-wallet apa pun. Saldo masuk otomatis.</p>
          <a class="btn btn-primary btn-block" href="/dashboard/deposit">Deposit Sekarang</a>
        </div>
        <div class="card" style="margin-top:20px">
          <div class="section-title">Deposit Terakhir</div>
          ${deposits.length ? deposits.slice(0, 4).map(d => `<div class="between" style="padding:10px 0;border-bottom:1px solid var(--line)">
            <div><div class="small tnum" style="font-weight:600">${rupiah(d.amount)}</div><div class="tiny muted">${dt(d.created_at)}</div></div>
            ${statusBadge(d.status)}</div>`).join('') : `<div class="empty" style="padding:24px">Belum ada deposit.</div>`}
        </div>
        <div class="card" style="margin-top:20px">
          <div class="section-title">Pintasan</div>
          <a class="side-link" href="/dashboard/services">${ICONS.services} Pesan Layanan</a>
          <a class="side-link" href="/dashboard/orders">${ICONS.orders} Riwayat Pesanan</a>
          <a class="side-link" href="/dashboard/wallet">${ICONS.wallet} Dompet & Riwayat</a>
        </div>
      </div>
    </div>`;
  return dashShell({ user, active: 'home', title: `Halo, ${user.name.split(' ')[0]} 👋`, subtitle: 'Ringkasan akun dan aktivitas Anda', content });
}

export function servicesPage({ user, services, platforms, platform, q }) {
  const groups = {};
  for (const s of services) {
    const key = s.category || 'Lainnya';
    (groups[key] ||= []).push(s);
  }
  const platformTabs = `<div class="pill-row" style="margin-bottom:20px">
    <a class="chip ${!platform || platform === 'all' ? 'active' : ''}" href="/dashboard/services">Semua</a>
    ${platforms.map(p => `<a class="chip ${platform === p.key ? 'active' : ''}" href="/dashboard/services?platform=${p.key}">${platformIcon(p.key)} ${esc(p.label)} (${p.count})</a>`).join('')}
  </div>`;
  const categoryCards = Object.keys(groups).sort().map(cat => {
    const rows = groups[cat];
    return `<div class="card" style="margin-bottom:16px">
      <div class="between" style="margin-bottom:14px">
        <h3 style="font-size:16px">${esc(cat)}</h3>
        <span class="badge neutral">${rows.length} layanan</span>
      </div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Layanan</th><th>Harga /1rb</th><th>Min</th><th>Max</th><th>Refill</th><th></th></tr></thead>
        <tbody>${rows.map(s => `<tr>
          <td><div style="max-width:340px">${esc(s.name)}</div>
            <div class="tiny muted">${s.type}${s.dripfeed ? ' · dripfeed' : ''}</div></td>
          <td class="tnum" style="font-weight:700;color:var(--neon-cyan)">${rupiah(Math.round(s.rate * (1 + s.markup_pct / 100)))}</td>
          <td class="tnum">${fmtQty(s.min)}</td>
          <td class="tnum">${s.max ? fmtQty(s.max) : '∞'}</td>
          <td>${s.refill ? '<span class="badge completed">Ya</span>' : '<span class="badge neutral">Tidak</span>'}</td>
          <td><a class="btn btn-primary btn-sm" href="/dashboard/order/new?service=${s.id}">Pesan</a></td>
        </tr>`).join('')}</tbody></table></div>
    </div>`;
  }).join('');

  const content = `
    <form method="get" action="/dashboard/services" class="row" style="margin-bottom:18px;gap:10px;max-width:460px">
      ${platform ? `<input type="hidden" name="platform" value="${esc(platform)}">` : ''}
      <input class="input" name="q" value="${esc(q || '')}" placeholder="Cari layanan..." style="flex:1">
      <button class="btn btn-ghost" type="submit">${ICONS.search} Cari</button>
    </form>
    ${platformTabs}
    ${Object.keys(groups).length ? categoryCards : `<div class="card empty"><div class="ic">❖</div>Tidak ada layanan yang cocok. Coba kata kunci lain.</div>`}`;
  return dashShell({ user, active: 'services', title: 'Katalog Layanan', subtitle: 'Pilih layanan lalu masukkan link dan jumlah', content });
}

export function orderNewPage({ user, service }) {
  const sellRate = Math.round(service.rate * (1 + service.markup_pct / 100));
  const content = `
    <a class="btn btn-ghost btn-sm" href="/dashboard/services" style="margin-bottom:18px">← Kembali ke layanan</a>
    <div class="grid-form">
      <div class="card">
        <h3 style="margin-bottom:4px">${esc(service.name)}</h3>
        <p class="small muted" style="margin-bottom:18px">${esc(service.category)} · ${service.type}</p>
        <form method="post" action="/dashboard/order/new" id="orderForm">
          <input type="hidden" name="service" value="${service.id}">
          <div class="field"><label>Link / Username Target</label>
            <input name="link" required placeholder="https://instagram.com/username atau link postingan">
            <span class="hint">Masukkan link profil atau postingan sesuai jenis layanan.</span></div>
          <div class="field"><label>Jumlah</label>
            <input name="quantity" id="qty" type="number" required min="${service.min}" max="${service.max || 999999999}"
              value="${service.min}" oninput="calc()">
            <span class="hint">Min ${fmtQty(service.min)}${service.max ? ` · Max ${fmtQty(service.max)}` : ''}</span></div>
          <div class="between" style="padding:14px;border:1px solid var(--line);border-radius:12px;margin:6px 0 18px;background:rgba(5,9,20,.5)">
            <div><div class="tiny muted">Total biaya</div><div style="font-size:24px;font-weight:800" class="neon-text tnum" id="total">${rupiah(service.min * sellRate / 1000 < CONFIG.economy.minOrderTotal ? CONFIG.economy.minOrderTotal : Math.ceil(service.min * sellRate / 1000))}</div></div>
            <div style="text-align:right"><div class="tiny muted">Saldo Anda</div><div class="tnum" style="font-weight:700">${rupiah(user.balance)}</div></div>
          </div>
          <button class="btn btn-primary btn-lg btn-block" type="submit">Buat Pesanan</button>
        </form>
      </div>
      <div>
        <div class="card">
          <div class="section-title">Detail Layanan</div>
          <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Harga per 1.000</span><b class="tnum">${rupiah(sellRate)}</b></div>
          <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Jumlah minimal</span><b class="tnum">${fmtQty(service.min)}</b></div>
          <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Jumlah maksimal</span><b class="tnum">${service.max ? fmtQty(service.max) : 'Tidak terbatas'}</b></div>
          <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Garansi refill</span><b>${service.refill ? 'Ya' : 'Tidak'}</b></div>
          <div class="between" style="padding:9px 0"><span class="muted small">Bisa dibatalkan</span><b>${service.cancel ? 'Ya' : 'Tidak'}</b></div>
        </div>
        <div class="card" style="margin-top:20px">
          <div class="section-title">Penting</div>
          <ul style="list-style:none;display:flex;flex-direction:column;gap:9px">
            <li class="small muted">Pastikan akun target tidak dalam mode privat.</li>
            <li class="small muted">Jangan ubah username saat pesanan berjalan.</li>
            <li class="small muted">Proses bisa bertahap sesuai kecepatan layanan.</li>
            <li class="small muted">Saldo otomatis dikembalikan bila pesanan gagal.</li>
          </ul>
        </div>
      </div>
    </div>`;
  const script = `
const rate=${sellRate},minTotal=${CONFIG.economy.minOrderTotal};
function calc(){
  const q=Number(document.getElementById('qty').value||0);
  const total=Math.max(Math.ceil(rate*q/1000),minTotal);
  document.getElementById('total').textContent='Rp'+total.toLocaleString('id-ID');
}`;
  return dashShell({ user, active: 'services', title: 'Buat Pesanan', subtitle: 'Masukkan detail pesanan Anda', content, script });
}

export function ordersPage({ user, orders, status = 'all' }) {
  const tabs = [['all', 'Semua'], ['processing', 'Diproses'], ['completed', 'Selesai'], ['pending', 'Menunggu'], ['failed', 'Gagal']];
  const content = `
    <div class="pill-row" style="margin-bottom:18px">
      ${tabs.map(([k, l]) => `<a class="chip ${status === k ? 'active' : ''}" href="/dashboard/orders${k === 'all' ? '' : '?status=' + k}">${l}</a>`).join('')}
    </div>
    <div class="card">
      ${orders.length ? `<div class="table-wrap"><table class="table">
        <thead><tr><th>Kode</th><th>Layanan</th><th>Link</th><th>Jumlah</th><th>Harga</th><th>Status</th><th>Tanggal</th></tr></thead>
        <tbody>${orders.map(o => `<tr>
          <td><a href="/dashboard/order/${esc(o.code)}" class="mono" style="color:var(--neon-cyan)">${esc(o.code)}</a></td>
          <td><div style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(o.service_name)}</div>
            <div class="tiny muted">${platformIcon(o.platform)} ${platformLabel(o.platform)}</div></td>
          <td><div style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" class="tiny muted">${esc(o.link)}</div></td>
          <td class="tnum">${fmtQty(o.quantity)}</td>
          <td class="tnum">${rupiah(o.price)}</td>
          <td>${statusBadge(o.status)}</td>
          <td class="tiny muted">${dt(o.created_at)}</td>
        </tr>`).join('')}</tbody></table></div>` : `<div class="empty"><div class="ic">▤</div>Belum ada pesanan di kategori ini.</div>`}
    </div>`;
  return dashShell({ user, active: 'orders', title: 'Pesanan Saya', subtitle: 'Pantau semua pesanan dan progresnya', content });
}

export function orderDetailPage({ user, order, category, platform }) {
  const content = `
    <a class="btn btn-ghost btn-sm" href="/dashboard/orders" style="margin-bottom:18px">← Semua pesanan</a>
    <div class="grid-detail">
      <div class="card">
        <div class="between" style="margin-bottom:18px">
          <div><div class="mono muted small">${esc(order.code)}</div><h3 style="margin-top:4px">${esc(order.service_name)}</h3></div>
          ${statusBadge(order.status)}
        </div>
        <div class="divider"></div>
        <div class="grid grid-2" style="gap:10px">
          <div><div class="tiny muted">Target / Link</div><div class="small" style="word-break:break-all">${esc(order.link)}</div></div>
          <div><div class="tiny muted">Jumlah</div><div class="tnum" style="font-weight:700">${fmtQty(order.quantity)}</div></div>
          <div><div class="tiny muted">Harga</div><div class="tnum" style="font-weight:700">${rupiah(order.price)}</div></div>
          <div><div class="tiny muted">ID Pesanan Penyedia</div><div class="mono">${esc(order.fyp_order_id || '-')}</div></div>
          <div><div class="tiny muted">Jumlah awal</div><div class="tnum">${fmtQty(order.start_count)}</div></div>
          <div><div class="tiny muted">Sisa</div><div class="tnum">${fmtQty(order.remains)}</div></div>
          <div><div class="tiny muted">Dibuat</div><div class="small">${dt(order.created_at)}</div></div>
          <div><div class="tiny muted">Diperbarui</div><div class="small">${dt(order.updated_at)}</div></div>
        </div>
        ${order.error_message ? `<div class="alert error" style="margin-top:16px">${esc(order.error_message)}</div>` : ''}
        ${order.refunded ? `<div class="alert ok" style="margin-top:16px">Saldo ${rupiah(order.price)} telah dikembalikan ke akun Anda.</div>` : ''}
        <div class="divider"></div>
        <div class="row" style="gap:10px;flex-wrap:wrap">
          ${Number(order.price) > 0 && ['completed', 'partial', 'processing'].includes(order.status) && order.fyp_order_id ? `<form method="post" action="/dashboard/order/${esc(order.code)}/refill"><button class="btn btn-ghost btn-sm" type="submit">♻ Ajukan Refill</button></form>` : ''}
          <a class="btn btn-ghost btn-sm" href="/dashboard/services">Pesan Lagi</a>
        </div>
      </div>
      <div>
        <div class="card">
          <div class="section-title">Progres</div>
          ${progressBar(order)}
          <div class="divider"></div>
          <div class="between small"><span class="muted">Status</span><b>${STATUS_LABEL_ID[order.status] || order.status}</b></div>
          <div class="between small" style="margin-top:10px"><span class="muted">Terkirim</span><b class="tnum">${fmtQty(Math.max(0, order.quantity - order.remains))}</b></div>
        </div>
        <div class="card" style="margin-top:20px">
          <div class="section-title">Bantuan</div>
          <p class="small muted">Pesanan lambat atau bermasalah? Hubungi support dengan menyertakan kode pesanan.</p>
          <a class="btn btn-soft btn-sm" style="margin-top:12px" href="${CONFIG.supportWa ? `https://wa.me/${CONFIG.supportWa}` : 'mailto:' + CONFIG.supportEmail}" target="_blank" rel="noopener">Hubungi Support</a>
        </div>
      </div>
    </div>`;
  return dashShell({ user, active: 'orders', title: 'Detail Pesanan', subtitle: order.code, content });
}

function progressBar(order) {
  const total = Number(order.quantity) || 1;
  const done = Math.max(0, Number(order.quantity) - Number(order.remains));
  let pct = Math.round((done / total) * 100);
  if (order.status === 'completed') pct = 100;
  if (order.status === 'pending') pct = Math.max(pct, 3);
  const color = order.status === 'completed' ? 'var(--success)' : 'var(--grad)';
  return `<div style="height:12px;border-radius:7px;background:rgba(255,255,255,.06);overflow:hidden">
    <div style="height:100%;width:${pct}%;background:${color};box-shadow:0 0 18px rgba(34,211,238,.7);transition:width .4s"></div>
  </div><div class="tiny muted" style="margin-top:6px">${pct}% terkirim</div>`;
}

export function depositPage({ user, deposits, minDep, maxDep }) {
  const content = `
    <div class="grid-deposit">
      <div class="card glow">
        <div class="section-title">Deposit Saldo</div>
        <form method="post" action="/dashboard/deposit" id="depForm">
          <div class="field"><label>Nominal Deposit</label>
            <input name="amount" id="amt" type="number" required min="${minDep}" max="${maxDep}" value="${minDep}" oninput="sync()">
            <span class="hint">Min ${rupiah(minDep)} · Max ${rupiah(maxDep)}</span></div>
          <div class="pill-row" style="margin-bottom:16px">
            ${[50000, 100000, 250000, 500000].map(v => `<button type="button" class="chip" onclick="setAmt(${v})">${rupiah(v)}</button>`).join('')}
          </div>
          <div class="between" style="padding:14px;border:1px solid var(--line);border-radius:12px;margin-bottom:18px;background:rgba(5,9,20,.5)">
            <span class="muted small">Total dibayar (QRIS)</span><b class="neon-text tnum" id="totalTxt">${rupiah(minDep)}</b>
          </div>
          <button class="btn btn-primary btn-lg btn-block" type="submit">Lanjut ke Pembayaran QRIS</button>
        </form>
        <p class="tiny muted" style="margin-top:14px">Pembayaran diproses otomatis melalui TristanPay. Saldo masuk setelah pembayaran terkonfirmasi.</p>
      </div>
      <div class="card">
        <div class="section-title">Riwayat Deposit</div>
        ${deposits.length ? `<div class="table-wrap"><table class="table">
          <thead><tr><th>Kode</th><th>Nominal</th><th>Status</th><th>Tanggal</th></tr></thead>
          <tbody>${deposits.map(d => `<tr>
            <td><a href="/dashboard/deposit/${esc(d.code)}" class="mono" style="color:var(--neon-cyan)">${esc(d.code)}</a></td>
            <td class="tnum">${rupiah(d.amount)}</td>
            <td>${statusBadge(d.status)}</td>
            <td class="tiny muted">${dt(d.created_at)}</td>
          </tr>`).join('')}</tbody></table></div>` : `<div class="empty"><div class="ic">◇</div>Belum ada deposit.</div>`}
      </div>
    </div>`;
  const script = `
function fmt(n){return 'Rp'+Number(n||0).toLocaleString('id-ID');}
function sync(){document.getElementById('totalTxt').textContent=fmt(document.getElementById('amt').value);}
function setAmt(v){document.getElementById('amt').value=v;sync();}`;
  return dashShell({ user, active: 'deposit', title: 'Deposit Saldo', subtitle: 'Isi saldo dengan QRIS instan', content, script });
}

export function depositDetailPage({ user, deposit, qr }) {
  const paid = deposit.status === 'paid';
  const content = `
    <a class="btn btn-ghost btn-sm" href="/dashboard/deposit" style="margin-bottom:18px">← Kembali</a>
    <div class="grid-half">
      <div class="card" style="text-align:center">
        ${paid ? `<div style="font-size:52px;margin:16px 0">✅</div><h3>Deposit Berhasil</h3>
          <p class="muted small" style="margin-top:8px">Saldo ${rupiah(deposit.amount)} sudah masuk ke akun Anda.</p>
          <a class="btn btn-primary" style="margin-top:18px" href="/dashboard/services">Mulai Pesan</a>`
        : `<div class="section-title" style="justify-content:center">Scan QRIS untuk Bayar</div>
          <div class="qr-box" style="background:#fff;border-radius:16px;padding:14px;display:inline-block;margin:10px 0;box-shadow:0 0 30px -8px rgba(34,211,238,.6)">
            ${qr ? `<img src="${qr}" alt="QRIS" style="width:240px;height:240px">` : `<div class="skeleton" style="width:240px;height:240px"></div>`}
          </div>
          <div class="muted small">Scan dengan aplikasi bank atau e-wallet</div>
          <div style="margin-top:16px;font-size:26px;font-weight:800" class="neon-text tnum">${rupiah(deposit.total)}</div>
          ${deposit.checkout_url ? `<a class="btn btn-ghost btn-sm" style="margin-top:14px" href="${esc(deposit.checkout_url)}" target="_blank" rel="noopener">Buka halaman pembayaran ${ICONS.external}</a>` : ''}
          <div class="tiny muted" style="margin-top:16px">Status diperbarui otomatis. Halaman ini menyegarkan setiap 10 detik.</div>`}
      </div>
      <div>
        <div class="card">
          <div class="section-title">Detail Deposit</div>
          <div class="between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="muted small">Kode</span><span class="mono">${esc(deposit.code)}</span></div>
          <div class="between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="muted small">Nominal</span><b class="tnum">${rupiah(deposit.amount)}</b></div>
          <div class="between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="muted small">Total bayar</span><b class="tnum">${rupiah(deposit.total)}</b></div>
          <div class="between" style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="muted small">Status</span>${statusBadge(deposit.status)}</div>
          <div class="between" style="padding:10px 0"><span class="muted small">Dibuat</span><span class="small">${dt(deposit.created_at)}</span></div>
        </div>
        ${!paid ? `<div class="card" style="margin-top:20px">
          <div class="section-title">Belum bayar?</div>
          <p class="small muted">Jika sudah membayar tetapi saldo belum masuk dalam beberapa menit, hubungi support dengan menyertakan kode deposit.</p>
          <a class="btn btn-soft btn-sm" style="margin-top:12px" href="${CONFIG.supportWa ? `https://wa.me/${CONFIG.supportWa}` : 'mailto:' + CONFIG.supportEmail}" target="_blank" rel="noopener">Hubungi Support</a>
        </div>` : ''}
      </div>
    </div>`;
  const script = paid ? '' : `setTimeout(()=>location.reload(),10000);`;
  return dashShell({ user, active: 'deposit', title: 'Pembayaran Deposit', subtitle: deposit.code, content, script });
}

export function walletPage({ user, ledger, deposits, orders }) {
  const content = `
    <div class="grid grid-3" style="margin-bottom:24px">
      <div class="card stat"><div class="k">Saldo Saat Ini</div><div class="v neon tnum">${rupiah(user.balance)}</div></div>
      <div class="card stat"><div class="k">Total Deposit</div><div class="v tnum">${rupiah(deposits.filter(d => d.status === 'paid').reduce((a, d) => a + d.amount, 0))}</div></div>
      <div class="card stat"><div class="k">Total Belanja</div><div class="v tnum">${rupiah(orders.reduce((a, o) => a + (o.refunded ? 0 : o.price), 0))}</div></div>
    </div>
    <div class="card">
      <div class="section-title">Mutasi Saldo</div>
      ${ledger.length ? `<div class="table-wrap"><table class="table">
        <thead><tr><th>Keterangan</th><th>Jumlah</th><th>Saldo Akhir</th><th>Waktu</th></tr></thead>
        <tbody>${ledger.map(l => `<tr>
          <td>${esc(l.note || l.kind)}</td>
          <td class="tnum" style="color:${l.amount >= 0 ? 'var(--success)' : 'var(--danger)'}">${l.amount >= 0 ? '+' : ''}${rupiah(l.amount)}</td>
          <td class="tnum muted">${rupiah(l.balance_after)}</td>
          <td class="tiny muted">${dt(l.created_at)}</td>
        </tr>`).join('')}</tbody></table></div>` : `<div class="empty"><div class="ic">▣</div>Belum ada mutasi.</div>`}
    </div>`;
  return dashShell({ user, active: 'wallet', title: 'Dompet & Riwayat', subtitle: 'Semua mutasi saldo Anda', content });
}

export function profilePage({ user, error = '', ok = '' }) {
  const content = `
    ${error ? `<div class="alert error">${esc(error)}</div>` : ''}
    ${ok ? `<div class="alert ok">${esc(ok)}</div>` : ''}
    <div class="grid-half">
      <div class="card">
        <div class="section-title">Data Profil</div>
        <form method="post" action="/dashboard/profile">
          <div class="field"><label>Nama</label><input name="name" value="${esc(user.name)}" required></div>
          <div class="field"><label>Email</label><input value="${esc(user.email)}" disabled style="opacity:.6"></div>
          <div class="field"><label>Nomor WhatsApp</label><input name="phone" value="${esc(user.phone)}" placeholder="08xxxxxxxxxx"></div>
          <button class="btn btn-primary" type="submit">Simpan Perubahan</button>
        </form>
      </div>
      <div>
        <div class="card">
          <div class="section-title">Keamanan</div>
          <form method="post" action="/dashboard/password">
            <div class="field"><label>Kata Sandi Saat Ini</label><input type="password" name="current" required></div>
            <div class="field"><label>Kata Sandi Baru</label><input type="password" name="password" minlength="6" required></div>
            <button class="btn btn-primary" type="submit">Ubah Kata Sandi</button>
          </form>
        </div>
        <div class="card" style="margin-top:20px">
          <div class="section-title">Info Akun</div>
          <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Kode referral</span><b class="mono">${esc(user.ref_code)}</b></div>
          <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Terdaftar</span><span class="small">${dt(user.created_at)}</span></div>
          <div class="between" style="padding:9px 0"><span class="muted small">Peran</span><span class="badge neutral">${esc(user.role)}</span></div>
        </div>
      </div>
    </div>`;
  return dashShell({ user, active: 'profile', title: 'Profil & Keamanan', subtitle: 'Kelola data dan keamanan akun', content });
}

export function adminPage({ user, stats, users, orders, deposits, services, lastSync, fypBalance, fypRaw, apiStats = null, apiKeys = [], turnstile = null }) {
  const fypLow = fypRaw != null && Number(fypRaw) < 50_000;
  const fypWarn = fypLow ? `<div class="alert error" style="margin-bottom:20px">
      <b>Saldo penyedia (FYP) ${fypRaw === 0 ? 'kosong' : 'rendah'}${fypBalance ? ' — sisa ' + esc(fypBalance) : ''}.</b>
      Semua pesanan baru akan gagal dan otomatis dikembalikan ke saldo pengguna. Top up akun di <span class="mono">fyp.id</span> sekarang.
    </div>` : '';
  const content = `
    ${fypWarn}
    <div class="grid grid-4" style="margin-bottom:24px">
      <div class="card stat"><div class="k">Pengguna</div><div class="v tnum">${stats.users}</div></div>
      <div class="card stat"><div class="k">Total Pesanan</div><div class="v tnum">${stats.orders}</div></div>
      <div class="card stat"><div class="k">Layanan Aktif</div><div class="v tnum">${services}</div></div>
      <div class="card stat"><div class="k">Saldo FYP</div><div class="v tnum neon">${fypBalance != null ? esc(fypBalance) : '—'}</div></div>
    </div>
    <div class="grid grid-2" style="gap:20px;margin-bottom:20px">
      <div class="card">
        <div class="section-title">Sinkronisasi Katalog</div>
        <p class="small muted">Sinkronkan daftar layanan & harga terbaru dari FYP. Terakhir: ${lastSync ? dt(lastSync) : 'belum pernah'}.</p>
        <form method="post" action="/admin/sync" style="margin-top:14px"><button class="btn btn-primary" type="submit">Sinkronkan Sekarang</button></form>
      </div>
      <div class="card">
        <div class="section-title">Pengaturan Markup Global</div>
        <form method="post" action="/admin/markup" class="row" style="gap:10px;align-items:flex-end">
          <div class="field" style="flex:1;margin:0"><label>Markup default (%)</label><input name="pct" type="number" min="0" max="500" value="${esc(String(stats.markupPct))}"></div>
          <button class="btn btn-ghost" type="submit">Simpan</button>
        </form>
        <p class="tiny muted" style="margin-top:10px">Berlaku untuk layanan yang belum diubah markup-nya.</p>
      </div>
    </div>
    <div class="card" style="margin-bottom:20px">
      <div class="section-title">Pengguna Terbaru</div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Nama</th><th>Email</th><th>WhatsApp</th><th>Saldo</th><th>Bergabung</th></tr></thead>
        <tbody>${users.map(u => `<tr><td>${esc(u.name)}</td><td class="tiny">${esc(u.email)}</td><td class="tiny">${esc(u.phone || '-')}</td>
          <td class="tnum">${rupiah(u.balance)}</td><td class="tiny muted">${dt(u.created_at)}</td></tr>`).join('')}</tbody></table></div>
    </div>
    <div class="grid grid-2" style="gap:20px">
      <div class="card">
        <div class="section-title">Pesanan Terbaru</div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Kode</th><th>Status</th><th>Harga</th></tr></thead>
          <tbody>${orders.map(o => `<tr><td class="mono tiny">${esc(o.code)}</td><td>${statusBadge(o.status)}</td><td class="tnum">${rupiah(o.price)}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>
      <div class="card">
        <div class="section-title">Deposit Terbaru</div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Kode</th><th>Status</th><th>Nominal</th></tr></thead>
          <tbody>${deposits.map(d => `<tr><td class="mono tiny">${esc(d.code)}</td><td>${statusBadge(d.status)}</td><td class="tnum">${rupiah(d.amount)}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>
    </div>

    ${turnstile ? `<div class="grid-half" style="gap:20px;margin-top:20px">
      <div class="card">
        <div class="section-title">Cloudflare Turnstile</div>
        <p class="small muted" style="margin-bottom:12px">
          ${turnstile.enabled
            ? `<span class="badge completed">Aktif</span> Verifikasi keamanan tampil di form login, daftar, dan lupa sandi.`
            : `<span class="badge pending">Nonaktif</span> Isi Site Key & Secret Key lalu aktifkan untuk memasang captcha.`}
        </p>
        <form method="post" action="/admin/turnstile">
          <div class="field"><label>Site Key</label>
            <input name="site_key" placeholder="0x4AAAAAAA…" value="${turnstile.siteKey ? esc(turnstile.siteKey) : ''}">
            <span class="tiny muted">${turnstile.siteKey ? 'Tersimpan: ' + esc(turnstile.siteKey) : 'Ambil dari dashboard Cloudflare → Turnstile.'}</span>
          </div>
          <div class="field"><label>Secret Key</label>
            <input name="secret_key" type="password" placeholder="${turnstile.hasSecret ? '•••••••• (biarkan kosong untuk tetap)' : '0x4AAAAAAA…'}" autocomplete="off">
          </div>
          <div class="field"><label class="between" style="margin:0"><span>Aktifkan Turnstile</span>
            <span><input type="checkbox" name="enabled" value="1" ${turnstile.enabled ? 'checked' : ''} style="width:auto"></span></label>
          </div>
          <button class="btn btn-primary" type="submit">Simpan Pengaturan</button>
        </form>
      </div>
      <div class="card">
        <div class="section-title">Statistik API</div>
        <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Total API Key</span><span class="tnum">${apiStats ? apiStats.keys : 0}</span></div>
        <div class="between" style="padding:9px 0;border-bottom:1px solid var(--line)"><span class="muted small">Key Aktif</span><span class="tnum">${apiStats ? apiStats.active : 0}</span></div>
        <div class="between" style="padding:9px 0"><span class="muted small">Permintaan Tercatat</span><span class="tnum">${apiStats ? apiStats.calls : 0}</span></div>
        <a class="btn btn-ghost btn-sm btn-block" style="margin-top:14px" href="/docs/api">Buka Dokumentasi API ${ICONS.external}</a>
      </div>
    </div>

    <div class="card" style="margin-top:20px">
      <div class="section-title">API Key Terbaru</div>
      ${apiKeys.length ? `<div class="table-wrap"><table class="table">
        <thead><tr><th>Pengguna</th><th>Label</th><th>Prefix</th><th>Status</th><th>Permintaan</th></tr></thead>
        <tbody>${apiKeys.map(k => `<tr>
          <td class="tiny">${esc(k.email)}</td>
          <td class="small">${esc(k.label || '—')}</td>
          <td class="mono tiny">${esc(k.key_prefix)}…</td>
          <td><span class="badge ${k.status === 'active' ? 'completed' : 'failed'}">${k.status === 'active' ? 'Aktif' : 'Dicabut'}</span></td>
          <td class="tnum">${k.requests}</td>
        </tr>`).join('')}</tbody></table></div>`
        : `<div class="empty"><div class="ic">🔑</div>Belum ada API key yang dibuat pengguna.</div>`}
    </div>` : ''}`;
  return dashShell({ user, active: 'admin', title: 'Admin Panel', subtitle: 'Kelola panel, katalog, dan pengguna', content });
}
