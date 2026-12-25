import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { signInAnonymously } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { useI18n } from '../i18n';
import { markPurchased, subscribeOpenItems, useAuth, type Item, type WishList } from '../data';
import { Heart, IconLink, ItemCard, Logo, Modal, Photo, Spinner, Star, toast } from '../components';
import { LangSwitch } from './Welcome';

export default function Shared() {
  const { t } = useI18n();
  const { listId = '' } = useParams();
  const { user, ready } = useAuth();
  const [list, setList] = useState<WishList | null | undefined>(undefined);
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState<Item | null>(null);
  const [confirm, setConfirm] = useState(false);
  // Laden hat nicht geklappt (Anmeldung oder Internet), das heißt nicht, dass die Liste weg ist
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Gäste werden unsichtbar anonym angemeldet, damit sie lesen und "gekauft" setzen können
  useEffect(() => {
    if (ready && !user) signInAnonymously(auth).catch(() => setFailed(true));
  }, [ready, user, attempt]);

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, 'lists', listId))
      .then((d) => setList(d.exists() ? ({ id: d.id, ...d.data() } as WishList) : null))
      .catch(() => setFailed(true));
    return subscribeOpenItems(listId, setItems);
  }, [user, listId, attempt]);

  const retry = () => {
    setFailed(false);
    setList(undefined);
    setAttempt((n) => n + 1);
  };

  if (failed)
    return (
      <main className="screen center-screen">
        <Logo size={140} />
        <p className="muted center pad">{t('loadFailed')}</p>
        <button className="btn btn-primary" onClick={retry}>{t('retry')}</button>
      </main>
    );
  if (list === undefined) return <Spinner />;
  if (list === null)
    return (
      <main className="screen center-screen">
        <Logo size={140} />
        <p className="muted center pad">{t('notFound')}</p>
        <Link to="/" className="btn btn-primary">{t('makeOwn')}</Link>
      </main>
    );

  const own = user?.uid === list.ownerId;

  const buy = async () => {
    if (!open) return;
    try {
      await markPurchased(listId, open.id);
      setConfirm(false);
      setOpen(null);
      toast(t('thanks'));
    } catch {
      toast(t('errGeneric'));
    }
  };

  return (
    <main className="screen shared">
      <header className="home-head">
        <Logo size={80} />
        <LangSwitch />
      </header>
      {list.ownerName && <p className="script owner">{t('sharedOf')} {list.ownerName}</p>}
      <h1 className="h1">{list.name} <span className="hello-heart"><Heart size={26} /></span></h1>
      <p className="paper hint">{own ? t('ownList') : t('sharedHint')}</p>

      {items.length === 0 ? (
        <div className="empty paper">
          <Star size={32} />
          <p>{t('allBought')}</p>
        </div>
      ) : (
        <div className="grid">
          {items.map((i, n) => (
            <ItemCard key={i.id} item={i} index={n} onClick={() => setOpen(i)} />
          ))}
        </div>
      )}

      {user?.isAnonymous && (
        <Link to="/" className="btn btn-soft make-own">{t('makeOwn')} ✨</Link>
      )}

      {open && (
        <Modal onClose={() => { setOpen(null); setConfirm(false); }}>
          <div className="modal-photo"><Photo src={open.image} seed={open.id} alt={open.title} /></div>
          <h2 className="h2">{open.title}</h2>
          {open.price && <p className="price">{open.price}</p>}
          {open.note && <p className="note script">{open.note}</p>}
          {!confirm ? (
            <div className="stack">
              {open.url && (
                <a className="btn btn-soft" href={open.url} target="_blank" rel="noreferrer"><IconLink /> {t('openLink')}</a>
              )}
              <button className="btn btn-primary" onClick={() => setConfirm(true)}>{t('bought')} <Heart size={16} /></button>
            </div>
          ) : (
            <>
              <p className="modal-q">{t('boughtQ')}</p>
              <div className="row">
                <button className="btn btn-soft" onClick={() => setConfirm(false)}>{t('cancel')}</button>
                <button className="btn btn-primary" onClick={buy}>{t('yesBought')}</button>
              </div>
            </>
          )}
        </Modal>
      )}
    </main>
  );
}
