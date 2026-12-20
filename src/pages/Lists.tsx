import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { createList, deleteList, renameList, shareUrl, useAuth, useData, type WishList } from '../data';
import { BottomNav, Heart, IconDots, IconPlus, IconShare, ItemCard, Modal, Star, toast } from '../components';

export function ListNameModal({ initial = '', onSave, onClose }: { initial?: string; onSave: (n: string) => Promise<void>; onClose: () => void }) {
  const { t } = useI18n();
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  return (
    <Modal onClose={onClose}>
      <h2 className="h2">{initial ? t('rename') : t('newList')}</h2>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setBusy(true);
          try {
            await onSave(name);
            onClose();
          } catch {
            toast(t('errGeneric'));
            setBusy(false);
          }
        }}
      >
        <input className="field" autoFocus maxLength={60} placeholder={t('listNamePh')} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="row">
          <button type="button" className="btn btn-soft" onClick={onClose}>{t('cancel')}</button>
          <button className="btn btn-primary" disabled={busy || !name.trim()}>{initial ? t('save') : t('create')}</button>
        </div>
      </form>
    </Modal>
  );
}

export async function shareList(list: WishList, t: (k: 'linkCopied') => string) {
  const url = shareUrl(list.id);
  if (navigator.share) {
    try {
      await navigator.share({ title: list.name, url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  await navigator.clipboard.writeText(url);
  toast(t('linkCopied'));
}

export default function Lists() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { lists, items, loaded } = useData();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [modal, setModal] = useState<'new' | 'rename' | 'menu' | 'delete' | null>(null);

  const activeId = params.get('l') ?? lists[0]?.id;
  const active = lists.find((l) => l.id === activeId) ?? lists[0];
  const listItems = items.filter((i) => i.listId === active?.id);

  useEffect(() => {
    if (active && params.get('l') !== active.id) setParams({ l: active.id }, { replace: true });
  }, [active, params, setParams]);

  return (
    <main className="screen with-nav">
      <header className="topbar">
        <span className="icon-btn ghost" />
        <h1 className="h2">{t('myLists')}</h1>
        <button className="icon-btn" onClick={() => setModal('new')} aria-label={t('newList')}><IconPlus /></button>
      </header>

      {loaded && lists.length === 0 && (
        <div className="empty paper">
          <Star size={32} />
          <p>{t('noLists')}</p>
          <button className="btn btn-primary" onClick={() => setModal('new')}>{t('newList')}</button>
        </div>
      )}

      <div className="chips">
        {lists.map((l) => (
          <button key={l.id} className={`chip ${l.id === active?.id ? 'on' : ''}`} onClick={() => setParams({ l: l.id })}>
            {l.name} {l.id === active?.id && <Heart size={13} filled />}
          </button>
        ))}
      </div>

      {active && (
        <>
          {listItems.length === 0 ? (
            <p className="muted center pad">{t('emptyList')}</p>
          ) : (
            <div className="grid">
              {listItems.map((i, n) => (
                <ItemCard key={i.id} item={i} index={n} onClick={() => nav(`/item/${i.listId}/${i.id}`)} />
              ))}
            </div>
          )}

          <div className="list-bar paper">
            <Star size={24} />
            <span className="list-count">
              {listItems.length} {listItems.length === 1 ? t('wish') : t('wishes')}
            </span>
            <button className="btn btn-primary small" onClick={() => shareList(active, t)}>
              <IconShare /> {t('share')}
            </button>
            <button className="icon-btn" onClick={() => setModal('menu')} aria-label="…"><IconDots /></button>
          </div>
        </>
      )}

      {modal === 'new' && user && (
        <ListNameModal
          onClose={() => setModal(null)}
          onSave={async (n) => {
            const id = await createList(user, n);
            setParams({ l: id });
          }}
        />
      )}
      {modal === 'rename' && active && (
        <ListNameModal initial={active.name} onClose={() => setModal(null)} onSave={(n) => renameList(active, n)} />
      )}
      {modal === 'menu' && active && (
        <Modal onClose={() => setModal(null)}>
          <h2 className="h2">{active.name}</h2>
          <div className="stack">
            <button className="btn btn-soft" onClick={() => setModal('rename')}>{t('rename')}</button>
            <button className="btn btn-danger" onClick={() => setModal('delete')}>{t('deleteList')}</button>
          </div>
        </Modal>
      )}
      {modal === 'delete' && active && (
        <Modal onClose={() => setModal(null)}>
          <p className="modal-q">{t('deleteListQ')}</p>
          <div className="row">
            <button className="btn btn-soft" onClick={() => setModal(null)}>{t('cancel')}</button>
            <button
              className="btn btn-danger"
              onClick={async () => {
                setModal(null);
                setParams({});
                await deleteList(active.id).catch(() => toast(t('errGeneric')));
              }}
            >
              {t('delete')}
            </button>
          </div>
        </Modal>
      )}
      <BottomNav />
    </main>
  );
}
