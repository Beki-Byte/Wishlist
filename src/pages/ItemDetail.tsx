import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { deleteItem, useData } from '../data';
import { IconBack, IconLink, IconTrash, Modal, Photo, Spinner, Star, toast } from '../components';

export default function ItemDetail() {
  const { t } = useI18n();
  const { listId = '', itemId = '' } = useParams();
  const { items, lists, loaded } = useData();
  const nav = useNavigate();
  const [ask, setAsk] = useState(false);

  const item = items.find((i) => i.id === itemId && i.listId === listId);
  const list = lists.find((l) => l.id === listId);
  if (!item) return loaded ? <main className="screen"><p className="muted center pad">{t('notFound')}</p></main> : <Spinner />;

  return (
    <main className="screen">
      <header className="topbar">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('back')}><IconBack /></button>
        <span />
        <button className="icon-btn" onClick={() => setAsk(true)} aria-label={t('deleteWish')}><IconTrash /></button>
      </header>
      <div className="detail-photo">
        <Photo src={item.image} seed={item.id} alt={item.title} />
        <Star size={44} className="photo-star" />
      </div>
      <div className="paper detail-card">
        <div>
          <h1 className="h2">{item.title}</h1>
          {item.price && <p className="price">{item.price}</p>}
        </div>
        {item.url && (
          <a className="icon-btn" href={item.url} target="_blank" rel="noreferrer" aria-label={t('openLink')}><IconLink /></a>
        )}
      </div>
      {item.note && <p className="note script">{item.note}</p>}
      <p className="muted">{t('inList')}: <strong>{list?.name}</strong> · {t(`cat_${item.category}`)}</p>
      {item.url && (
        <a className="btn btn-primary" href={item.url} target="_blank" rel="noreferrer">{t('openLink')}</a>
      )}
      {ask && (
        <Modal onClose={() => setAsk(false)}>
          <p className="modal-q">{t('deleteWishQ')}</p>
          <div className="row">
            <button className="btn btn-soft" onClick={() => setAsk(false)}>{t('cancel')}</button>
            <button
              className="btn btn-danger"
              onClick={async () => {
                try {
                  await deleteItem(listId, itemId);
                  nav(-1);
                } catch {
                  toast(t('errGeneric'));
                }
              }}
            >
              {t('delete')}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
