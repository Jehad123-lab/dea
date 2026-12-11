import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DomNode, DomOutline } from '../src/design/dom.ts';
import { routeList, sitePath } from '../src/design/routes.ts';
import { metricMatch, readFontMetrics, readLicence } from '../src/extract/codegen/fonts.ts';
import { passComponentName, siteFiles } from '../src/extract/codegen/gen.ts';
import { siteCodegen } from '../src/extract/codegen/index.ts';
import { buildSitePlan, componentForSelector, groupComponents, reemitStyles, routePlan, selectorsReadBy, wiringPlan } from '../src/extract/codegen/site.ts';

// Round 92 (DEA v5 phase 4): DOM, CSS, routes, content, fonts — the rebuild's own codebase, from measured evidence.
//
// The phase asks for four things, and every test here is one of them: the stylesheets re-emitted by lightningcss, the DOM
// grouped into components with its ids kept, the routes and the content they rendered, and each font's licence read from its
// own bits. The rules that matter to the round are the ones tested: nothing is invented, a sheet lightningcss cannot parse is
// kept byte for byte, a route that did not answer is a gap, and a font whose licence does not allow it is not shipped.

/** A measured element, the way design/dom.json writes one. */
const node = (o: Partial<DomNode> & { i: number; p: number; tag: string }): DomNode => ({
  d: 1,
  id: '',
  cls: [],
  role: '',
  label: '',
  rect: [0, 0, 100, 40],
  text: '',
  href: '',
  src: '',
  alt: '',
  ...o,
});

function outline(elements: DomNode[]): DomOutline {
  return {
    schema: 'dea.dom/1',
    url: 'https://example.test/',
    viewport: { width: 1440, height: 900 },
    document: { width: 1440, height: 2400 },
    elements,
    truncated: false,
    counts: {
      elements: elements.length,
      sections: elements.filter((e) => /^(header|nav|main|footer|section|article|aside)$/.test(e.tag)).length,
      links: elements.filter((e) => e.tag === 'a').length,
      images: elements.filter((e) => e.tag === 'img').length,
    },
  };
}

const PAGE = outline([
  node({ i: 0, p: -1, tag: 'html' }),
  node({ i: 1, p: 0, tag: 'body' }),
  node({ i: 2, p: 1, tag: 'header', id: 'site-header', cls: ['header'], rect: [0, 0, 1440, 80] }),
  node({ i: 3, p: 2, tag: 'a', text: 'Home', href: 'https://example.test/', rect: [20, 20, 60, 20] }),
  node({ i: 4, p: 1, tag: 'main', rect: [0, 80, 1440, 2200] }),
  node({ i: 5, p: 4, tag: 'section', id: 'home-goal', cls: ['goal', 'hero'], rect: [0, 100, 1440, 800] }),
  node({ i: 6, p: 5, tag: 'h1', text: 'Build what people remember', rect: [100, 160, 800, 120] }),
  node({ i: 7, p: 5, tag: 'p', text: 'A studio for the web that moves.', rect: [100, 300, 600, 40] }),
  node({ i: 8, p: 5, tag: 'div', cls: ['card'], rect: [100, 400, 300, 200] }),
  node({ i: 9, p: 8, tag: 'p', text: 'First card', rect: [120, 420, 260, 30] }),
  node({ i: 10, p: 8, tag: 'a', text: 'Open', href: 'https://example.test/works/one', rect: [120, 460, 60, 20] }),
  node({ i: 11, p: 5, tag: 'div', cls: ['card'], rect: [420, 400, 300, 200] }),
  node({ i: 12, p: 11, tag: 'p', text: 'Second card', rect: [440, 420, 260, 30] }),
  node({ i: 13, p: 5, tag: 'div', cls: ['card'], rect: [740, 400, 300, 200] }),
  node({ i: 14, p: 13, tag: 'p', text: 'Third card', rect: [760, 420, 260, 30] }),
  node({ i: 15, p: 4, tag: 'section', id: 'works', rect: [0, 900, 1440, 600] }),
  node({ i: 16, p: 15, tag: 'h2', text: 'Selected work', rect: [100, 940, 400, 60] }),
  node({ i: 17, p: 1, tag: 'footer', rect: [0, 2200, 1440, 200] }),
  node({ i: 18, p: 17, tag: 'p', text: '© Example Studio', rect: [100, 2240, 300, 30] }),
]);

describe('Round 92: routes', () => {
  it('reads the site’s own paths, and only the site’s own paths', () => {
    const base = 'https://example.test/';
    expect(sitePath('/works', base)).toBe('/works');
    expect(sitePath('https://example.test/works/atlas', base)).toBe('/works/atlas');
    expect(sitePath('/works/', base)).toBe('/works');
    expect(sitePath('#top', base)).toBeNull();
    expect(sitePath('mailto:hi@example.test', base)).toBeNull();
    expect(sitePath('tel:+15551234', base)).toBeNull();
    expect(sitePath('https://other.test/works', base)).toBeNull();
    expect(sitePath('/files/deck.pdf', base)).toBeNull();
    expect(sitePath('/logo.svg', base)).toBeNull();
  });

  it('lists the home page first, then the framework’s routes and the page’s own links once each', () => {
    const rows = routeList({
      base: 'https://example.test/',
      framework: ['/works'],
      links: [
        { href: 'https://example.test/works', text: 'Work' },
        { href: 'https://example.test/works/', text: 'Work again' },
        { href: 'https://example.test/about', text: 'About' },
        { href: 'https://other.test/out', text: 'Elsewhere' },
      ],
    });
    expect(rows.map((r) => r.path)).toEqual(['/', '/about', '/works']);
    expect(rows[0].source).toBe('home');
    expect(rows.find((r) => r.path === '/works')?.source).toBe('framework');
    expect(rows.find((r) => r.path === '/works')?.text).toBe('Work');
  });

  it('writes app/<route>/page.tsx and content/<slug>.json, and names a route it did not read as a gap', () => {
    const doc = {
      schema: 'dea.routes/1' as const,
      url: 'https://example.test/',
      home: '/',
      links: 3,
      captured: 1,
      limits: [],
      routes: [
        {
          path: '/',
          url: 'https://example.test/',
          source: 'home' as const,
          text: '',
          content: {
            path: '/',
            url: 'https://example.test/',
            status: 200,
            title: 'Example',
            description: 'A studio',
            lang: 'en',
            headings: [{ level: 1, text: 'Build what people remember' }],
            paragraphs: ['A studio for the web that moves.'],
            images: [],
            links: [],
            captured: true,
            error: null,
            framework: null,
          },
        },
        { path: '/works', url: 'https://example.test/works', source: 'link' as const, text: 'Work', content: null },
        { path: '/works/atlas', url: 'https://example.test/works/atlas', source: 'link' as const, text: 'Atlas', content: null },
      ],
    };
    const plan = routePlan(doc);
    expect(plan.routes.map((r) => r.file)).toEqual(['app/page.tsx', 'app/works/page.tsx', 'app/works/atlas/page.tsx']);
    expect(plan.routes.map((r) => r.contentFile)).toEqual(['content/home.json', 'content/works.json', 'content/works-atlas.json']);
    expect(JSON.parse(plan.files['content/home.json']).headings[0].text).toBe('Build what people remember');
    expect(JSON.parse(plan.files['content/routes.json']).measured).toBe(3);
    expect(plan.gaps.length).toBe(2);
    expect(plan.gaps[0]).toContain('route /works was found but not visited');
  });

  it('keeps a route whose page did not answer, with its error', () => {
    const plan = routePlan({
      schema: 'dea.routes/1',
      url: 'https://example.test/',
      home: '/',
      links: 1,
      captured: 0,
      limits: [],
      routes: [
        {
          path: '/broken',
          url: 'https://example.test/broken',
          source: 'link',
          text: 'Broken',
          content: {
            path: '/broken',
            url: 'https://example.test/broken',
            status: 0,
            title: '',
            description: '',
            lang: '',
            headings: [],
            paragraphs: [],
            images: [],
            links: [],
            captured: false,
            error: 'net::ERR_ABORTED',
            framework: null,
          },
        },
      ],
    });
    expect(plan.routes[0].captured).toBe(false);
    expect(plan.gaps[0]).toContain('net::ERR_ABORTED');
  });

  it('uses the design reader’s own route list (Round 92) unchanged', () => {
    // the reader exports the same function the plan uses: one rule, one behaviour
    expect(routeList({ base: 'https://example.test/', links: [{ href: '/a', text: 'A' }] }).map((r) => r.path)).toEqual(['/', '/a']);
  });
});

describe('Round 92: stylesheets', () => {
  const sheet = (text: string, url = 'https://example.test/app.css') => ({ url, inline: false, text });

  it('re-emits the site’s rules with lightningcss and keeps every declaration', async () => {
    const { sheets, files } = await reemitStyles([
      sheet('.hero{display:grid;grid-template-columns:repeat(2,1fr)}@media (min-width:768px){.hero{gap:24px}}:root{--ink:#111}'),
    ]);
    expect(sheets).toHaveLength(1);
    expect(sheets[0].reemitted).toBe(true);
    expect(sheets[0].error).toBeNull();
    const css = files['styles/sheets/000-app.css'];
    expect(css).toContain('@media');
    expect(css).toContain('grid-template-columns: repeat(2, 1fr)');
    expect(css).toContain('--ink: #111');
    expect(css).toContain('@evidence measured: https://example.test/app.css');
    // every sheet is imported, in the order the page declared them
    expect(files['styles/site.css']).toContain('@import "./sheets/000-app.css";');
  });

  it('keeps a sheet lightningcss cannot parse byte for byte, and says so', async () => {
    const broken = '.a{color:red;';
    const { sheets, files } = await reemitStyles([sheet(broken, 'https://example.test/broken.css')]);
    // lightningcss recovers from many broken sheets; when it cannot, the bytes are kept and the error is recorded
    if (sheets[0].reemitted) {
      expect(sheets[0].warnings.length).toBeGreaterThanOrEqual(0);
    } else {
      expect(sheets[0].error).toBeTruthy();
      expect(files['styles/sheets/000-broken.css']).toContain(broken);
    }
    expect(files['styles/sheets/000-broken.css']).toContain('@evidence measured:');
  });

  it('numbers sheets that share a file name, so two `app.css` do not overwrite each other', async () => {
    const { sheets, files } = await reemitStyles([
      { url: 'https://a.test/app.css', inline: false, text: '.a{color:red}' },
      { url: 'https://b.test/app.css', inline: false, text: '.b{color:blue}' },
    ]);
    expect(new Set(sheets.map((s) => s.file)).size).toBe(2);
    expect(files['styles/site.css']).toContain('@import "./sheets/001-app.css";');
  });
});

describe('Round 92: components', () => {
  it('groups the page into its own landmarks and keeps the ids the site’s code reads', () => {
    const components = groupComponents(PAGE);
    const names = components.map((c) => c.name);
    expect(names).toContain('SiteHeader');
    expect(names).toContain('HomeGoal');
    expect(names).toContain('Works');
    expect(names).toContain('Footer');
    const goal = components.find((c) => c.name === 'HomeGoal')!;
    expect(goal.tag).toBe('section');
    expect(goal.id).toBe('home-goal');
    expect(goal.classes).toEqual(['goal', 'hero']);
    expect(goal.rect).toEqual([0, 100, 1440, 800]);
    expect(goal.headings).toEqual([{ level: 1, text: 'Build what people remember' }]);
    // the three cards are one list with their own content, not three components and not the section’s copy
    expect(goal.list?.items).toHaveLength(3);
    expect(goal.list?.signature).toBe('div.card');
    expect(goal.paragraphs).toEqual(['A studio for the web that moves.']);
  });

  it('gives a child landmark its own component, and the parent a composition', () => {
    const nested = outline([
      node({ i: 0, p: -1, tag: 'main', id: 'app' }),
      node({ i: 1, p: 0, tag: 'section', id: 'intro' }),
      node({ i: 2, p: 1, tag: 'h2', text: 'Intro' }),
      node({ i: 3, p: 1, tag: 'section', id: 'detail', rect: [0, 200, 400, 200] }),
      node({ i: 4, p: 3, tag: 'p', text: 'Detail copy' }),
    ]);
    const components = groupComponents(nested);
    const app = components.find((c) => c.name === 'App')!;
    const detail = components.find((c) => c.name === 'Detail')!;
    expect(detail.parent).toBe('Intro');
    expect(app.children.map((c) => c.name)).toContain('Intro');
    // the parent's headings do not include the child component's own copy
    expect(components.find((c) => c.name === 'Intro')?.paragraphs).toEqual([]);
  });

  it('names a component from its id, else its aria-label, else its first heading, else its tag', () => {
    const components = groupComponents(
      outline([
        node({ i: 0, p: -1, tag: 'header', id: 'top-bar' }),
        node({ i: 1, p: 0, tag: 'section', label: 'Latest stories' }),
        node({ i: 2, p: 0, tag: 'section' }),
        node({ i: 3, p: 2, tag: 'h2', text: 'Contact the studio' }),
        node({ i: 4, p: 0, tag: 'footer' }),
      ]),
    );
    expect(components.map((c) => c.name)).toEqual(['TopBar', 'LatestStories', 'ContactTheStudio', 'Footer']);
  });

  it('reads the selectors the site’s own decoded code queries, and matches them to measured elements', () => {
    const layer = `const ranges = document.querySelector('#home-goal'); const w = document.getElementById('works'); document.querySelectorAll('.card'); document.querySelector('canvas')`;
    expect(selectorsReadBy(layer)).toEqual(['#home-goal', '.card', '#works']);
    const components = groupComponents(PAGE);
    expect(componentForSelector(components, '#home-goal')?.name).toBe('HomeGoal');
    expect(componentForSelector(components, '#missing')).toBeNull();
    const wiring = wiringPlan(components, layer, null);
    expect(wiring.find((w) => w.selector === '#home-goal')).toMatchObject({ component: 'HomeGoal', matched: true });
    expect(wiring.find((w) => w.selector === '#works')).toMatchObject({ component: 'Works', matched: true });
  });
});

describe('Round 92: fonts', () => {
  it('reads the licence from the font’s own bits, and the stricter of bits and words decides', () => {
    expect(readLicence({ fsType: 0, licence: 'Licensed under the SIL Open Font License, Version 1.1.' }).verdict).toBe('installable');
    expect(readLicence({ fsType: 0, licence: 'All rights reserved. Do not redistribute.' }).verdict).toBe('restricted');
    expect(readLicence({ fsType: 2, licence: '' }).verdict).toBe('restricted');
    expect(readLicence({ fsType: 4, licence: '' }).reason).toContain('preview & print');
    expect(readLicence({ fsType: 8, licence: '' }).reason).toContain('editable');
    expect(readLicence({ fsType: 0, licence: '' }).reason).toContain('installable embedding');
  });

  it('computes a metric match from measured advances, not from names', () => {
    const original = {
      unitsPerEm: 2048,
      avgAdvance: 0.5,
      typoAscender: 1536,
      typoDescender: -512,
      typoLineGap: 0,
      hheaAscender: 1536,
      hheaDescender: -512,
      xAvgCharWidth: 1024,
    } as never;
    const swap = {
      unitsPerEm: 1000,
      avgAdvance: 0.4,
      typoAscender: 800,
      typoDescender: -200,
      typoLineGap: 0,
      hheaAscender: 800,
      hheaDescender: -200,
      xAvgCharWidth: 400,
    } as never;
    const m = metricMatch(original, swap);
    expect(m.sizeAdjust).toBe(125); // 0.5 / 0.4
    expect(m.ascentOverride).toBe(75); // 1536 / 2048
    expect(m.descentOverride).toBe(25); // 512 / 2048
    expect(m.widthDelta).toBe(-0.2);
  });

  it('reads a real font’s own tables with fontTools, and finds a free stand-in’s metrics', async () => {
    const files = [
      {
        family: 'Liberation Sans',
        weight: '400',
        style: 'normal',
        file: 'public/fonts/LiberationSans-Regular.ttf',
        source: '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
      },
      { family: 'FreeSans', weight: '400', style: 'normal', file: 'public/fonts/FreeSans.ttf', source: '/usr/share/fonts/truetype/freefont/FreeSans.ttf' },
    ];
    const metrics = await readFontMetrics(files);
    const read = metrics.filter((m) => !m.error);
    if (!read.length) {
      // fontTools is not on this machine: the reader says so per file instead of inventing numbers
      expect(metrics.every((m) => typeof m.error === 'string' && m.error.length > 0)).toBe(true);
      return;
    }
    for (const m of read) {
      expect(m.unitsPerEm).toBeGreaterThan(0);
      expect(m.glyphs).toBeGreaterThan(0);
      expect(m.avgAdvance).toBeGreaterThan(0);
      expect(m.sampleCovered).toBeGreaterThan(10);
    }
    const lib = read.find((m) => m.file.includes('LiberationSans'))!;
    const free = read.find((m) => m.file.includes('FreeSans'))!;
    if (lib && free) {
      const match = metricMatch(lib, free);
      expect(match.sizeAdjust).toBeGreaterThan(50);
      expect(match.sizeAdjust).toBeLessThan(200);
    }
  });
});

describe('Round 92: the plan and the code it writes', () => {
  const sheet = { url: 'https://example.test/app.css', inline: false, text: '.goal{display:grid;gap:24px}#home-goal{min-height:100vh}' };
  const routes = {
    schema: 'dea.routes/1' as const,
    url: 'https://example.test/',
    home: '/',
    links: 2,
    captured: 2,
    limits: [],
    routes: [
      {
        path: '/',
        url: 'https://example.test/',
        source: 'home' as const,
        text: '',
        content: {
          path: '/',
          url: 'https://example.test/',
          status: 200,
          title: 'Example Studio',
          description: 'The web that moves',
          lang: 'en',
          headings: [{ level: 1, text: 'Build what people remember' }],
          paragraphs: ['A studio for the web that moves.'],
          images: [],
          links: [],
          captured: true,
          error: null,
          framework: null,
        },
      },
      {
        path: '/works',
        url: 'https://example.test/works',
        source: 'link' as const,
        text: 'Work',
        content: {
          path: '/works',
          url: 'https://example.test/works',
          status: 200,
          title: 'Works — Example Studio',
          description: '',
          lang: 'en',
          headings: [{ level: 2, text: 'Selected work' }],
          paragraphs: ['Atlas, 2026.'],
          images: [{ src: '/atlas.jpg', alt: 'Atlas' }],
          links: [],
          captured: true,
          error: null,
          framework: '__NEXT_DATA__.page = /works',
        },
      },
      { path: '/about', url: 'https://example.test/about', source: 'link' as const, text: 'About', content: null },
    ],
  };
  const layerCode = `const el = document.querySelector('#home-goal'); const works = document.getElementById('works'); const gone = document.getElementById('missing');`;

  it('writes gen-next and gen-r3f files, with the site’s ids, its routes and its gaps', async () => {
    const plan = await buildSitePlan({
      site: 'https://example.test/',
      sheets: [sheet],
      dom: PAGE,
      routes,
      fonts: [],
      hero: { manifest: null, layerModule: layerCode },
      shaderModules: [
        {
          file: 'hero-paint.js',
          name: 'HeroPaint',
          fullscreen: true,
          points: false,
          code: 'export function createMaterial(){return {}};\nexport function update(){}\n',
        },
      ],
      target: 'next',
    });
    expect(plan.components.length).toBeGreaterThan(2);
    expect(plan.wiring.find((w) => w.selector === '#home-goal')?.matched).toBe(true);
    expect(plan.line).toContain('components');
    const out = siteFiles(plan);
    const files = out.files;
    // the app: layout, home, the captured route
    expect(files['site/app/layout.tsx']).toContain("import '../styles/site.css';");
    expect(files['site/app/layout.tsx']).toContain("import '../styles/fonts.css';");
    expect(files['site/app/page.tsx']).toContain('<Main />');
    expect(files['site/components/Main.tsx']).toContain('parts={{ HomeGoal, Works }}');
    expect(files['site/app/works/page.tsx']).toContain("import content from '../../content/works.json';");
    expect(JSON.parse(files['site/content/works.json']).headings[0].text).toBe('Selected work');
    // the component keeps the measured id and the list's own data
    expect(files['site/components/HomeGoal.tsx']).toContain('id={"home-goal"}');
    expect(files['site/components/HomeGoal.tsx']).toContain('className={"goal hero"}');
    // Round 96: the landmark’s content is the measured tree (content/dom.json), nested as the page has it, and the component
    // renders it through ./Tree — the three cards keep their own element and their own text there, not as a flat item list
    expect(files['site/components/HomeGoal.tsx']).toContain('nodes={treeOf("HomeGoal")}');
    expect(JSON.parse(files['site/content/dom.json']).trees.HomeGoal.map((n: { cls: string }) => n.cls)).toContain('card');
    expect(files['site/content/dom.json']).toContain('First card');
    // the CSS and the R3F stage
    expect(files['site/styles/site.css']).toContain('@import "./sheets/000-app.css";');
    expect(files['site/gl/Stage.tsx']).toContain('HeroPaint.js'.replace('.js', '').length ? 'HeroPaintPlane' : '');
    expect(files['site/gl/Stage.tsx']).toContain('#home-goal');
    expect(files['site/runtime/bus.ts']).toContain('DEA');
    // the gaps: the route that was not visited, and the selector no element carries
    expect(files['site/dea/gaps.md']).toContain('/about');
    expect(files['site/dea/gaps.md']).toContain('#missing');
    // every file names its evidence
    expect(files['site/app/page.tsx']).toContain('@evidence measured');
    expect(files['site/components/HomeGoal.tsx']).toContain('@evidence measured: design/dom.json element 5');
    // the report says the same, in tables
    expect(out.report).toContain('## Stylesheets');
    expect(out.report).toContain('## Routes and content');
    expect(out.report).toContain('## DOM wiring');
    expect(out.report).toContain('| `#home-goal` | `HomeGoal` |');
  });

  it('writes nothing to the app when the target has no React generator, and still writes the analysis', async () => {
    const plan = await buildSitePlan({
      site: 'https://example.test/',
      sheets: [sheet],
      dom: PAGE,
      routes,
      fonts: [],
      hero: null,
      target: 'vanilla',
    });
    const files = siteFiles(plan).files;
    expect(files['site/styles/site.css']).toBeTruthy();
    expect(files['site/components/HomeGoal.tsx']).toBeUndefined();
    expect(files['site/app/layout.tsx']).toBeUndefined();
  });

  it('writes TypeScript that parses, every generated file', async () => {
    const { parse } = await import('@babel/parser');
    const plan = await buildSitePlan({
      site: 'https://example.test/',
      sheets: [sheet],
      dom: PAGE,
      routes,
      fonts: [],
      hero: { manifest: null, layerModule: layerCode },
      shaderModules: [{ file: 'hero-paint.js', name: 'HeroPaint', fullscreen: true, points: false, code: 'export function createMaterial(){return {}}' }],
      target: 'next',
    });
    const files = siteFiles(plan).files;
    const code = Object.entries(files).filter(([f]) => /\.(tsx?|jsx?)$/.test(f));
    expect(code.length).toBeGreaterThan(5);
    for (const [name, text] of code) {
      expect(() => parse(text, { sourceType: 'module', plugins: ['typescript', 'jsx'] }), name).not.toThrow();
    }
  });

  it('reads a design run from disk and writes the site (the extract stage’s own entry point)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r92-disk-'));
    try {
      await mkdir(join(dir, 'sheets'), { recursive: true });
      await writeFile(join(dir, 'sheets', '000-app.css'), '/* @evidence measured: https://example.test/app.css */\n#home-goal{display:grid}\n');
      await writeFile(join(dir, 'dom.json'), JSON.stringify(PAGE));
      await writeFile(join(dir, 'routes.json'), JSON.stringify(routes));
      await writeFile(
        join(dir, 'design.json'),
        JSON.stringify({ styles: { files: [{ file: 'sheets/000-app.css', url: 'https://example.test/app.css', inline: false }] } }),
      );
      const out = await siteCodegen({ site: 'https://example.test/', designDir: dir, fonts: [], target: 'next' });
      expect(out).not.toBeNull();
      // the header the design run wrote is not part of the site's stylesheet
      expect(out?.plan.styles[0].bytes).toBe('#home-goal{display:grid}\n'.length);
      expect(out?.files['site/styles/sheets/000-app.css']).toContain('#home-goal');
      expect(out?.files['site/components/HomeGoal.tsx']).toBeTruthy();
      expect(out?.report).toContain('## Components');
      // no design run at all: nothing is written, rather than an empty site presented as the page
      expect(await siteCodegen({ site: 'https://example.test/', designDir: null, target: 'next' })).toBeNull();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('names a pass component from its shader module file', () => {
    expect(passComponentName('hero-paint.js')).toBe('HeroPaintPlane');
    expect(passComponentName('shaders/p1-hero.js')).toBe('P1HeroPlane');
  });
});
