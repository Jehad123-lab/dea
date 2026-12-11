import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DomNode, DomOutline } from '../src/design/dom.ts';
import type { FontMetrics } from '../src/extract/codegen/fonts.ts';
import { siteFiles } from '../src/extract/codegen/gen.ts';
import { checkL4 } from '../src/extract/codegen/l4.ts';
import { findBin, runL4Tools } from '../src/extract/codegen/l4tools.ts';
import { copySiteAssets } from '../src/extract/codegen/regen.ts';
import { buildSitePlan, countTree, fontPlan, groupComponents, type TreeNode } from '../src/extract/codegen/site.ts';

// Round 96: what a real site showed the Phase-4 emitter was still dropping — the measured wrappers, the font files, the inline
// styles — plus the gate defect the new emitter exposed.
//
//   1. `groupComponents()` kept a landmark's content as flat arrays and dropped every element between the landmark and that
//      content, so the site's own re-emitted CSS (`section.framer-x > .framer-y > .framer-z`) had nothing to attach to. The
//      measured tree is now written to `content/dom.json` and rendered by one module, `components/Tree.tsx`.
//   2. A font whose licence allows installation was declared (`styles/fonts.css`, `url("/fonts/x.woff2")`) and shipped by
//      nobody, so every face 404'd and the page set its text in a fallback. The file itself is now copied into
//      `site/public/fonts/`, byte for byte.
//   3. The element's own `style` attribute was never read, and Framer puts part of its layout nowhere else (a page root that
//      says `display:contents`, a fixed layer, a type layer's own font weight).
//   4. The gate's own declaration writer read `import { createElement, type ReactNode }` as a name called `type ReactNode` and
//      wrote `export const type ReactNode: any;`, so `tsc` rejected a file DEA had just written.
//
// The two rules that need real tools are proved with the real tools, which is how the gate measures them.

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
    document: { width: 1440, height: 900 },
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

/**
 * The measured page the round is read from: a page root whose own inline style is `display:contents`, a header whose nav hangs
 * off two wrapper divs (the ids and classes the site's CSS selects), a gallery section with three repeated card anchors, and a
 * type layer with its own inline font weight.
 */
const PAGE = outline([
  node({ i: 0, p: -1, tag: 'html' }),
  node({ i: 1, p: 0, tag: 'body', style: 'overflow: hidden' }),
  node({
    i: 2,
    p: 1,
    tag: 'div',
    id: 'main',
    rect: [0, 0, 1440, 900],
  }),
  node({
    i: 3,
    p: 2,
    tag: 'div',
    cls: ['page-root', 'page-v-1'],
    style: 'min-height:100vh;width:auto;display:contents',
    rect: [0, 0, 0, 0],
  }),
  node({ i: 4, p: 3, tag: 'div', cls: ['ssr-variant', 'hidden-a'], rect: [0, 0, 0, 0] }),
  node({ i: 5, p: 4, tag: 'div', cls: ['header-container'], rect: [0, 0, 1440, 162] }),
  node({ i: 6, p: 5, tag: 'header', cls: ['site-header'], rect: [0, 0, 1440, 162] }),
  node({ i: 7, p: 6, tag: 'div', cls: ['header-left'], rect: [20, 18, 467, 34] }),
  node({ i: 8, p: 7, tag: 'p', cls: ['framer-text'], text: 'WEB DESIGN', rect: [20, 18, 467, 17] }),
  node({ i: 9, p: 6, tag: 'nav', cls: ['site-nav'], rect: [976, 18, 94, 99] }),
  node({ i: 10, p: 9, tag: 'div', cls: ['nav-link-container'], rect: [976, 18, 56, 25] }),
  node({ i: 11, p: 10, tag: 'a', cls: ['nav-link'], text: 'INDEX', href: 'https://example.test/', rect: [976, 18, 56, 25] }),
  node({ i: 12, p: 9, tag: 'div', cls: ['nav-link-container'], rect: [976, 43, 56, 25] }),
  node({ i: 13, p: 12, tag: 'a', cls: ['nav-link'], text: 'ABOUT', href: 'https://example.test/about', rect: [976, 43, 56, 25] }),
  node({ i: 14, p: 9, tag: 'div', cls: ['nav-link-container'], rect: [976, 68, 56, 25] }),
  node({ i: 15, p: 14, tag: 'a', cls: ['nav-link'], text: 'PROJECTS', href: 'https://example.test/projects', rect: [976, 68, 56, 25] }),
  node({ i: 16, p: 3, tag: 'main', cls: ['page-main'], rect: [0, 0, 1440, 900] }),
  node({ i: 17, p: 16, tag: 'section', id: 'gallery', cls: ['gallery', 'overflow-hidden'], rect: [0, 0, 1440, 900] }),
  node({
    i: 18,
    p: 17,
    tag: 'div',
    cls: ['gallery-deck'],
    rect: [0, 0, 1440, 900],
  }),
  node({ i: 19, p: 18, tag: 'div', cls: ['gallery-strip'], rect: [0, 50, 1440, 800] }),
  node({ i: 20, p: 19, tag: 'a', cls: ['card', 'card-wide'], href: 'https://example.test/one', rect: [0, 100, 360, 280] }),
  node({ i: 21, p: 20, tag: 'img', cls: ['card-image'], src: 'https://cdn.example.test/1.png', alt: 'One', rect: [0, 100, 360, 280] }),
  node({ i: 22, p: 19, tag: 'a', cls: ['card', 'card-wide'], href: 'https://example.test/two', rect: [360, 100, 360, 280] }),
  node({ i: 23, p: 22, tag: 'img', cls: ['card-image'], src: 'https://cdn.example.test/2.png', alt: 'Two', rect: [360, 100, 360, 280] }),
  node({ i: 24, p: 19, tag: 'a', cls: ['card', 'card-wide'], href: 'https://example.test/three', rect: [720, 100, 360, 280] }),
  node({ i: 25, p: 24, tag: 'img', cls: ['card-image'], src: 'https://cdn.example.test/3.png', alt: 'Three', rect: [720, 100, 360, 280] }),
  node({ i: 26, p: 19, tag: 'p', cls: ['framer-text'], text: 'A SELECTIVELY SKILLED DESIGNER', style: '--framer-font-weight: 700', rect: [720, 400, 360, 40] }),
  node({ i: 27, p: 16, tag: 'section', id: 'contact', cls: ['contact'], rect: [0, 724, 1440, 176] }),
  node({ i: 28, p: 27, tag: 'a', cls: ['contact-link'], text: 'jehaduddin72@gmail.com', href: 'mailto:jehaduddin72@gmail.com', rect: [1200, 800, 240, 20] }),
]);

/** The element indices of one component's tree, depth first. */
const treeIndices = (tree: TreeNode[]): number[] => tree.flatMap((n) => [n.i, ...treeIndices(n.children ?? [])]);

async function planFiles(): Promise<Record<string, string>> {
  const plan = await buildSitePlan({
    site: 'https://example.test/',
    sheets: [{ url: 'https://example.test/app.css', inline: false, text: '#main { display: block; }\n.gallery-deck { position: relative; }\n' }],
    dom: PAGE,
    routes: null,
    fonts: [],
    target: 'next',
  });
  return siteFiles(plan).files;
}

describe('Round 96: the measured wrappers are the component, not a content list', () => {
  it('keeps every element between a landmark and its content, with its own id, classes and nesting', async () => {
    const components = groupComponents(PAGE);
    const header = components.find((c) => c.selector.startsWith('header'));
    expect(header).toBeTruthy();
    // the wrapper and the nav, in the order the page has them; the nav is a landmark, so the header's tree names its component
    expect(header?.tree.map((n) => [n.tag, n.cls, n.comp])).toEqual([
      ['div', 'header-left', undefined],
      ['nav', undefined, 'Nav'],
    ]);
    // the nav's own tree is the containers, not three loose links: that is the CSS hook `nav > div > a`
    const nav = components.find((c) => c.name === 'Nav');
    expect(nav?.tree.map((n) => n.cls)).toEqual(['nav-link-container', 'nav-link-container', 'nav-link-container']);
    expect(nav?.tree[0].children?.[0]).toMatchObject({ tag: 'a', cls: 'nav-link', text: 'INDEX', href: 'https://example.test/' });
    // the count the report quotes is the measured one: the wrapper and its text under the header, the deck under the gallery
    expect(countTree(header?.tree ?? [])).toBe(3);
    const gallery = components.find((c) => c.id === 'gallery');
    expect(countTree(gallery?.tree ?? [])).toBe(9);
  });

  it('writes the tree as data, once, and renders it through one module', async () => {
    const files = await planFiles();
    const dom = JSON.parse(files['site/content/dom.json']) as { schema: string; trees: Record<string, TreeNode[]> };
    expect(dom.schema).toBe('dea.domtree/1');
    expect(Object.keys(dom.trees)).toContain('Gallery');
    // a class attribute the page repeats is written once, in the data — not once per component
    const occurrences = Object.values(dom.trees).flatMap((t) => treeIndices(t)).length;
    expect(occurrences).toBeGreaterThan(10);
    expect(files['site/components/Tree.tsx']).toContain('export function Tree');
    expect(files['site/components/Tree.tsx']).toContain('createElement(node.tag, props');
    const header = files['site/components/Header.tsx'];
    expect(header).toContain('<Tree nodes={treeOf("Header")} parts={{ Nav }} />');
    expect(header).toContain('className={"site-header"}');
    // the wrappers are named as evidence in the component's own header, with the count
    expect(header).toContain('the 3 element(s) below it');
  });

  it('renders a nested landmark as its own component, at the element the page has it at', async () => {
    const files = await planFiles();
    const dom = JSON.parse(files['site/content/dom.json']) as { trees: Record<string, TreeNode[]> };
    // the nav is a landmark inside the header: the header's tree names the component instead of copying its subtree
    const headerTree = dom.trees.Header;
    expect(headerTree.some((n) => n.comp === 'Nav')).toBe(true);
    const navNode = headerTree.find((n) => n.comp === 'Nav');
    expect(navNode?.tag).toBe('nav');
    expect(navNode?.children).toBeUndefined();
    // ... and the nav component writes its own element and its own subtree
    const nav = files['site/components/Nav.tsx'];
    expect(nav).toContain('<nav className={"site-nav"}>');
    expect(nav).toContain('<Tree nodes={treeOf("Nav")} />');
    // every element of the page is written exactly once across the trees
    const all = Object.values(dom.trees).flatMap((t) => treeIndices(t));
    const unique = new Set(all);
    expect(unique.size).toBe(all.length);
  });

  it('carries the element’s own inline style, and the renderer reads it back into React’s shape', async () => {
    const files = await planFiles();
    const dom = JSON.parse(files['site/content/dom.json']) as { trees: Record<string, TreeNode[]> };
    const root = dom.trees.Main[0];
    expect(root.style).toBe('min-height:100vh;width:auto;display:contents');
    const flatten = (nodes: TreeNode[]): TreeNode[] => nodes.flatMap((n) => [n, ...flatten(n.children ?? [])]);
    const gallery = flatten(dom.trees.Gallery);
    expect(gallery.find((n) => n.cls === 'gallery-strip')?.style).toBeFalsy();
    expect(gallery.find((n) => n.tag === 'p')?.style).toBe('--framer-font-weight: 700');
    expect(files['site/components/Tree.tsx']).toContain('if (node.style) props.style = styleObject(node.style);');
    expect(files['site/components/Tree.tsx']).toContain("name.startsWith('--') ? name : name.replace(/-([a-z])/g");
  });

  it('passes L4 over the generated codebase (no tape, headers, 400 lines, numbers, one place)', async () => {
    const files = await planFiles();
    const l4 = checkL4(files);
    expect(l4.rules.filter((r) => r.status === 'fail').map((r) => r.rule)).toEqual([]);
    expect(l4.rules.find((r) => r.rule === 'provenance')?.status).toBe('pass');
  });

  const tsc = findBin('tsc', process.cwd());
  const biome = findBin('biome', process.cwd());
  it.skipIf(!tsc || !biome)(
    'passes the real `tsc --noEmit` and `biome lint` over the generated folder',
    async () => {
      const dir = await mkdtemp(join(tmpdir(), 'dea-r96-tools-'));
      try {
        const files = await planFiles();
        for (const [name, body] of Object.entries(files)) {
          const p = join(dir, name);
          await mkdir(join(p, '..'), { recursive: true });
          await writeFile(p, body);
        }
        const out = await runL4Tools({ dir: join(dir, 'site'), from: process.cwd() });
        expect(out.typecheck?.ok, out.typecheck?.log).toBe(true);
        expect(out.lint?.ok, out.lint?.log).toBe(true);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    90_000,
  );
});

describe('Round 96: the font files a @font-face rule points at travel with the codebase', () => {
  const FONT = Buffer.from('wOF2\u0000\u0001\u0000\u0000measured-font-bytes', 'latin1');
  const FILE = { family: 'Inter', weight: '700', style: 'normal', file: 'public/fonts/inter-700.woff2' };

  /** The metrics fontTools would read off a font whose own bits allow installation (fsType 0, an OFL licence string). */
  const metrics = (source: string): FontMetrics =>
    ({
      ...FILE,
      source,
      name: {
        family: 'Inter',
        subfamily: 'Bold',
        fullName: 'Inter Bold',
        version: 'Version 4.0',
        trademark: '',
        licence: 'SIL Open Font License, Version 1.1',
        licenceUrl: 'https://openfontlicense.org',
      },
      fsType: 0,
      unitsPerEm: 2048,
      typoAscender: 1984,
      typoDescender: -494,
      typoLineGap: 0,
      hheaAscender: 1984,
      hheaDescender: -494,
      capHeight: 1490,
      xAvgCharWidth: 1100,
      avgAdvance: 0.52,
      sampleCovered: 23,
      glyphs: 2800,
      error: null,
    }) as FontMetrics;

  it('names the file beside the rule, and hands the writer the path to copy it from', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r96-font-'));
    try {
      const source = join(dir, 'fonts', 'inter-700.woff2');
      await mkdir(join(dir, 'fonts'), { recursive: true });
      await writeFile(source, FONT);
      const r = await fontPlan({ fonts: [{ ...FILE, source }], metrics: [metrics(source)] });
      expect(r.fonts[0].verdict).toBe('installable');
      // `public/` is what Next serves at `/`, and the rule is what points at it
      expect(r.files['styles/fonts.css']).toContain('src: url("/fonts/inter-700.woff2") format("woff2")');
      expect(r.assets).toHaveLength(1);
      expect(r.assets[0]).toMatchObject({ path: 'public/fonts/inter-700.woff2', source, family: 'Inter', weight: '700' });
      expect(r.assets[0].reason).toContain('fsType 0');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('carries the bytes unchanged into site/public/fonts, and names a source that is gone', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r96-fontcopy-'));
    try {
      const source = join(dir, 'fonts', 'inter-700.woff2');
      await mkdir(join(dir, 'fonts'), { recursive: true });
      await writeFile(source, FONT);
      const r = await fontPlan({ fonts: [{ ...FILE, source }], metrics: [metrics(source)] });
      const site = join(dir, 'site');
      const copied = await copySiteAssets(site, r.assets);
      expect(copied.copied).toEqual(['public/fonts/inter-700.woff2']);
      expect(copied.missing).toEqual([]);
      const bytes = await readFile(join(site, 'public/fonts/inter-700.woff2'));
      expect(bytes.equals(FONT)).toBe(true);
      expect((await stat(join(site, 'public/fonts/inter-700.woff2'))).size).toBe(FONT.length);
      // the run keeps the same font at the path it serves: a recorded source that no longer exists falls back to it
      await mkdir(join(dir, 'public/fonts'), { recursive: true });
      await writeFile(join(dir, 'public/fonts', 'inter-700.woff2'), FONT);
      const beside = await copySiteAssets(site, [{ ...r.assets[0], source: join(dir, 'no-such-folder', 'inter-700.woff2') }], dir);
      expect(beside.copied).toEqual(['public/fonts/inter-700.woff2']);
      expect(beside.missing).toEqual([]);
      const nothing = await copySiteAssets(site, [{ ...r.assets[0], source: join(dir, 'gone.woff2') }]);
      expect(nothing.missing).toEqual(['public/fonts/inter-700.woff2']);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('ships nothing for a font whose own licence refuses, and says why in the gap', async () => {
    const r = await fontPlan({
      fonts: [{ ...FILE, source: '/nowhere/inter-700.woff2' }],
      metrics: [{ ...metrics('/nowhere/inter-700.woff2'), fsType: 2 }],
    });
    expect(r.fonts[0].verdict).toBe('restricted');
    expect(r.assets).toEqual([]);
    expect(r.gaps.join(' ')).toContain('fsType 2');
  });

  it('writes no font-derived data file the gate would count as a tape, and no rule without a file to serve', async () => {
    const plan = await buildSitePlan({ site: 'https://example.test/', sheets: [], dom: PAGE, routes: null, fonts: [], target: 'next' });
    expect(plan.fontAssets).toEqual([]);
    expect(plan.gaps.join(' ')).toContain('no font file was captured');
    const files = siteFiles(plan).files;
    expect(files['site/styles/fonts.css']).toBeTruthy();
    expect(checkL4(files).rules.find((x) => x.rule === 'tapes')?.status).toBe('pass');
  });
});

describe('Round 96: the gate reads an inline `type` import as a name, not as a keyword', () => {
  const tsc = findBin('tsc', process.cwd());
  it.skipIf(!tsc)(
    'writes a declaration file tsc accepts for `import { createElement, type ReactNode }`',
    async () => {
      const dir = await mkdtemp(join(tmpdir(), 'dea-r96-env-'));
      try {
        await writeFile(
          join(dir, 'tree.tsx'),
          "// @evidence measured: a fixture\nimport { createElement, type ReactNode } from 'react';\nexport const node = (): ReactNode => createElement('div', null);\n",
        );
        const out = await runL4Tools({ dir, from: process.cwd(), only: 'typecheck' });
        expect(out.typecheck?.ok, out.typecheck?.log).toBe(true);
        const env = await readFile(join(dir, '.l4', 'environment.d.ts'), 'utf8');
        expect(env).not.toContain('const type ');
        expect(env).toContain('export const ReactNode: any;');
        expect(env).toContain('export const createElement: any;');
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    90_000,
  );
});
