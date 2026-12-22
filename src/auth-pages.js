import { CONFIG, esc } from './lib.js';
import { page, flashFromQuery, turnstileWidget, TURNSTILE_GUARD_JS } from './layout.js';

function authShell({ title, heading, sub, form, csrf = '', turnstile = null }) {
  return page({
    title,
    bodyClass: 'auth',
    csrf,
    turnstile,
    head: `.toast-wrap{}`,
    body: `<div class="auth-wrap">
      <div class="auth-side">
        <a class="brand" href="/"><span class="logo">T</span><span>${esc(CONFIG.brand.replace('Tristan ', ''))}<small>Tristan Panel</small></span></a>
        <div>
          <h1 style="font-size:38px;line-height:1.1">Naikkan <span class="neon-text">engagement</span> sosial media Anda.</h1>
          <p class="lead" style="margin-top:18px;max-width:380px">Satu panel untuk followers, likes, views & komentar di semua platform favorit Anda. Otomatis, cepat, dan transparan.</p>
          <div class="hero-trust" style="margin-top:32px">
            <div class="t"><b>24/7</b><span>Proses otomatis</span></div>
            <div class="t"><b>QRIS</b><span>Deposit instan</span></div>
            <div class="t"><b>∞</b><span>Layanan</span></div>
          </div>
        </div>
        <p class="tiny muted">© ${new Date().getFullYear()} ${esc(CONFIG.brand)} · <a href="/kebijakan-privasi" target="_blank" rel="noopener">Kebijakan Privasi</a> · <a href="/ketentuan-layanan" target="_blank" rel="noopener">Ketentuan Layanan</a></p>
      </div>
      <div class="auth-main">
        <div class="auth-card">
          <a class="brand" href="/" style="margin-bottom:26px;display:inline-flex"><span class="logo">T</span><span>${esc(CONFIG.brand)}<small>Panel SMM</small></span></a>
          <h1>${heading}</h1>
          <p class="sub">${sub}</p>
          ${form}
        </div>
      </div>
    </div>`,
  });
}

export function loginPage(req, { error = '', ok = '', csrf = '', turnstile = null } = {}) {
  const url = new URL('http://x' + (req?.url?.replace(/^https?:\/\/[^/]+/, '') || ''));
  const form = `
    ${error ? `<div class="alert error">${esc(error)}</div>` : ''}
    ${ok ? `<div class="alert ok">${esc(ok)}</div>` : ''}
    ${flashFromQuery(url)}
    <form method="post" action="/login" id="loginForm">
      <input type="hidden" name="csrf" value="${esc(csrf)}">
      ${turnstileWidget(turnstile, 'login')}
      <div class="field"><label>Email</label><input type="email" name="email" required autofocus autocomplete="email" placeholder="anda@email.com"></div>
      <div class="field"><label>Kata Sandi</label><input type="password" name="password" required autocomplete="current-password" placeholder="••••••••"></div>
      <div class="between" style="margin-bottom:18px"><label class="row small" style="gap:7px;color:var(--muted)"><input type="checkbox" name="remember" checked style="width:auto"> Ingat saya</label>
        <a href="/forgot" class="small" style="color:var(--neon-cyan)">Lupa sandi?</a></div>
      <button class="btn btn-primary btn-block btn-lg" type="submit">Masuk</button>
    </form>
    <div class="auth-links"><span class="muted">Belum punya akun?</span><a href="/register">Daftar gratis</a></div>`;
  return authShell({ title: 'Masuk', heading: 'Selamat datang kembali', sub: 'Masuk untuk mengelola pesanan dan saldo Anda.', form, csrf, turnstile }) +
    `<script>${TURNSTILE_GUARD_JS('loginForm')}</script>`;
}

export function registerPage(req, { error = '', ok = '', values = {}, csrf = '', turnstile = null } = {}) {
  const v = (k) => esc(values[k] || '');
  const form = `
    ${error ? `<div class="alert error">${esc(error)}</div>` : ''}
    ${ok ? `<div class="alert ok">${esc(ok)}</div>` : ''}
    <form method="post" action="/register" id="regForm">
      <input type="hidden" name="csrf" value="${esc(csrf)}">
      ${turnstileWidget(turnstile, 'register')}
      <input type="hidden" name="step" value="otp">
      <div class="field"><label>Nama Lengkap</label><input name="name" required value="${v('name')}" placeholder="Nama Anda"></div>
      <div class="field"><label>Email</label><input type="email" name="email" required value="${v('email')}" placeholder="anda@email.com" autocomplete="email"></div>
      <div class="field"><label>Nomor WhatsApp</label><input name="phone" required value="${v('phone')}" placeholder="08xxxxxxxxxx" inputmode="tel">
        <span class="hint">Kami kirim kode OTP ke nomor ini untuk verifikasi.</span></div>
      <div class="field"><label>Kata Sandi</label><input type="password" name="password" required minlength="6" autocomplete="new-password" placeholder="Minimal 6 karakter"></div>
      <div class="field" id="otpField" style="display:none">
        <label>Kode OTP WhatsApp</label>
        <div class="row" style="gap:8px">
          <input name="otp" inputmode="numeric" maxlength="6" placeholder="6 digit" style="letter-spacing:.4em;font-family:var(--mono);text-align:center">
          <button type="button" class="btn btn-soft btn-sm" id="otpSend" onclick="sendOtp()">Kirim</button>
        </div>
        <span class="hint" id="otpHint">Tekan "Kirim" untuk menerima kode OTP di WhatsApp.</span>
      </div>
      <label class="row small" style="gap:8px;margin:6px 0 10px;color:var(--muted);align-items:flex-start">
        <input type="checkbox" name="consent" value="1" required style="width:auto;margin-top:3px"> Saya menyetujui <a href="/ketentuan-layanan" target="_blank" rel="noopener" style="color:var(--neon-cyan)">Ketentuan Layanan v1.1</a> serta <a href="/kebijakan-privasi" target="_blank" rel="noopener" style="color:var(--neon-cyan)">Kebijakan Privasi v1.1</a>.
      </label>
      <label class="row small" style="gap:8px;margin:0 0 18px;color:var(--muted);align-items:flex-start">
        <input type="checkbox" name="marketing_wa_consent" value="1" style="width:auto;margin-top:3px"> (Opsional) Saya setuju menerima informasi/promosi via WhatsApp.
      </label>
      <button class="btn btn-primary btn-block btn-lg" type="submit" id="regBtn" disabled>Verifikasi & Daftar</button>
    </form>
    <div class="auth-links"><span class="muted">Sudah punya akun?</span><a href="/login">Masuk</a></div>`;
  const script = `
let otpReady=false;
async function post(url,data){
  const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  return r.json();
}
async function sendOtp(){
  const form=document.getElementById('regForm');
  const name=form.name.value.trim(),email=form.email.value.trim(),phone=form.phone.value.trim();
  const password=form.password.value;
  if(!name||!email||!phone||password.length<6){toast('Lengkapi data dengan benar dulu');return;}
  const btn=document.getElementById('otpSend');btn.disabled=true;btn.textContent='Mengirim...';
  try{
    const r=await post('/api/otp/send',{name,email,phone,csrf:form.csrf.value,'cf-turnstile-response':(document.querySelector('[name="cf-turnstile-response"]')||{}).value||''});
    if(r.ok){toast('Kode OTP dikirim ke WhatsApp'); otpReady=true; document.getElementById('regBtn').disabled=false;
      document.getElementById('otpHint').textContent='Masukkan kode 6 digit dari WhatsApp.'; form.otp.focus();}
    else{toast(r.error||'Gagal mengirim OTP','error');}
  }catch(e){toast('Gagal mengirim OTP','error');}
  btn.disabled=false;btn.textContent='Kirim ulang';
}
document.getElementById('regForm').addEventListener('submit',e=>{
  if(!otpReady){e.preventDefault();document.getElementById('otpField').style.display='flex';toast('Kirim & masukkan OTP terlebih dahulu');}
});
document.querySelector('#regForm input[name=phone]').addEventListener('blur',()=>{
  const f=document.getElementById('regForm');
  if(f.phone.value.trim()){document.getElementById('otpField').style.display='flex';}
});`;
  return authShell({ title: 'Daftar', heading: 'Buat akun gratis', sub: 'Verifikasi WhatsApp, mulai dalam 5 menit.', form, csrf, turnstile }) +
    `<script>${script}${TURNSTILE_GUARD_JS('regForm')}</script>`;
}

export function forgotPage({ error = '', ok = '', csrf = '', turnstile = null } = {}) {
  const form = `
    ${error ? `<div class="alert error">${esc(error)}</div>` : ''}
    ${ok ? `<div class="alert ok">${esc(ok)}</div>` : ''}
    <form method="post" action="/forgot" id="fgForm">
      <input type="hidden" name="csrf" value="${esc(csrf)}">
      ${turnstileWidget(turnstile, 'forgot')}
      <div class="field"><label>Email terdaftar</label><input type="email" name="email" required placeholder="anda@email.com"></div>
      <div class="field" id="otpField" style="display:none"><label>Kode OTP WhatsApp</label>
        <div class="row" style="gap:8px"><input name="otp" inputmode="numeric" maxlength="6" style="letter-spacing:.4em;text-align:center;font-family:var(--mono)">
        <button type="button" class="btn btn-soft btn-sm" onclick="sendReset()">Kirim</button></div></div>
      <div class="field" id="pwField" style="display:none"><label>Kata sandi baru</label><input type="password" name="password" minlength="6" placeholder="Minimal 6 karakter"></div>
      <button class="btn btn-primary btn-block btn-lg" type="submit" id="fgBtn" disabled>Kirim kode reset</button>
    </form>
    <div class="auth-links"><a href="/login">Kembali ke masuk</a></div>`;
  const script = `
async function sendReset(){
  const f=document.getElementById('fgForm');
  const email=f.email.value.trim();
  if(!email){toast('Isi email dulu');return;}
  const r=await fetch('/api/otp/forgot',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,csrf:f.csrf.value,'cf-turnstile-response':(document.querySelector('[name="cf-turnstile-response"]')||{}).value||''})}).then(x=>x.json()).catch(()=>null);
  if(r?.ok){toast('Kode OTP dikirim ke WhatsApp terdaftar');document.getElementById('pwField').style.display='flex';document.getElementById('fgBtn').disabled=false;}
  else toast(r?.error||'Gagal mengirim kode','error');
}
f=document.getElementById('fgForm');
f.email.addEventListener('blur',()=>{ if(f.email.value.trim()) document.getElementById('otpField').style.display='flex';});
f.addEventListener('submit',e=>{
  if(document.getElementById('pwField').style.display==='none'){e.preventDefault();document.getElementById('otpField').style.display='flex';sendReset();}
});`;
  return authShell({ title: 'Lupa Sandi', heading: 'Reset kata sandi', sub: 'Kirim OTP ke WhatsApp terdaftar.', form, csrf, turnstile }) + `<script>${script}${TURNSTILE_GUARD_JS('fgForm')}</script>`;
}
