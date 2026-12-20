import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CATEGORIES, useI18n, type Category } from '../i18n';
import { useAuth, useData } from '../data';
import { BottomNav, Heart, IconMore, IconSearch, ItemCard, Logo, Star } from '../components';

export default function Home() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { items, loaded } = useData();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'all'>('all');

  const firstName = (user?.displayName || '').split(' ')[0];
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter(
      (i) => (cat === 'all' || i.category === cat) && (!s || `${i.title} ${i.note}`.toLowerCase().includes(s)),
    );
  }, [items, q, cat]);
  const usedCats = CATEGORIES.filter((c) => items.some((i) => i.category === c));

  return (
    <main className="screen with-nav">
      <header className="home-head">
        <Logo size={92} />
        <Link to="/more" className="avatar" aria-label={t('navMore')}><IconMore /></Link>
      </header>
      <h1 className="h1 hello">
        {t('hello')}{firstName && ` ${firstName}`} <span className="hello-heart"><Heart size={30} /></span>
      </h1>
      <p className="sub">{t('homeSub')}</p>

      <label className="search">
        <IconSearch />
        <input placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <div className="chips">
        <button className={`chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>
          {t('all')} <Heart size={13} filled={cat === 'all'} />
        </button>
        {usedCats.map((c) => (
          <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>
            {t(`cat_${c}`)}
          </button>
        ))}
      </div>

      {loaded && items.length === 0 ? (
        <div className="empty paper">
          <Star size={32} />
          <p>{t('emptyHome')}</p>
          <Link to="/add" className="btn btn-primary">{t('addWish')}</Link>
        </div>
      ) : (
        <div className="grid">
          {shown.map((i, n) => (
            <ItemCard key={`${i.listId}-${i.id}`} item={i} index={n} onClick={() => nav(`/item/${i.listId}/${i.id}`)} />
          ))}
        </div>
      )}
      <BottomNav />
    </main>
  );
}
