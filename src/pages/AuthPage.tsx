import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../firebase';
import { useI18n, type TKey } from '../i18n';
import { isMember, useAuth } from '../data';
import { IconBack, Logo } from '../components';
import { LangSwitch } from './Welcome';

function errKey(code: string): TKey {
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(code)) return 'errCredentials';
  if (code === 'auth/email-already-in-use') return 'errEmailInUse';
  if (code === 'auth/weak-password') return 'errWeak';
  if (code === 'auth/invalid-email' || code === 'auth/missing-email') return 'errEmail';
  return 'errGeneric';
}

export default function AuthPage() {
  const { t } = useI18n();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const register = params.get('mode') !== 'login';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const done = () => {
    const pending = sessionStorage.getItem('pendingShare');
    sessionStorage.removeItem('pendingShare');
    nav(pending ? `/add${pending}` : '/home', { replace: true });
  };

  // Nach Google-Weiterleitung oder wenn schon angemeldet
  const { user } = useAuth();
  useEffect(() => {
    if (isMember(user) && !busy) done();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const run = async (fn: () => Promise<unknown>) => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await fn();
      done();
    } catch (e) {
      setError(t(errKey((e as { code?: string }).code ?? '')));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (register) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    });
  };

  const google = () =>
    run(async () => {
      const provider = new GoogleAuthProvider();
      try {
        await signInWithPopup(auth, provider);
      } catch (e) {
        if ((e as { code?: string }).code === 'auth/popup-blocked') await signInWithRedirect(auth, provider);
        else throw e;
      }
    });

  const forgot = async () => {
    setError('');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo(t('resetSent'));
    } catch (e) {
      setError(t(errKey((e as { code?: string }).code ?? '')));
    }
  };

  return (
    <main className="screen auth">
      <header className="topbar">
        <Link to="/" className="icon-btn" aria-label={t('back')}><IconBack /></Link>
        <LangSwitch />
      </header>
      <div className="auth-logo"><Logo size={130} /></div>
      <h1 className="h1 center">{register ? t('register') : t('login')}</h1>

      <button className="btn btn-soft google" onClick={google} disabled={busy}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.5 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6.1C12.3 13.6 17.6 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.4 5.7c4.3-4 6.9-9.9 6.9-17.2z" />
          <path fill="#FBBC05" d="M10.4 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6.1z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.4 0-11.7-4.1-13.6-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
        </svg>
        {t('withGoogle')}
      </button>

      <div className="divider"><span>{t('or')}</span></div>

      <form onSubmit={submit} className="form">
        {register && (
          <input className="field" placeholder={t('name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        )}
        <input className="field" type="email" placeholder={t('email')} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        <input
          className="field"
          type="password"
          placeholder={t('password')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={register ? 'new-password' : 'current-password'}
          required
          minLength={6}
        />
        {error && <p className="error">{error}</p>}
        {info && <p className="info">{info}</p>}
        <button className="btn btn-primary" disabled={busy}>
          {register ? t('register') : t('login')}
        </button>
      </form>

      {!register && (
        <button className="link-quiet" onClick={forgot}>{t('forgot')}</button>
      )}
      <p className="switch-mode">
        {register ? t('haveAccount') : t('noAccount')}{' '}
        <button className="link-strong" onClick={() => setParams({ mode: register ? 'login' : 'register' })}>
          {register ? t('login') : t('register')}
        </button>
      </p>
    </main>
  );
}
