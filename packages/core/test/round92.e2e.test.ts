import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchBrowser } from '../src/browser/open.ts';
import { readDomAndCss } from '../src/design/cdp.ts';
import { readDomOutline } from '../src/design/dom.ts';
import { readRouteLinks, readRoutes } from '../src/design/routes.ts';
import { siteFiles } from '../src/extract/codegen/gen.ts';
import { buildSitePlan } from '../src/extract/codegen/site.ts';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
};

/**
 * A server for the fixture and, under `/site`, for the generated site: each path maps to a file, so the routes the page links
 * to (`/works`, `/about`) answer exactly as the site's own routes do.
 */
async function serveMap(root: string): Promise<{ url: string; close: () => Promise<void> }> {
  const server: Server = createServer(async (req, res) => {
    try {
      const raw = normalize(decodeURIComponent((req.url ?? '/').split('?')[0].split('#')[0])).replace(/^(\.\.[/\\])+/, '');
      let file = join(root, raw);
      if (/\/$/.test(raw) || raw === '/' || !extname(raw)) file = join(root, `${raw.replace(/\/$/, '')}/index.html`);
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(() => r())) };
}

// Round 92, in a real browser: the site's stylesheets, DOM, routes and fonts, captured and written as a codebase.
//
// The unit tests prove each rule against fixtures. This proves the thing the phase is for: the stylesheet the design run
// captures, re-emitted by lightningcss, draws the page the same way in a browser (computed styles equal for the same DOM); the
// DOM's own ids and sections are the components' ids and sections; the routes the browser sees are the routes written; and a
// real font file's own licence bits are read.

const FONT_SRC = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf';

const APP_CSS = `
:root { --ink: #112233; --paper: #f4f1ec; }
html, body { margin: 0; background: var(--paper); color: var(--ink); font-family: "Site Sans", system-ui, sans-serif; }
#site-header { display: flex; align-items: center; gap: 24px; padding: 20px 40px; }
#site-header a { color: var(--ink); text-decoration: none; }
#home-goal { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24px; padding: 80px 40px; }
#home-goal h1 { font-size: 56px; line-height: 1.05; margin: 0; letter-spacing: -0.02em; }
.card { border: 1px solid rgb(17 34 51 / 20%); border-radius: 12px; padding: 16px; min-height: 120px; }
.card p { font-size: 18px; margin: 0 0 8px; }
@media (min-width: 768px) { #home-goal { padding: 120px 64px; } .card { padding: 24px; } }
@font-face { font-family: "Site Sans"; src: url("/fonts/LiberationSans-Regular.ttf") format("truetype"); font-weight: 400; font-display: swap; }
`;

const INLINE_CSS = `footer { padding: 40px; font-size: 13px; opacity: 0.7 }`;

const page = (title: string, body: string, inline = '') => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<meta name="description" content="${title} — a fixture" />
<link rel="stylesheet" href="/app.css" />
<style>${inline}</style>
</head>
<body>${body}</body>
</html>`;

const HOME = page(
  'Example Studio',
  `<header id="site-header">
    <a href="/">Home</a>
    <a href="/works">Work</a>
    <a href="/about">About</a>
  </header>
  <main>
    <section id="home-goal">
      <h1>Build what people remember</h1>
      <p>A studio for the web that moves.</p>
      <div class="card"><p>First card</p><a href="/works#one">Open</a></div>
      <div class="card"><p>Second card</p><a href="/works#two">Open</a></div>
      <div class="card"><p>Third card</p><a href="/works#three">Open</a></div>
    </section>
  </main>
  <footer><p>© Example Studio</p></footer>`,
  INLINE_CSS,
);

const WORKS = page('Works — Example Studio', `<main><section id="works"><h2>Selected work</h2><p>Atlas, 2026. A scroll-driven story.</p></section></main>`);

const ABOUT = page('About — Example Studio', `<main><section id="about"><h2>About the studio</h2><p>We build for the web.</p></section></main>`);

describe.skipIf(!process.env.DEA_E2E)('Round 92: stylesheets, DOM, routes and fonts on a real page', () => {
  let dir = '';
  let siteDir = '';
  let server: { url: string; close: () => Promise<void> } | null = null;
  let browser: Awaited<ReturnType<typeof launchBrowser>>['browser'] | null = null;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'dea-r92-'));
    await writeFile(join(dir, 'index.html'), HOME);
    for (const [route, html] of [
      ['works', WORKS],
      ['about', ABOUT],
    ] as const) {
      await mkdir(join(dir, route), { recursive: true });
      await writeFile(join(dir, route, 'index.html'), html);
    }
    await writeFile(join(dir, 'app.css'), APP_CSS);
    await mkdir(join(dir, 'fonts'), { recursive: true });
    if (existsSync(FONT_SRC)) await copyFile(FONT_SRC, join(dir, 'fonts', 'LiberationSans-Regular.ttf'));
    server = await serveMap(dir);
    browser = (await launchBrowser('chromium', true)).browser;
  }, 120_000);

  afterAll(async () => {
    await server?.close();
    await browser?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
    if (siteDir) await rm(siteDir, { recursive: true, force: true });
  });

  it('captures the stylesheet text, the DOM and the routes, and writes them as a site', async () => {
    const context = await browser?.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await context?.newPage();
    if (!p || !context || !server) return;
    try {
      await p.setViewportSize({ width: 1440, height: 900 });
      // the fixture's links are `/works` and `/about`; the files are works.html and about.html, so the serving map is written below
      await p.goto(server.url, { waitUntil: 'load' });
      const cdp = await p.context().newCDPSession(p);
      const domCss = await readDomAndCss(cdp);
      const sheets = domCss.sheets.map((s) => ({ url: s.url, inline: s.inline, text: s.text }));
      expect(sheets.length).toBeGreaterThanOrEqual(2);
      expect(sheets.some((s) => s.text.includes('#home-goal'))).toBe(true);
      const dom = await readDomOutline(p);
      expect(dom.elements.some((e) => e.id === 'site-header')).toBe(true);
      expect(dom.elements.filter((e) => e.tag === 'div' && e.cls.includes('card'))).toHaveLength(3);
      // the route list is read from the page's own links (and the site's routing map below serves each path)
      const links = await readRouteLinks(p);
      const routes = await readRoutes(p, { limit: 4, waitMs: 300 });
      expect(routes.routes.map((r) => r.path)).toEqual(['/', '/about', '/works']);
      expect(links.links.length).toBeGreaterThanOrEqual(3);
      const works = routes.routes.find((r) => r.path === '/works');
      expect(works?.content?.captured).toBe(true);
      expect(works?.content?.headings[0]?.text).toBe('Selected work');

      const fonts = existsSync(FONT_SRC)
        ? [{ family: 'Site Sans', weight: '400', style: 'normal', file: 'public/fonts/LiberationSans-Regular.ttf', source: FONT_SRC }]
        : [];
      const plan = await buildSitePlan({
        site: server.url,
        sheets,
        dom,
        routes,
        fonts,
        hero: { manifest: null, layerModule: "document.querySelector('#home-goal')" },
        target: 'next',
      });
      expect(plan.components.some((c) => c.name === 'HomeGoal' && c.id === 'home-goal')).toBe(true);
      expect(plan.wiring.find((w) => w.selector === '#home-goal')?.matched).toBe(true);
      if (fonts.length) {
        // the font's own bits decide; without fontTools on the machine the verdict is `unknown` with that reason, never a guess
        if (plan.fonts[0].metrics.error) expect(plan.fonts[0].verdict).toBe('unknown');
        else {
          expect(plan.fonts[0].verdict).toBe('installable');
          expect(plan.fonts[0].metrics.unitsPerEm).toBeGreaterThan(0);
        }
      }
      const out = siteFiles(plan);
      expect(out.files['site/styles/site.css']).toContain('@import');
      // Round 96: the landmark's measured subtree is rendered by ./Tree, and its child landmarks are the components it passes in
      expect(out.files['site/components/Main.tsx']).toContain('parts={{ HomeGoal');
      expect(out.files['site/app/works/page.tsx']).toContain('content/works.json');

      // the re-emitted CSS, served, draws the fixture's own DOM the same way
      siteDir = await mkdtemp(join(tmpdir(), 'dea-r92-site-'));
      for (const [name, text] of Object.entries(out.files)) {
        const rel = name.replace(/^site\//, '');
        await mkdir(join(siteDir, rel, '..'), { recursive: true });
        await writeFile(join(siteDir, rel), text);
      }
      const siteServer = await serveMap(siteDir);
      try {
        const qContext = await browser?.newContext({ viewport: { width: 1440, height: 900 } });
        const q = await qContext?.newPage();
        if (!q || !qContext) return;
        await q.setViewportSize({ width: 1440, height: 900 });
        await q.goto(server.url, { waitUntil: 'load' });
        const selectors = ['#home-goal', '#home-goal h1', '#home-goal p', '.card', '#site-header', 'footer'];
        const before = (await q.evaluate((sels) => {
          const out: Record<string, Record<string, string>> = {};
          for (const sel of sels) {
            const el = document.querySelector(sel);
            if (!el) continue;
            const cs = getComputedStyle(el);
            out[sel] = {
              display: cs.display,
              color: cs.color,
              fontSize: cs.fontSize,
              padding: cs.padding,
              gap: cs.gap,
              gridTemplateColumns: cs.gridTemplateColumns,
              fontFamily: cs.fontFamily,
            };
          }
          return out;
        }, selectors)) as Record<string, Record<string, string>>;
        // swap every stylesheet for the re-emitted one
        await q.evaluate((href) => {
          for (const el of Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))) el.remove();
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = href;
          document.head.appendChild(link);
        }, `${siteServer.url}/styles/site.css`);
        await q.waitForFunction(
          () => {
            const link = document.querySelector('link[rel="stylesheet"]') as HTMLLinkElement | null;
            return Boolean(link?.sheet);
          },
          null,
          { timeout: 10_000 },
        );
        const after = (await q.evaluate((sels) => {
          const out: Record<string, Record<string, string>> = {};
          for (const sel of sels) {
            const el = document.querySelector(sel);
            if (!el) continue;
            const cs = getComputedStyle(el);
            out[sel] = {
              display: cs.display,
              color: cs.color,
              fontSize: cs.fontSize,
              padding: cs.padding,
              gap: cs.gap,
              gridTemplateColumns: cs.gridTemplateColumns,
              fontFamily: cs.fontFamily,
            };
          }
          return out;
        }, selectors)) as Record<string, Record<string, string>>;
        await qContext.close();
        expect(Object.keys(after).length).toBe(Object.keys(before).length);
        // every declaration the page drew with is the re-emitted sheet's: same computed styles, selector by selector
        expect(after).toEqual(before);
      } finally {
        await siteServer.close();
      }
    } finally {
      await context.close();
    }
  }, 180_000);
});
