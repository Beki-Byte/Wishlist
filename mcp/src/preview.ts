// Holt Titel, Bild und Preis zu einem Produktlink – wie der „Laden“-Button in der App.

export type Preview = { title: string; image: string; price: string };

const withTimeout = (ms: number) => AbortSignal.timeout(ms);

function meta(html: string, keys: string[]): string {
  for (const key of keys) {
    const re = new RegExp(
      `<meta[^>]+(?:property|name|itemprop)=["']${key}["'][^>]*content=["']([^"']+)["']|<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${key}["']`,
      'i',
    );
    const m = html.match(re);
    if (m) return decode(m[1] ?? m[2]);
  }
  return '';
}

function decode(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

const SYMBOL: Record<string, string> = { EUR: '€', USD: '$', GBP: '£', TRY: '₺' };

function formatPrice(amount: string, currency: string): string {
  if (!amount) return '';
  const n = Number(amount.replace(',', '.'));
  if (!Number.isFinite(n)) return amount;
  const sym = SYMBOL[currency.toUpperCase()] ?? currency;
  return `${sym}${n.toFixed(2).replace('.', ',')}`;
}

function priceInText(text: string): string {
  const m = text.match(/(?:€\s?\d{1,5}(?:[.,]\d{2})?)|(?:\d{1,5}(?:[.,]\d{2})?\s?(?:€|EUR|TL|₺))|(?:\$\s?\d{1,5}(?:[.,]\d{2})?)/i);
  return m ? m[0].replace(/\s+/g, ' ').trim() : '';
}

async function fromPage(url: string): Promise<Preview> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; WishlistBot/1.0; +https://wishlist-f8d95.web.app)',
      'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
    },
    redirect: 'follow',
    signal: withTimeout(6000),
  });
  if (!res.ok) return { title: '', image: '', price: '' };
  const html = (await res.text()).slice(0, 400_000);
  const title = meta(html, ['og:title', 'twitter:title']) || decode(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ?? '');
  const image = meta(html, ['og:image', 'og:image:secure_url', 'twitter:image']);
  const amount = meta(html, ['product:price:amount', 'og:price:amount', 'price']);
  const currency = meta(html, ['product:price:currency', 'og:price:currency', 'priceCurrency']) || 'EUR';
  let price = formatPrice(amount, currency);
  if (!price) {
    const ld = html.match(/"price"\s*:\s*"?(\d+(?:[.,]\d+)?)"?[\s\S]{0,80}?"priceCurrency"\s*:\s*"([A-Z]{3})"/);
    if (ld) price = formatPrice(ld[1], ld[2]);
  }
  return { title, image: image ? new URL(image, url).href : '', price };
}

async function fromMicrolink(url: string): Promise<Preview> {
  const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`, { signal: withTimeout(8000) });
  const json = (await res.json()) as { status: string; data?: { title?: string; description?: string; image?: { url?: string } } };
  if (json.status !== 'success' || !json.data) return { title: '', image: '', price: '' };
  const d = json.data;
  return { title: d.title ?? '', image: d.image?.url ?? '', price: priceInText(`${d.title ?? ''} ${d.description ?? ''}`) };
}

export async function fetchPreview(url: string): Promise<Preview> {
  const [page, micro] = await Promise.allSettled([fromPage(url), fromMicrolink(url)]);
  const a = page.status === 'fulfilled' ? page.value : { title: '', image: '', price: '' };
  const b = micro.status === 'fulfilled' ? micro.value : { title: '', image: '', price: '' };
  return {
    title: (a.title || b.title).slice(0, 200),
    image: a.image || b.image,
    price: a.price || b.price,
  };
}

// Bild verkleinert als data-URL, damit es nicht abläuft (z. B. bei Instagram)
export async function imageToDataUrl(imageUrl: string): Promise<string> {
  try {
    const proxied = `https://images.weserv.nl/?url=${encodeURIComponent(imageUrl)}&w=520&h=520&fit=inside&output=jpg&q=75`;
    const res = await fetch(proxied, { signal: withTimeout(8000) });
    if (!res.ok) return imageUrl;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > 450_000) return imageUrl;
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return `data:image/jpeg;base64,${btoa(bin)}`;
  } catch {
    return imageUrl;
  }
}
