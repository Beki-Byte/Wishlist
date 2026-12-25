import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useI18n } from './i18n';
import type { Item } from './data';

/* ---------- Hand-Look: gerissene Papierkanten ---------- */

// Kleiner deterministischer Zufall, damit jede Karte ihre eigene, aber stabile Kante hat
function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function tornEdge(seed: string, depth = 1.6): string {
  const r = rng(seed);
  const pts: string[] = [];
  const step = 4;
  for (let x = 0; x <= 100; x += step) pts.push(`${x}% ${(r() * depth).toFixed(2)}%`);
  for (let y = step; y <= 100; y += step) pts.push(`${(100 - r() * depth).toFixed(2)}% ${y}%`);
  for (let x = 100 - step; x >= 0; x -= step) pts.push(`${x}% ${(100 - r() * depth).toFixed(2)}%`);
  for (let y = 100 - step; y > 0; y -= step) pts.push(`${(r() * depth).toFixed(2)}% ${y}%`);
  return `polygon(${pts.join(',')})`;
}

export function tilt(seed: string, max = 1.4): number {
  return (rng(seed + 't')() * 2 - 1) * max;
}

/* ---------- Icons ---------- */

export function Star({ size = 28, style, className }: { size?: number; style?: CSSProperties; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={style} className={className} aria-hidden>
      <defs>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F3D77A" />
          <stop offset=".5" stopColor="#D4AF37" />
          <stop offset="1" stopColor="#A8831C" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.8l2.9 6.4 7 .7-5.3 4.7 1.6 6.9L12 16.9l-6.2 3.6 1.6-6.9L2.1 8.9l7-.7z"
        fill="url(#gold)"
        stroke="#9C7A1A"
        strokeWidth=".5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Heart({ size = 18, filled = false }: { size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.1 4c2.1 0 3.6 1.2 4.9 3 1.3-1.8 2.8-3 4.9-3 3.5 0 5.7 3.6 4.4 7.1-1.8 4.8-9.3 9.4-9.3 9.4z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const icon = (d: ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);
export const IconHome = () => icon(<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />);
export const IconStar = () => icon(<path d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.4 6L12 16.2 6.5 19.3l1.4-6L3.3 9.2l6.1-.6z" />);
export const IconBag = () => icon(<><path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>);
export const IconMore = () => icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.3-4 4.4-6 8-6s6.7 2 8 6" /></>);
export const IconBack = () => icon(<path d="M15 5l-7 7 7 7" />);
export const IconPlus = () => icon(<path d="M12 5v14M5 12h14" />);
export const IconLink = () => icon(<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>);
export const IconShare = () => icon(<><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></>);
export const IconSearch = () => icon(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></>);
export const IconDots = () => icon(<><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>);
export const IconChevron = () => icon(<path d="M9 5l7 7-7 7" />);
export const IconTrash = () => icon(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />);

/* ---------- Bausteine ---------- */

export function Logo({ size = 120 }: { size?: number }) {
  return <img src="/logo.jpg" alt="Wishlist" className="logo" style={{ width: size }} />;
}

export function BottomNav() {
  const { t } = useI18n();
  const nav = useNavigate();
  return (
    <nav className="bottom-nav">
      <NavLink to="/home" className="nav-item">
        <IconHome />
        <span>{t('navHome')}</span>
      </NavLink>
      <NavLink to="/lists" className="nav-item">
        <IconStar />
        <span>{t('navLists')}</span>
      </NavLink>
      <button className="nav-plus" onClick={() => nav('/add')} aria-label={t('addWish')}>
        <IconPlus />
      </button>
      <NavLink to="/discover" className="nav-item">
        <IconBag />
        <span>{t('navDiscover')}</span>
      </NavLink>
      <NavLink to="/more" className="nav-item">
        <IconMore />
        <span>{t('navMore')}</span>
      </NavLink>
    </nav>
  );
}

export function Photo({ src, seed, alt }: { src: string; seed: string; alt: string }) {
  return (
    <div className="photo" style={{ clipPath: tornEdge(seed, 1.2) }}>
      {src ? <img src={src} alt={alt} loading="lazy" /> : <div className="photo-empty"><Heart size={36} /></div>}
    </div>
  );
}

export function ItemCard({ item, onClick, index }: { item: Item; onClick: () => void; index: number }) {
  return (
    <button className="item-card" onClick={onClick} style={{ rotate: `${tilt(item.id)}deg` }}>
      <Photo src={item.image} seed={item.id} alt={item.title} />
      <span className="card-heart"><Heart size={20} /></span>
      {index % 3 === 0 && <Star size={26} className="card-star" />}
      <span className="card-title">{item.title}</span>
      {item.price && <span className="card-price">{item.price}</span>}
    </button>
  );
}

export function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal paper" onClick={(e) => e.stopPropagation()} style={{ clipPath: tornEdge('modal', 0.8) }}>
        {children}
      </div>
    </div>
  );
}

let toastSetter: ((s: string) => void) | null = null;
export function toast(msg: string) {
  toastSetter?.(msg);
}
export function Toaster() {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    toastSetter = setMsg;
    return () => {
      toastSetter = null;
    };
  }, []);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(''), 2400);
    return () => clearTimeout(id);
  }, [msg]);
  return msg ? <div className="toast">{msg}</div> : null;
}

export function Spinner() {
  return (
    <div className="center-screen">
      <Star size={40} className="spin" />
    </div>
  );
}
