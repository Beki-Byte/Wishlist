import { OAuthProvider, AuthorizationError, CimdFetchError, type OAuthHelpers } from '@cloudflare/workers-oauth-provider';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import { consentPage, messagePage, pickLang } from './consent';
import { exchangeRefreshToken, firebaseConfig, Firestore, idTokenFor, useEmulators } from './firebase';
import { fetchPreview, imageToDataUrl } from './preview';

type Env = { OAUTH_KV: KVNamespace; APP_URL: string; OAUTH_PROVIDER: OAuthHelpers; EMULATORS?: string };
type Props = { uid: string; rt: string; name: string };

const SCOPE = 'wishlist';
const CATEGORIES = ['fashion', 'beauty', 'books', 'tech', 'home', 'other'] as const;

/* ---------- Anmeldung + Zustimmung (/authorize) ---------- */

const authorizeHandler = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/') {
      return new Response(`Wishlist-Konnektor für Claude. Adresse: ${url.origin}/mcp`, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    if (url.pathname !== '/authorize') return new Response('Not found', { status: 404 });

    const oauth = env.OAUTH_PROVIDER;
    try {
      if (req.method === 'GET') {
        const request = await oauth.parseAuthRequest(req);
        const details = await oauth.describeConsent(request);
        const consent = await oauth.beginConsent(request);
        const cfg = await firebaseConfig(env.APP_URL);
        consent.headers.set('Content-Type', 'text/html; charset=utf-8');
        return new Response(consentPage(details, consent.handle, cfg, pickLang(req), env.APP_URL), { headers: consent.headers });
      }

      if (req.method === 'POST') {
        const form = await req.formData();
        const handle = String(form.get('handle') ?? '');
        if (form.get('decision') !== 'approve') {
          const denied = await oauth.denyConsent(req, handle);
          return new Response(null, { status: 302, headers: denied.headers });
        }
        const cfg = await firebaseConfig(env.APP_URL);
        let session;
        try {
          session = await exchangeRefreshToken(cfg, String(form.get('refreshToken') ?? ''));
        } catch (e) {
          return messagePage((e as Error).message);
        }
        const approved = await oauth.approveConsent(req, handle, { scope: [SCOPE] });
        const { redirectTo } = await oauth.completeAuthorization({
          request: approved.request,
          userId: session.uid,
          metadata: { name: session.name || session.email },
          scope: approved.request.scope,
          props: { uid: session.uid, rt: String(form.get('refreshToken')), name: session.name } satisfies Props,
        });
        approved.headers.set('Location', redirectTo);
        return new Response(null, { status: 302, headers: approved.headers });
      }
      return new Response('Method not allowed', { status: 405 });
    } catch (error) {
      if (error instanceof AuthorizationError && error.redirectTo) return Response.redirect(error.redirectTo, 302);
      if (error instanceof AuthorizationError) return messagePage(error.description ?? 'Ungültige Anfrage.');
      if (error instanceof CimdFetchError) return messagePage('Diese App konnte nicht geprüft werden.');
      throw error;
    }
  },
};

/* ---------- MCP-Server (/mcp) ---------- */

type ListDoc = { id: string; name?: unknown; ownerId?: unknown };
type ItemDoc = Record<string, unknown> & { id: string };

const text = (value: unknown) => ({ content: [{ type: 'text' as const, text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] });
const fail = (msg: string) => ({ content: [{ type: 'text' as const, text: msg }], isError: true });

function buildServer(env: Env, props: Props, db: Firestore) {
  const server = new McpServer({ name: 'wishlist', version: '1.0.0' });
  const shareUrl = (id: string) => `${env.APP_URL}/s/${id}`;

  const myLists = async () => (await db.query('', 'lists', 'ownerId', props.uid)) as ListDoc[];

  // Liste über ID, Teilen-Link oder Namen finden
  async function resolveList(ref: string): Promise<ListDoc> {
    const lists = await myLists();
    const idFromLink = ref.match(/\/s\/([A-Za-z0-9]+)/)?.[1];
    const needle = ref.trim().toLowerCase();
    const hit =
      lists.find((l) => l.id === (idFromLink ?? ref.trim())) ??
      lists.find((l) => String(l.name).toLowerCase() === needle) ??
      lists.find((l) => String(l.name).toLowerCase().includes(needle));
    if (!hit) {
      const names = lists.map((l) => `„${l.name}“`).join(', ') || 'keine';
      throw new Error(`Keine Liste „${ref}“ gefunden. Deine Listen: ${names}.`);
    }
    return hit;
  }

  const openItems = async (listId: string) =>
    ((await db.query(`/lists/${listId}`, 'items', 'purchased', false)) as ItemDoc[]).map((i) => ({
      id: i.id,
      title: i.title,
      price: i.price || undefined,
      url: i.url || undefined,
      note: i.note || undefined,
      category: i.category,
      createdAt: i.createdAt,
    }));

  server.registerTool(
    'get_lists',
    {
      title: 'Wunschlisten anzeigen',
      description: 'Zeigt alle eigenen Wunschlisten mit ID, Name, Anzahl offener Wünsche und Teilen-Link.',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      const lists = await myLists();
      const out = await Promise.all(
        lists.map(async (l) => ({ id: l.id, name: l.name, openWishes: (await openItems(l.id)).length, shareLink: shareUrl(l.id) })),
      );
      return text(out.length ? out : 'Noch keine Listen. Lege mit create_list eine an.');
    },
  );

  server.registerTool(
    'list_wishes',
    {
      title: 'Wünsche anzeigen',
      description:
        'Zeigt die offenen (noch nicht gekauften) Wünsche einer Liste oder aller Listen. Vor add_wish nutzen, um Doppelte zu vermeiden. Gekaufte Wünsche sind schon von der Liste verschwunden.',
      inputSchema: { list: z.string().optional().describe('Name, ID oder Teilen-Link der Liste. Leer = alle Listen.') },
      annotations: { readOnlyHint: true },
    },
    async ({ list }) => {
      const lists = list ? [await resolveList(list)] : await myLists();
      const out = await Promise.all(lists.map(async (l) => ({ list: l.name, listId: l.id, wishes: await openItems(l.id) })));
      return text(out);
    },
  );

  server.registerTool(
    'add_wish',
    {
      title: 'Wunsch hinzufügen',
      description:
        'Speichert einen Wunsch in einer Liste. Mit Link holt der Server Titel, Bild und Preis selbst; angegebene Werte haben Vorrang. Vorher mit list_wishes prüfen, ob der Wunsch schon drauf ist.',
      inputSchema: {
        list: z.string().describe('Name, ID oder Teilen-Link der Liste'),
        url: z.string().url().optional().describe('Produktlink (Shop, Instagram, …)'),
        title: z.string().max(200).optional(),
        price: z.string().max(30).optional().describe('z. B. "€49,99"'),
        note: z.string().max(300).optional().describe('Größe, Farbe, …'),
        category: z.enum(CATEGORIES).optional(),
      },
    },
    async (args) => {
      const target = await resolveList(args.list);
      const preview = args.url ? await fetchPreview(args.url) : { title: '', image: '', price: '' };
      const title = (args.title || preview.title || args.url?.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60) || '').trim();
      if (!title) return fail('Bitte einen Titel oder einen Link angeben.');
      const image = preview.image ? await imageToDataUrl(preview.image) : '';
      const id = await db.create(`lists/${target.id}/items`, {
        url: args.url ?? '',
        title: title.slice(0, 200),
        price: args.price ?? preview.price,
        note: args.note ?? '',
        category: args.category ?? 'other',
        image,
        purchased: false,
      });
      return text({
        saved: true,
        id,
        list: target.name,
        title,
        price: args.price ?? (preview.price || undefined),
        image: image ? 'gespeichert' : 'kein Bild gefunden',
      });
    },
  );

  server.registerTool(
    'delete_wish',
    {
      title: 'Wunsch löschen',
      description: 'Löscht einen Wunsch aus einer Liste. Die ID kommt aus list_wishes.',
      inputSchema: {
        list: z.string().describe('Name, ID oder Teilen-Link der Liste'),
        wish_id: z.string().describe('ID des Wunsches aus list_wishes'),
      },
      annotations: { destructiveHint: true },
    },
    async ({ list, wish_id }) => {
      const target = await resolveList(list);
      const item = await db.get(`lists/${target.id}/items/${wish_id}`).catch(() => null);
      if (!item) return fail('Diesen Wunsch gibt es in der Liste nicht.');
      await db.remove(`lists/${target.id}/items/${wish_id}`);
      return text({ deleted: true, title: item.title, list: target.name });
    },
  );

  server.registerTool(
    'create_list',
    {
      title: 'Liste anlegen',
      description: 'Legt eine neue Wunschliste an und gibt ihren Teilen-Link zurück.',
      inputSchema: { name: z.string().min(1).max(60) },
    },
    async ({ name }) => {
      const id = await db.create('lists', { name: name.trim(), ownerId: props.uid, ownerName: props.name });
      return text({ created: true, id, name, shareLink: shareUrl(id) });
    },
  );

  return server;
}

const mcpHandler = {
  async fetch(req: Request, env: Env, ctx: ExecutionContext & { props?: Props }): Promise<Response> {
    const props = ctx.props as Props;
    const cfg = await firebaseConfig(env.APP_URL);
    let idToken: string;
    try {
      idToken = await idTokenFor(cfg, props.rt);
    } catch (e) {
      return new Response((e as Error).message, { status: 401 });
    }
    const server = buildServer(env, props, new Firestore(cfg, idToken));
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    return transport.handleRequest(req);
  },
};

/* ---------- Zusammenbau ---------- */

const providers = new Map<string, OAuthProvider<Env>>();

export default {
  fetch(req: Request, env: Env, ctx: ExecutionContext) {
    if (env.EMULATORS === '1') useEmulators();
    // Die öffentliche Adresse steht erst nach dem Hochladen fest, deshalb aus der Anfrage
    const origin = new URL(req.url).origin;
    let provider = providers.get(origin);
    if (!provider) {
      provider = new OAuthProvider<Env>({
      apiRoute: '/mcp',
      apiHandler: mcpHandler as never,
      defaultHandler: authorizeHandler as never,
      authorizeEndpoint: '/authorize',
      tokenEndpoint: '/token',
      clientRegistrationEndpoint: '/register',
      scopesSupported: [SCOPE, 'offline_access'],
      requiredScopes: [SCOPE],
      clientIdMetadataDocumentEnabled: true,
      accessTokenTTL: 3600,
      resourceMetadata: { resource: `${origin}/mcp` },
      });
      providers.set(origin, provider);
    }
    return provider.fetch(req, env, ctx);
  },
};
