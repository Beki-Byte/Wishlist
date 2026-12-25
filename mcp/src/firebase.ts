// Zugriff auf Firebase im Namen der angemeldeten Person.
// Der Server hält keine eigenen Schlüssel: Er benutzt das Anmelde-Token der Person,
// deshalb gelten dieselben Datenbank-Regeln wie in der App.

export type FirebaseConfig = { apiKey: string; projectId: string; authDomain: string; appId?: string };

let configCache: FirebaseConfig | null = null;

// Nur für lokale Tests mit den Firebase-Emulatoren
let SECURETOKEN = 'https://securetoken.googleapis.com';
let FIRESTORE = 'https://firestore.googleapis.com';
export function useEmulators() {
  SECURETOKEN = 'http://127.0.0.1:9099/securetoken.googleapis.com';
  FIRESTORE = 'http://127.0.0.1:8080';
  configCache = { apiKey: 'demo-key', projectId: 'demo-wishlist', authDomain: 'localhost' };
}

// Öffentliche Web-Config, die Firebase Hosting unter /__/firebase/init.json bereitstellt
export async function firebaseConfig(appUrl: string): Promise<FirebaseConfig> {
  if (configCache) return configCache;
  const res = await fetch(`${appUrl}/__/firebase/init.json`);
  if (!res.ok) throw new Error(`Firebase-Config nicht erreichbar (${res.status})`);
  configCache = (await res.json()) as FirebaseConfig;
  return configCache;
}

export type Session = { uid: string; idToken: string; name: string; email: string };

const tokenCache = new Map<string, { idToken: string; exp: number }>();

function decodeJwt(token: string): Record<string, unknown> {
  const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(decodeURIComponent(escape(atob(part))));
}

// Tauscht das Refresh-Token gegen ein frisches ID-Token (gilt eine Stunde)
export async function exchangeRefreshToken(cfg: FirebaseConfig, refreshToken: string): Promise<Session> {
  const res = await fetch(`${SECURETOKEN}/v1/token?key=${encodeURIComponent(cfg.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
  });
  if (!res.ok) throw new Error('Die Anmeldung bei Wishlist ist abgelaufen. Bitte den Konnektor neu verbinden.');
  const data = (await res.json()) as { id_token: string; user_id: string };
  const claims = decodeJwt(data.id_token);
  const provider = (claims.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
  if (provider === 'anonymous') throw new Error('Gastkonten können nicht verbunden werden.');
  tokenCache.set(refreshToken, { idToken: data.id_token, exp: Number(claims.exp) * 1000 });
  return {
    uid: data.user_id,
    idToken: data.id_token,
    name: String(claims.name ?? ''),
    email: String(claims.email ?? ''),
  };
}

export async function idTokenFor(cfg: FirebaseConfig, refreshToken: string): Promise<string> {
  const cached = tokenCache.get(refreshToken);
  if (cached && cached.exp - Date.now() > 120_000) return cached.idToken;
  return (await exchangeRefreshToken(cfg, refreshToken)).idToken;
}

/* ---------- Firestore REST ---------- */

type Value =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { nullValue: null };

function toValue(v: unknown): Value {
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v === null || v === undefined) return { nullValue: null };
  return { stringValue: String(v) };
}

function fromValue(v: Record<string, unknown>): unknown {
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('timestampValue' in v) return v.timestampValue;
  return null;
}

type Doc = { name: string; fields?: Record<string, Record<string, unknown>> };

function fromDoc(doc: Doc): Record<string, unknown> & { id: string } {
  const out: Record<string, unknown> & { id: string } = { id: doc.name.split('/').pop()! };
  for (const [k, v] of Object.entries(doc.fields ?? {})) out[k] = fromValue(v);
  return out;
}

function autoId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export class Firestore {
  private root: string;
  private docsPrefix: string;
  constructor(
    private cfg: FirebaseConfig,
    private idToken: string,
  ) {
    this.docsPrefix = `projects/${cfg.projectId}/databases/(default)/documents`;
    this.root = `${FIRESTORE}/v1/${this.docsPrefix}`;
  }

  private async call<T>(url: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${this.idToken}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
    if (!res.ok) {
      const text = await res.text();
      if (res.status === 403) throw new Error('Kein Zugriff: Diese Liste gehört nicht zu deinem Konto.');
      if (res.status === 404) throw new Error('Nicht gefunden.');
      throw new Error(`Datenbankfehler ${res.status}: ${text.slice(0, 200)}`);
    }
    return (await res.json()) as T;
  }

  async query(parent: string, collectionId: string, field: string, value: unknown) {
    const rows = await this.call<{ document?: Doc }[]>(`${this.root}${parent}:runQuery`, {
      method: 'POST',
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: toValue(value) } },
        },
      }),
    });
    return rows.filter((r) => r.document).map((r) => fromDoc(r.document!));
  }

  async get(path: string) {
    return fromDoc(await this.call<Doc>(`${this.root}/${path}`));
  }

  async create(collectionPath: string, data: Record<string, unknown>): Promise<string> {
    const id = autoId();
    const fields: Record<string, Value> = {};
    for (const [k, v] of Object.entries(data)) fields[k] = toValue(v);
    await this.call(`${this.root}:commit`, {
      method: 'POST',
      body: JSON.stringify({
        writes: [
          {
            update: { name: `${this.docsPrefix}/${collectionPath}/${id}`, fields },
            updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { exists: false },
          },
        ],
      }),
    });
    return id;
  }

  async remove(path: string) {
    await this.call(`${this.root}/${path}`, { method: 'DELETE' });
  }
}
