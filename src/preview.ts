// Holt Titel, Bild und (wenn möglich) Preis zu einem Link über den kostenlosen Dienst Microlink.
export type Preview = { title: string; image: string; price: string; site: string };

const PRICE_RE = /(?:€\s?(\d{1,5}(?:[.,]\d{2})?))|(?:(\d{1,5}(?:[.,]\d{2})?)\s?(?:€|EUR|TL|₺))|(?:\$\s?(\d{1,5}(?:[.,]\d{2})?))/i;

export function extractUrl(text: string): string {
  const m = text.match(/https?:\/\/[^\s]+/i);
  return m ? m[0] : '';
}

export function findPrice(text: string): string {
  const m = text.match(PRICE_RE);
  if (!m) return '';
  return m[0].replace(/\s+/g, ' ').trim();
}

export async function fetchPreview(url: string): Promise<Preview> {
  const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
  const json = await res.json();
  if (json.status !== 'success') throw new Error('preview-failed');
  const d = json.data ?? {};
  const title: string = (d.title ?? '').toString().slice(0, 200);
  const desc: string = (d.description ?? '').toString();
  return {
    title,
    image: d.image?.url ?? d.logo?.url ?? '',
    price: findPrice(`${title} ${desc}`),
    site: d.publisher ?? new URL(url).hostname.replace(/^www\./, ''),
  };
}

// Bilder werden verkleinert direkt in der Datenbank gespeichert. So bleiben sie sichtbar,
// auch wenn z. B. Instagram-Bildlinks nach ein paar Tagen ablaufen.
const MAX = 520;

function toDataUrl(img: HTMLImageElement): string {
  const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function imageUrlToData(url: string): Promise<string> {
  // weserv.nl liefert das Bild mit CORS-Freigabe und schon verkleinert
  const proxied = `https://images.weserv.nl/?url=${encodeURIComponent(url)}&w=${MAX}&h=${MAX}&fit=inside&output=jpg`;
  return toDataUrl(await loadImage(proxied));
}

export async function fileToData(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    return toDataUrl(await loadImage(url));
  } finally {
    URL.revokeObjectURL(url);
  }
}
