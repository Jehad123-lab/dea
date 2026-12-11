// Phase 4 (Round 92): the site's routes and their content, read from the page itself.
//
// A rebuild has to answer the same URLs as the site, with the same content, or it is a one-page picture of one page. The site's
// own links are the evidence for which URLs it has; a framework's own route record (`__NEXT_DATA__.page`) says which route the
// page that answered is. Each route is then visited once, and what it rendered is kept as content: its title, description,
// headings, paragraphs, images and same-origin links. That is what `content/*.json` is written from — the rendered data, since
// the server code that produced it cannot be seen from the browser (v5 chapter 3.5).
//
// Nothing is guessed: a link the page does not carry is not a route, a route whose page was not captured is a named gap, and a
// route list that is only each link's own href says so in its evidence.

import type { BrowserContext, Page } from 'playwright';

export interface RouteLink {
  href: string;
  text: string;
}

export interface RouteRow {
  /** the site's own path, normalised, as the rebuild's URL will be: `/`, `/works`, `/about?x` is kept as `/about` */
  path: string;
  /** the absolute URL the link pointed at */
  url: string;
  /** how this route was found: a link on the page, the framework's own route record, or the page that was read */
  source: 'link' | 'framework' | 'home';
  /** the link's own text, when a link found it */
  text: string;
}

export interface RouteContent {
  path: string;
  url: string;
  status: number;
  title: string;
  description: string;
  lang: string;
  headings: Array<{ level: number; text: string }>;
  paragraphs: string[];
  images: Array<{ src: string; alt: string }>;
  links: Array<{ href: string; text: string }>;
  /** true when the page answered and was read; false with `error` when it did not */
  captured: boolean;
  error: string | null;
  /** what the read saw of the framework's own routing, when it saw any */
  framework: string | null;
}

export interface RouteDoc {
  schema: 'dea.routes/1';
  url: string;
  home: string;
  routes: Array<RouteRow & { content: RouteContent | null }>;
  /** the same-origin links the page carried, whether or not they became routes (an anchor or a file is not a page) */
  links: number;
  /** how many routes were visited for their content */
  captured: number;
  limits: string[];
}

const SKIP_SCHEMES = /^(mailto:|tel:|sms:|javascript:|data:|blob:|file:)/i;
const ASSET = /\.(png|jpe?g|gif|webp|avif|svg|ico|css|js|mjs|json|xml|txt|pdf|zip|mp4|mp3|webm|woff2?|ttf|otf)$/i;

/**
 * A link's own path on the site, or null when the link is not the site's page: another origin, a scheme that is not http(s), a
 * `#` anchor, or a file. The query string is dropped (the same page) and so is a trailing slash, so `/works/` and `/works` are
 * one route and the list is the set of pages, not of spellings.
 */
export function sitePath(href: string, base: string): string | null {
  const raw = (href || '').trim();
  if (!raw || raw.startsWith('#') || SKIP_SCHEMES.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw, base);
  } catch {
    return null;
  }
  let origin: URL;
  try {
    origin = new URL(base);
  } catch {
    return null;
  }
  if (url.origin !== origin.origin) return null;
  if (ASSET.test(url.pathname)) return null;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  return path;
}

/**
 * The site's routes, from what the page carries: its links (in document order, first spelling wins) and its framework's own
 * route record. The home route is the page that was read, and it is first. A route found by a link keeps the link's own text;
 * a framework route keeps none, because the framework recorded none.
 */
export function routeList(input: { base: string; links: RouteLink[]; framework?: string[] }): RouteRow[] {
  const home: RouteRow = { path: '/', url: new URL(input.base).toString(), source: 'home', text: '' };
  const seen = new Map<string, RouteRow>();
  const add = (row: RouteRow) => {
    const cur = seen.get(row.path);
    if (!cur) {
      seen.set(row.path, row);
      return;
    }
    // a route found twice keeps the first evidence, but a link's text is better than none
    if (!cur.text && row.text) cur.text = row.text;
  };
  for (const page of input.framework ?? []) {
    const path = page.startsWith('/') ? page.replace(/\/+$/, '') || '/' : null;
    if (path && path !== '/') add({ path, url: new URL(path, input.base).toString(), source: 'framework', text: '' });
  }
  for (const link of input.links) {
    const path = sitePath(link.href, input.base);
    if (!path || path === '/') continue;
    add({ path, url: new URL(path, input.base).toString(), source: 'link', text: link.text });
  }
  return [home, ...[...seen.values()].sort((a, b) => (a.path === b.path ? 0 : a.path.localeCompare(b.path)))];
}

/** Read the links the page carries, and the framework's own route record when the page has one. */
export async function readRouteLinks(page: Page): Promise<{ links: RouteLink[]; framework: string[]; limits: string[] }> {
  const raw = (await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll('a[href]'))
      .slice(0, 4000)
      .map((a) => ({
        href: (a as HTMLAnchorElement).href,
        text: (a.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 120),
      }));
    const framework: string[] = [];
    const next = document.getElementById('__NEXT_DATA__');
    if (next?.textContent) {
      try {
        const j = JSON.parse(next.textContent) as { page?: string };
        if (typeof j.page === 'string') framework.push(j.page);
      } catch {
        /* the framework's own record was not JSON: nothing is claimed from it */
      }
    }
    // Next's client router keeps the current route as well (a soft navigation writes it here)
    const route = (window as unknown as { next?: { router?: { route?: string } } }).next?.router?.route;
    if (typeof route === 'string') framework.push(route);
    return { links, framework };
  })) as { links: RouteLink[]; framework: string[] };
  const limits: string[] = [];
  if (raw.links.length >= 4000) limits.push('the page carries more than 4000 links; the first 4000 were read');
  return { links: raw.links, framework: raw.framework, limits };
}

/** What one page rendered, as content a static rebuild can carry. */
export const ROUTE_CONTENT_SCRIPT = `(() => {
  const text = (el) => ((el && el.textContent) || '').trim().replace(/\\s+/g, ' ');
  const meta = (sel) => {
    const el = document.querySelector(sel);
    return el ? (el.getAttribute('content') || '').trim() : '';
  };
  const main = document.querySelector('main') || document.body;
  const headings = Array.from(document.querySelectorAll('h1, h2, h3'))
    .slice(0, 40)
    .map((h) => ({ level: Number(h.tagName.slice(1)), text: text(h).slice(0, 200) }))
    .filter((h) => h.text);
  const paragraphs = Array.from(main.querySelectorAll('p'))
    .map((p) => text(p))
    .filter((t) => t.length > 1)
    .slice(0, 60)
    .map((t) => t.slice(0, 600));
  const images = Array.from(main.querySelectorAll('img[src]'))
    .slice(0, 40)
    .map((i) => ({ src: i.currentSrc || i.src, alt: i.getAttribute('alt') || '' }));
  const links = Array.from(main.querySelectorAll('a[href]'))
    .slice(0, 200)
    .map((a) => ({ href: a.href, text: text(a).slice(0, 120) }));
  return {
    title: document.title || '',
    description: meta('meta[name="description"]') || meta('meta[property="og:description"]'),
    lang: document.documentElement.lang || '',
    headings,
    paragraphs,
    images,
    links,
  };
})()`;

/** Read one page's content now (the page has already loaded and settled). */
export async function readRouteContent(page: Page, path: string): Promise<RouteContent> {
  const base: Omit<RouteContent, 'path' | 'url' | 'status' | 'framework'> = (await page.evaluate(ROUTE_CONTENT_SCRIPT)) as Omit<
    RouteContent,
    'path' | 'url' | 'status' | 'framework'
  >;
  const framework = await page
    .evaluate(() => {
      const el = document.getElementById('__NEXT_DATA__');
      if (!el?.textContent) return null;
      try {
        const j = JSON.parse(el.textContent) as { page?: unknown };
        return typeof j.page === 'string' ? `__NEXT_DATA__.page = ${j.page}` : '__NEXT_DATA__';
      } catch {
        return '__NEXT_DATA__';
      }
    })
    .catch(() => null);
  return { path, url: page.url(), status: 0, ...base, captured: true, error: null, framework };
}

/**
 * Visit each route once and keep what it rendered. A route that fails to answer is kept with its error and `captured: false`
 * — the rebuild then has the route (its URL is the site's) but its content is a named gap, not an empty page presented as the
 * site's.
 */
export async function captureRoutes(
  context: BrowserContext,
  routes: RouteRow[],
  opts: { limit?: number; waitMs?: number; timeoutMs?: number; viewport?: { width: number; height: number } } = {},
): Promise<RouteContent[]> {
  const limit = opts.limit ?? 8;
  const out: RouteContent[] = [];
  // The page the design run measured may live in the context Playwright creates for `browser.newPage()`, which refuses
  // another page ("Please use browser.newContext()"). A route is then read in a context of its own, at the same viewport, and
  // that context is closed with the crawl.
  let ctx: BrowserContext = context;
  const state: { owned: BrowserContext | null } = { owned: null };
  const pageFor = async () => {
    try {
      return await ctx.newPage();
    } catch (e) {
      const browser = context.browser();
      if (state.owned || !browser) throw e;
      state.owned = await browser.newContext({ ...(opts.viewport ? { viewport: opts.viewport } : {}) });
      ctx = state.owned;
      return ctx.newPage();
    }
  };
  for (const r of routes.slice(0, limit)) {
    const page = await pageFor();
    try {
      const res = await page.goto(r.url, { waitUntil: 'load', timeout: opts.timeoutMs ?? 30_000 });
      await page.waitForTimeout(opts.waitMs ?? 1200);
      const content = await readRouteContent(page, r.path);
      content.status = res?.status() ?? 0;
      out.push(content);
    } catch (e) {
      out.push({
        path: r.path,
        url: r.url,
        status: 0,
        title: '',
        description: '',
        lang: '',
        headings: [],
        paragraphs: [],
        images: [],
        links: [],
        captured: false,
        error: String((e as Error)?.message ?? e)
          .split('\n')[0]
          .slice(0, 200),
        framework: null,
      });
    } finally {
      await page.close().catch(() => {});
    }
  }
  if (state.owned) await state.owned.close().catch(() => {});
  return out;
}

/** Everything the design run writes: the route list, and the content of the routes it visited. */
export async function readRoutes(page: Page, opts: { limit?: number; waitMs?: number; viewport?: { width: number; height: number } } = {}): Promise<RouteDoc> {
  const base = page.url();
  const { links, framework, limits } = await readRouteLinks(page);
  const rows = routeList({ base, links, framework });
  const homeContent = await readRouteContent(page, '/').catch(() => null);
  const rest = await captureRoutes(page.context(), rows.slice(1), { ...opts, viewport: opts.viewport ?? page.viewportSize() ?? undefined });
  const byPath = new Map(rest.map((c) => [c.path, c]));
  const routes = rows.map((r) => ({ ...r, content: r.path === '/' ? homeContent : (byPath.get(r.path) ?? null) }));
  if (rest.length < rows.length - 1)
    limits.push(
      `${rows.length - 1 - rest.length} route(s) were not visited for their content (limit ${opts.limit ?? 8}); their URLs are kept and their content is a gap`,
    );
  return {
    schema: 'dea.routes/1',
    url: base,
    home: '/',
    routes,
    links: links.length,
    captured: routes.filter((r) => r.content?.captured).length,
    limits,
  };
}
