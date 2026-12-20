import { signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { auth } from '../firebase';
import { LANGS, useI18n } from '../i18n';
import { useAuth } from '../data';
import { BottomNav, Logo } from '../components';

export default function More() {
  const { t, lang, setLang } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  return (
    <main className="screen with-nav">
      <header className="topbar">
        <span />
        <h1 className="h2">{t('navMore')}</h1>
        <span />
      </header>
      <div className="more-logo"><Logo size={120} /></div>

      <p className="label">{t('account')}</p>
      <div className="paper more-card">
        {user?.displayName && <strong>{user.displayName}</strong>}
        <span className="muted">{user?.email}</span>
      </div>

      <p className="label">{t('language')}</p>
      <div className="paper pick-lists">
        {LANGS.map((l) => (
          <label key={l.code} className={`pick ${lang === l.code ? 'on' : ''}`}>
            <input type="radio" name="lang" checked={lang === l.code} onChange={() => setLang(l.code)} />
            <span className="tick round" />
            {l.label}
          </label>
        ))}
      </div>

      <button
        className="btn btn-soft"
        onClick={async () => {
          await signOut(auth);
          nav('/', { replace: true });
        }}
      >
        {t('logout')}
      </button>
      <BottomNav />
    </main>
  );
}
