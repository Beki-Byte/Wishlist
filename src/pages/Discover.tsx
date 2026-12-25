import { useState } from 'react';
import { CATEGORIES, useI18n, type Category, type Lang } from '../i18n';
import { BottomNav, IconSearch, Star, tilt, tornEdge } from '../components';

type Shop = { id: string; name: string; color: string; url: (q: string, lang: Lang) => string };

const enc = encodeURIComponent;

// Suchlinks der Shops, je nach Sprache die passende Länderseite
const SHOPS: Shop[] = [
  {
    id: 'amazon',
    name: 'Amazon',
    color: '#F4C26B',
    url: (q, l) => `https://www.${l === 'tr' ? 'amazon.com.tr' : l === 'en' ? 'amazon.com' : 'amazon.de'}/s?k=${enc(q)}`,
  },
  {
    id: 'shein',
    name: 'SHEIN',
    color: '#F2B5CC',
    url: (q, l) => `https://${l === 'tr' ? 'tr' : l === 'en' ? 'us' : 'de'}.shein.com/pdsearch/${enc(q)}/`,
  },
  {
    id: 'temu',
    name: 'Temu',
    color: '#F7A35C',
    url: (q) => `https://www.temu.com/search_result.html?search_key=${enc(q)}`,
  },
  {
    id: 'aliexpress',
    name: 'AliExpress',
    color: '#EE8A80',
    url: (q, l) =>
      `https://${l === 'tr' ? 'tr' : l === 'en' ? 'www' : 'de'}.aliexpress.com/w/wholesale-${enc(q.trim().replace(/\s+/g, '-'))}.html`,
  },
  {
    id: 'google',
    name: 'Google Shopping',
    color: '#BFD7F2',
    url: (q) => `https://www.google.com/search?tbm=shop&q=${enc(q)}`,
  },
];

const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);

export default function Discover() {
  const { t, lang } = useI18n();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category>('fashion');

  const query = q.trim() || t(`q_${cat}`);

  return (
    <main className="screen with-nav">
      <header className="topbar">
        <span />
        <h1 className="h2">{t('navDiscover')}</h1>
        <span />
      </header>
      <p className="sub small-sub">{t('discoverSub')}</p>

      <label className="search">
        <IconSearch />
        <input placeholder={t('discoverSearch')} value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
      </label>

      {!q.trim() && (
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>
              {t(`cat_${c}`)}
            </button>
          ))}
        </div>
      )}

      <p className="label">
        {t('discoverIn')}: <span className="script query">„{query}“</span>
      </p>
      <div className="shops">
        {SHOPS.map((s, i) => (
          <a
            key={s.id}
            className={`shop ${s.id === 'google' ? 'wide' : ''}`}
            href={s.url(query, lang)}
            target="_blank"
            rel="noreferrer"
            style={{ background: s.color, clipPath: tornEdge(s.id, 2.2), rotate: `${tilt(s.id, 2)}deg` }}
          >
            <span className="shop-name">{s.name}</span>
            {i % 2 === 0 && <Star size={22} className="shop-star" />}
          </a>
        ))}
      </div>

      <div className="paper how">
        <h2 className="h2 how-title">{t('howShare')}</h2>
        <p>{isIos ? t('howIos') : t('howAndroid')}</p>
        <p className="muted">{t('howCopy')}</p>
      </div>
      <BottomNav />
    </main>
  );
}
