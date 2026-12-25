import type { ConsentDescription } from '@cloudflare/workers-oauth-provider';
import type { FirebaseConfig } from './firebase';

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type Lang = 'de' | 'en' | 'tr';
const T = {
  de: {
    title: 'Mit Wishlist verbinden',
    ask: (n: string) => `<strong>${n}</strong> möchte auf deine Wishlist zugreifen.`,
    can: 'Erlaubt: deine Listen und Wünsche ansehen, Wünsche hinzufügen und löschen.',
    to: (h: string) => `Der Zugang geht an <strong>${h}</strong>.`,
    local: 'Achtung: Der Zugang geht an ein Programm auf deinem Gerät. Mach nur weiter, wenn du das gerade selbst gestartet hast.',
    unverified: 'Der Name hat sich selbst eingetragen und ist nicht geprüft.',
    login: 'Melde dich mit deinem Wishlist-Konto an:',
    google: 'Weiter mit Google',
    email: 'E-Mail',
    password: 'Passwort',
    signin: 'Anmelden und erlauben',
    deny: 'Ablehnen',
    err: 'Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.',
    wait: 'Einen Moment …',
  },
  en: {
    title: 'Connect to Wishlist',
    ask: (n: string) => `<strong>${n}</strong> wants to access your Wishlist.`,
    can: 'Allowed: view your lists and wishes, add and delete wishes.',
    to: (h: string) => `Access will be sent to <strong>${h}</strong>.`,
    local: 'Careful: access goes to a program on your device. Only continue if you just started this yourself.',
    unverified: 'This name was self-registered and is not verified.',
    login: 'Sign in with your Wishlist account:',
    google: 'Continue with Google',
    email: 'Email',
    password: 'Password',
    signin: 'Sign in and allow',
    deny: 'Deny',
    err: 'Sign-in failed. Check email and password.',
    wait: 'One moment …',
  },
  tr: {
    title: 'Wishlist’e bağlan',
    ask: (n: string) => `<strong>${n}</strong> Wishlist’ine erişmek istiyor.`,
    can: 'İzin verilenler: listelerini ve isteklerini görmek, istek eklemek ve silmek.',
    to: (h: string) => `Erişim <strong>${h}</strong> adresine gönderilecek.`,
    local: 'Dikkat: Erişim cihazındaki bir programa gidiyor. Sadece bunu az önce sen başlattıysan devam et.',
    unverified: 'Bu ad kendini kaydetmiş ve doğrulanmamış.',
    login: 'Wishlist hesabınla giriş yap:',
    google: 'Google ile devam et',
    email: 'E-posta',
    password: 'Şifre',
    signin: 'Giriş yap ve izin ver',
    deny: 'Reddet',
    err: 'Giriş başarısız. E-posta ve şifreyi kontrol et.',
    wait: 'Bir saniye …',
  },
};

export function pickLang(req: Request): Lang {
  const al = (req.headers.get('Accept-Language') ?? '').toLowerCase();
  if (al.startsWith('tr')) return 'tr';
  if (al.startsWith('en')) return 'en';
  return 'de';
}

export function consentPage(d: ConsentDescription, handle: string, cfg: FirebaseConfig, lang: Lang, appUrl: string): string {
  const t = T[lang];
  const name = esc(d.clientName);
  const fbCfg = JSON.stringify({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId });
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title}</title>
<link rel="icon" href="${appUrl}/icon-192.png">
<style>
  body{margin:0;font-family:system-ui,sans-serif;color:#4a1726;background:#fff8e9;
    background-image:linear-gradient(rgba(122,31,61,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(122,31,61,.07) 1px,transparent 1px);background-size:22px 22px}
  main{max-width:420px;margin:0 auto;padding:28px 20px;display:flex;flex-direction:column;gap:14px}
  img.logo{width:130px;align-self:center;mix-blend-mode:multiply;-webkit-mask-image:radial-gradient(ellipse 62% 60%,#000 72%,transparent);mask-image:radial-gradient(ellipse 62% 60%,#000 72%,transparent)}
  h1{font-family:Georgia,serif;font-size:26px;margin:0;text-align:center}
  .card{background:#fffdf7;border-radius:14px;padding:14px 16px;box-shadow:0 8px 22px -12px rgba(122,31,61,.35);line-height:1.45;font-size:15px}
  .card p{margin:0 0 6px}.muted{color:#9a6f7c;font-size:13px}
  .warn{background:#fde2e2;border-radius:10px;padding:8px 12px;font-size:14px}
  input{height:50px;border:1.5px solid rgba(233,123,174,.35);background:#fffdf7;border-radius:16px;padding:0 16px;font-size:16px;width:100%;box-sizing:border-box}
  button{min-height:50px;border-radius:999px;border:0;font-size:17px;font-family:Georgia,serif;cursor:pointer}
  .primary{background:linear-gradient(180deg,#ef8bb9,#d9578f);color:#fff}
  .soft{background:#f8dde6;color:#7a1f3d}
  .google{background:#fffdf7;color:#4a1726;box-shadow:0 2px 8px -4px rgba(122,31,61,.4)}
  form{display:flex;flex-direction:column;gap:10px}
  #err{color:#7a1f3d;background:#f8dde6;padding:8px 12px;border-radius:10px;display:none}
</style>
</head>
<body>
<main>
  <img class="logo" src="${appUrl}/logo.jpg" alt="Wishlist">
  <h1>${t.title}</h1>
  <div class="card">
    <p>${t.ask(name)}</p>
    <p>${t.can}</p>
    <p class="muted">${t.to(esc(d.redirectHost))}${d.clientDomain ? ` · ${esc(d.clientDomain)}` : ` ${t.unverified}`}</p>
  </div>
  ${d.redirectIsLoopback ? `<p class="warn">${t.local}</p>` : ''}
  <p>${t.login}</p>
  <button type="button" class="google" id="google">${t.google}</button>
  <form id="login">
    <input id="email" type="email" placeholder="${t.email}" autocomplete="email" required>
    <input id="pw" type="password" placeholder="${t.password}" autocomplete="current-password" required>
    <p id="err">${t.err}</p>
    <button class="primary" id="go">${t.signin}</button>
  </form>
  <form method="post" id="final">
    <input type="hidden" name="handle" value="${esc(handle)}">
    <input type="hidden" name="refreshToken" id="rt">
    <input type="hidden" name="decision" id="decision" value="approve">
  </form>
  <button type="button" class="soft" id="deny">${t.deny}</button>
</main>
<script type="module">
  import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
  import { getAuth, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, inMemoryPersistence, setPersistence } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js';
  const auth = getAuth(initializeApp(${fbCfg}));
  await setPersistence(auth, inMemoryPersistence);
  const final = document.getElementById('final');
  const err = document.getElementById('err');
  const done = (user) => { document.getElementById('rt').value = user.refreshToken; final.submit(); };
  const busy = (on) => document.querySelectorAll('button').forEach((b) => (b.disabled = on));
  document.getElementById('login').addEventListener('submit', async (e) => {
    e.preventDefault(); err.style.display = 'none'; busy(true);
    try { done((await signInWithEmailAndPassword(auth, document.getElementById('email').value.trim(), document.getElementById('pw').value)).user); }
    catch { err.style.display = 'block'; busy(false); }
  });
  document.getElementById('google').addEventListener('click', async () => {
    err.style.display = 'none'; busy(true);
    try { done((await signInWithPopup(auth, new GoogleAuthProvider())).user); }
    catch (e) { err.textContent = e.code || e.message; err.style.display = 'block'; busy(false); }
  });
  document.getElementById('deny').addEventListener('click', () => { document.getElementById('decision').value = 'deny'; final.submit(); });
</script>
</body>
</html>`;
}

export function messagePage(text: string): Response {
  return new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body style="font-family:system-ui;background:#fff8e9;color:#4a1726;padding:40px 20px;text-align:center"><p>${esc(text)}</p></body>`,
    { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}
