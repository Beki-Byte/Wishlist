import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CATEGORIES, useI18n, type Category } from '../i18n';
import { addItem, createList, useAuth, useData } from '../data';
import { extractUrl, fetchPreview, fileToData, imageUrlToData } from '../preview';
import { Heart, IconBack, IconLink, IconPlus, Photo, Star, toast } from '../components';
import { ListNameModal } from './Lists';

export default function AddItem() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { lists } = useData();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const fileRef = useRef<HTMLInputElement>(null);

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<Category>('other');
  const [image, setImage] = useState('');
  const [remoteImage, setRemoteImage] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newList, setNewList] = useState(false);
  const [lastLoaded, setLastLoaded] = useState('');

  // Erste Liste vorauswählen
  const didPick = useRef(false);
  useEffect(() => {
    if (!didPick.current && lists.length > 0) {
      didPick.current = true;
      setPicked([lists[0].id]);
    }
  }, [lists]);

  const load = async (raw: string) => {
    const link = extractUrl(raw) || raw.trim();
    if (!/^https?:\/\//i.test(link) || link === lastLoaded) return;
    setUrl(link);
    setLastLoaded(link);
    setLoading(true);
    setFailed(false);
    try {
      const p = await fetchPreview(link);
      if (p.title) setTitle(p.title);
      if (p.price) setPrice(p.price);
      if (p.image) {
        setRemoteImage(p.image);
        setImage(p.image);
      }
      if (!p.title && !p.image) setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  // Über "Teilen mit …" (z. B. aus Instagram) geöffnet
  useEffect(() => {
    const shared = [params.get('url'), params.get('text'), params.get('title')].filter(Boolean).join(' ');
    if (shared) load(shared);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pickFile = async (f?: File) => {
    if (!f) return;
    setRemoteImage('');
    setImage(await fileToData(f));
  };

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const save = async () => {
    if (picked.length === 0) return toast(t('pickList'));
    setSaving(true);
    try {
      let stored = image;
      if (remoteImage && image === remoteImage) {
        stored = await imageUrlToData(remoteImage).catch(() => remoteImage);
      }
      await addItem(picked, {
        url,
        title: title.trim() || url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60),
        price: price.trim(),
        note: note.trim(),
        category,
        image: stored,
      });
      nav(picked.length === 1 ? `/lists?l=${picked[0]}` : '/home', { replace: true });
    } catch {
      toast(t('errGeneric'));
      setSaving(false);
    }
  };

  const canSave = (title.trim() || url) && picked.length > 0 && !saving;

  return (
    <main className="screen add">
      <header className="topbar">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label={t('back')}><IconBack /></button>
        <h1 className="h2">{t('addWish')}</h1>
        <span className="icon-btn ghost" />
      </header>

      <label className="search link-input">
        <IconLink />
        <input
          type="url"
          inputMode="url"
          placeholder={t('pasteLink')}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onPaste={(e) => {
            const v = e.clipboardData.getData('text');
            setTimeout(() => load(v));
          }}
          onBlur={() => url && load(url)}
        />
        <button className="chip on" onClick={() => load(url)} disabled={!url || loading}>
          {loading ? t('loading') : t('loadPreview')}
        </button>
      </label>
      {failed && <p className="info">{t('previewFailed')}</p>}

      <div className="detail-photo">
        <Photo src={image} seed={url || 'new'} alt={title} />
        <Star size={44} className="photo-star" />
        <button className="photo-change" onClick={() => fileRef.current?.click()}>
          {image ? t('changePhoto') : t('photo')}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
      </div>

      <div className="paper card-fields">
        <input className="field-title" placeholder={t('title')} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        <input className="field-price" placeholder={`${t('price')} (€49,99)`} value={price} onChange={(e) => setPrice(e.target.value)} maxLength={30} />
        <input className="field-note" placeholder={`${t('note')}: ${t('notePh')}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </div>

      <p className="label">{t('category')}</p>
      <div className="chips wrap">
        {CATEGORIES.map((c) => (
          <button key={c} className={`chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>
            {t(`cat_${c}`)}
          </button>
        ))}
      </div>

      <p className="label">{t('saveInLists')}</p>
      <div className="paper pick-lists">
        {lists.map((l) => (
          <label key={l.id} className={`pick ${picked.includes(l.id) ? 'on' : ''}`}>
            <input type="checkbox" checked={picked.includes(l.id)} onChange={() => toggle(l.id)} />
            <span className="tick" />
            {l.name}
          </label>
        ))}
        <button className="pick add-list" onClick={() => setNewList(true)}>
          <IconPlus /> {t('newList')}
        </button>
      </div>

      <button className="btn btn-primary save-btn" onClick={save} disabled={!canSave}>
        {saving ? t('loading') : t('save')} <Heart size={18} />
      </button>

      {newList && user && (
        <ListNameModal
          onClose={() => setNewList(false)}
          onSave={async (n) => {
            const id = await createList(user, n);
            setPicked((p) => [...p, id]);
          }}
        />
      )}
    </main>
  );
}
