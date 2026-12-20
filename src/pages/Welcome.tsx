import { Link } from 'react-router-dom';
import { LANGS, useI18n } from '../i18n';
import { Heart, Logo, Star } from '../components';
import { firebaseConfigured } from '../firebase';

export function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <div className="lang-switch">
      {LANGS.map((l) => (
        <button key={l.code} className={lang === l.code ? 'on' : ''} onClick={() => setLang(l.code)}>
          {l.code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export default function Welcome() {
  const { t } = useI18n();
  return (
    <main className="screen welcome">
      <div className="torn-corner tl" />
      <div className="torn-corner br" />
      <LangSwitch />
      <Star size={30} style={{ position: 'absolute', top: '13%', left: '12%', rotate: '-14deg' }} />
      <Star size={22} style={{ position: 'absolute', top: '20%', right: '14%', rotate: '20deg' }} />
      <Star size={34} style={{ position: 'absolute', top: '54%', right: '8%', rotate: '8deg' }} />
      <Star size={26} style={{ position: 'absolute', bottom: '12%', left: '8%', rotate: '-22deg' }} />
      <div className="welcome-logo">
        <Logo size={300} />
      </div>
      <p className="script tagline">{t('tagline')}</p>
      <span className="welcome-heart"><Heart size={34} /></span>
      {!firebaseConfigured && <p className="setup-warn">{t('setupMissing')}</p>}
      <div className="welcome-actions">
        <Link to="/auth?mode=register" className="btn btn-primary">
          {t('start')} ✨
        </Link>
        <Link to="/auth?mode=login" className="link-quiet">
          {t('login')}
        </Link>
      </div>
    </main>
  );
}
