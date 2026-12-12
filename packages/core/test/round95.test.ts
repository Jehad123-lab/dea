import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DomNode, DomOutline } from '../src/design/dom.ts';
import { engineCodegen } from '../src/extract/codegen/engine/index.ts';
import { siteFiles } from '../src/extract/codegen/gen.ts';
import { checkL4, L4_MAX_LINES } from '../src/extract/codegen/l4.ts';
import { findBin, runL4Tools } from '../src/extract/codegen/l4tools.ts';
import { buildSitePlan, cssSegments, reemitStyles } from '../src/extract/codegen/site.ts';
import type { StackDoc } from '../src/see/stack.ts';

// Round 95: the four generator bugs a real site (lusion.co) found, each fixed at its cause and proved where it failed.
//
//   1. an item list the capture measured empty was emitted untyped (`never[]`), so `item.images[0].src` failed TS2339 — and a
//      route page reading its JSON the same way had the same failure;
//   2. a generated `<button>` had no `type` and a generated `<a>` had no `href`, so Biome's a11y rules failed;
//   3. a re-emitted 5,765-line stylesheet was written as one file, so L4's 400-line `file-size` rule failed;
//   4. `engineCodegen` answered `engine: none in the recording` even when `kit/stack.json` and report/engine.md named three.js.
//
// The first two are proved by running the real tools (`tsc --noEmit`, `biome lint`) over the generated folder, which is exactly
// how the gate measures them; the third and fourth are read from the files and the report they produce.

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

/**
 * The measured page the four fixes are read from: a header with three repeated buttons (each with no text, no link and no
 * image — the empty item the capture really measured on lusion.co), three repeated anchors that do carry their own href, and
 * three repeated anchors that carry none.
 */
const PAGE = outline([
  node({ i: 0, p: -1, tag: 'html' }),
  node({ i: 1, p: 0, tag: 'body' }),
  node({ i: 2, p: 1, tag: 'header', id: 'site-header', cls: ['header'], rect: [0, 0, 1440, 80] }),
  node({ i: 3, p: 2, tag: 'div', id: 'header-right', rect: [1000, 20, 300, 40] }),
  node({ i: 4, p: 3, tag: 'button', rect: [1000, 20, 40, 40] }),
  node({ i: 5, p: 3, tag: 'button', rect: [1050, 20, 40, 40] }),
  node({ i: 6, p: 3, tag: 'button', rect: [1100, 20, 40, 40] }),
  node({ i: 7, p: 2, tag: 'div', id: 'header-menu-links', rect: [1000, 100, 300, 200] }),
  node({ i: 8, p: 7, tag: 'a', cls: ['menu-link'], text: 'Home', href: 'https://example.test/', rect: [1000, 100, 300, 40] }),
  node({ i: 9, p: 7, tag: 'a', cls: ['menu-link'], text: 'About', href: 'https://example.test/about', rect: [1000, 150, 300, 40] }),
  node({ i: 10, p: 7, tag: 'a', cls: ['menu-link'], text: 'Projects', href: 'https://example.test/projects', rect: [1000, 200, 300, 40] }),
  node({ i: 11, p: 2, tag: 'div', id: 'header-dead-links', rect: [1000, 300, 300, 120] }),
  node({ i: 12, p: 11, tag: 'a', cls: ['dead'], text: 'Talk', rect: [1000, 300, 300, 40] }),
  node({ i: 13, p: 11, tag: 'a', cls: ['dead'], text: 'Work', rect: [1000, 340, 300, 40] }),
  node({ i: 14, p: 11, tag: 'a', cls: ['dead'], text: 'Labs', rect: [1000, 380, 300, 40] }),
  node({ i: 15, p: 1, tag: 'main', rect: [0, 80, 1440, 2200] }),
  node({ i: 16, p: 15, tag: 'section', id: 'home-goal', rect: [0, 100, 1440, 800] }),
  node({ i: 17, p: 16, tag: 'h1', text: 'Build what people remember', rect: [100, 160, 800, 120] }),
]);

async function planFiles(): Promise<Record<string, string>> {
  const plan = await buildSitePlan({
    site: 'https://example.test/',
    sheets: [],
    dom: PAGE,
    routes: null,
    fonts: [],
    target: 'next',
  });
  return siteFiles(plan).files;
}

describe('Round 95: an item list measured empty is typed, not `never[]`', () => {
  // Round 96 moved the repeated siblings out of the component and into the measured tree (content/dom.json), where each one is
  // the element, its own class and its own href — a shape with no `items` const and no `never[]` to read off. The round-95
  // concern is unchanged and still checked here: an item the capture measured empty is kept as itself, and the generated folder
  // typechecks (the real `tsc --noEmit` below) whether a list held 0 items or 40.
  it('keeps the repeated sibling the capture measured empty — no text, no link, no image — as itself', async () => {
    const files = await planFiles();
    const tree = JSON.parse(files['site/content/dom.json']).trees.HeaderRight as Array<Record<string, unknown>>;
    // the three empty buttons lusion.co really measured: an element with its class and nothing inside it
    expect(tree).toHaveLength(3);
    for (const node of tree) {
      expect(node.tag).toBe('button');
      expect(node.text).toBeUndefined();
      expect(node.children).toBeUndefined();
    }
    expect(tree[0].i).toBe(4);
  });

  it('reads a route’s JSON content through its own interface, so an empty page typechecks', async () => {
    const plan = await buildSitePlan({
      site: 'https://example.test/',
      sheets: [],
      dom: PAGE,
      routes: {
        url: 'https://example.test/',
        home: '/',
        captured: 1,
        links: 0,
        routes: [
          {
            path: '/empty',
            url: 'https://example.test/empty',
            source: 'link',
            text: 'Empty',
            content: {
              url: 'https://example.test/empty',
              captured: true,
              status: 200,
              title: 'Empty',
              description: '',
              lang: 'en',
              headings: [],
              paragraphs: [],
              images: [],
              links: [],
              framework: null,
            },
          },
        ],
        limits: [],
      } as never,
      fonts: [],
      target: 'next',
    });
    const page = siteFiles(plan).files['site/app/empty/page.tsx'];
    expect(page).toContain('interface PageContent {');
    expect(page).toContain('const page = content as PageContent;');
    expect(page).toContain('{page.images.map((img) => (');
  });

  const tsc = findBin('tsc', process.cwd());
  it.skipIf(!tsc)(
    'passes the real `tsc --noEmit` over the generated folder',
    async () => {
      const dir = await mkdtemp(join(tmpdir(), 'dea-r95-tsc-'));
      try {
        const files = await planFiles();
        for (const [name, body] of Object.entries(files)) {
          const p = join(dir, name);
          await mkdir(join(p, '..'), { recursive: true });
          await writeFile(p, body);
        }
        const out = await runL4Tools({ dir: join(dir, 'site'), from: process.cwd(), only: 'typecheck' });
        expect(out.typecheck?.command).toContain('tsc --noEmit');
        expect(out.typecheck?.log ?? '').not.toContain('TS2339');
        expect(out.typecheck?.ok).toBe(true);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    60_000,
  );
});

describe('Round 95: a generated control says what it is', () => {
  // Round 96 writes a control from the measured data (one `createElement` per element), so the two a11y findings of round 95
  // cannot be produced by construction: a `<button>` is created as a button element with the page's own attributes, and an `<a>`
  // gets `href` only when the capture measured one on that very element — a dead anchor is written as the element it is, with no
  // href invented for it. The real `biome lint` below is the proof that the rules do not fire over the generated folder.
  it('gives an anchor only the href the capture measured, and leaves a dead one without a link', async () => {
    const files = await planFiles();
    const tree = JSON.parse(files['site/content/dom.json']).trees as Record<string, Array<{ tag: string; href?: string; children?: unknown }>>;
    const menu = tree.HeaderMenuLinks;
    // three repeated anchors, each with its own measured href
    expect(menu.map((n) => n.href)).toEqual(['https://example.test/', 'https://example.test/about', 'https://example.test/projects']);
    const dead = tree.HeaderDeadLinks;
    expect(dead).toHaveLength(3);
    for (const node of dead) expect(node.href).toBeUndefined();
    // the renderer writes an attribute when the measurement has it, and writes nothing when it has not
    expect(files['site/components/Tree.tsx']).toContain('if (node.href) props.href = node.href;');
  });

  const biome = findBin('biome', process.cwd());
  it.skipIf(!biome)(
    'passes the real `biome lint` over the generated folder',
    async () => {
      const dir = await mkdtemp(join(tmpdir(), 'dea-r95-lint-'));
      try {
        const files = await planFiles();
        for (const [name, body] of Object.entries(files)) {
          const p = join(dir, name);
          await mkdir(join(p, '..'), { recursive: true });
          await writeFile(p, body);
        }
        const out = await runL4Tools({ dir: join(dir, 'site'), from: process.cwd(), only: 'lint' });
        expect(out.lint?.command).toContain('biome lint');
        expect(out.lint?.log ?? '').not.toContain('useButtonType');
        expect(out.lint?.log ?? '').not.toContain('useValidAnchor');
        expect(out.lint?.ok).toBe(true);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    60_000,
  );
});

describe('Round 95: a large stylesheet is split at top-level rule boundaries', () => {
  const rules = (n: number): string =>
    Array.from({ length: n })
      .map((_, i) => `.r${String(i).padStart(3, '0')} {\n  display: grid;\n  gap: 4px;\n  color: red;\n  padding: ${i + 1}px;\n}\n`)
      .join('\n');

  it('cuts only between top-level rules, never inside a block, a string or a comment', () => {
    const css = '/* a } inside a comment */\n.a { content: "}"; }\n@media (min-width: 1px) {\n  .b { color: red; }\n}\n.c { color: blue; }';
    const segs = cssSegments(css);
    // a comment stays with the rule it introduces, a `}` inside a string or a comment is not a boundary, and an at-rule's own
    // braces are not one either: three segments, each a whole rule
    expect(segs).toHaveLength(3);
    expect(segs[0]).toContain('/* a } inside a comment */');
    expect(segs[0]).toContain('.a { content: "}"; }');
    expect(segs[1]).toContain('.b { color: red; }');
    expect(segs[1].trim().endsWith('}')).toBe(true);
    expect(segs[2].trim()).toBe('.c { color: blue; }');
  });

  it('splits a sheet over the 400-line limit into files that each fit, in the sheet’s own order', async () => {
    const text = rules(120);
    expect(text.split('\n').length).toBeGreaterThan(L4_MAX_LINES);
    const { sheets, files } = await reemitStyles([{ url: 'https://example.test/one.css', inline: false, text }]);
    const sheet = sheets[0];
    expect(sheet.files.length).toBeGreaterThan(1);
    expect(sheet.file).toBe(sheet.files[0]);
    const written = Object.entries(files).filter(([name]) => name.startsWith('styles/sheets/'));
    expect(written).toHaveLength(sheet.files.length);
    for (const [name, body] of written) {
      expect(name).toMatch(/^styles\/sheets\/000-one-\d{2}\.css$/);
      expect(body.split('\n').filter((_, i, a) => i < a.length - 1 || a[a.length - 1] !== '').length).toBeLessThanOrEqual(L4_MAX_LINES);
      expect(body.split('\n')[0]).toContain('@evidence measured: https://example.test/one.css');
      expect(body.split('\n')[0]).toContain('split at a top-level rule boundary');
    }
    // every rule is present exactly once, in order
    const all = written.map(([, body]) => body).join('\n');
    for (let i = 0; i < 120; i++) expect(all.split(`.r${String(i).padStart(3, '0')} {`).length - 1).toBe(1);
    expect(all.indexOf('.r000 {')).toBeLessThan(all.indexOf('.r119 {'));
    // and the index imports them in that order
    const index = files['styles/site.css'];
    const imports = [...index.matchAll(/@import "\.\/sheets\/([^"]+)";/g)].map((m) => m[1]);
    expect(imports).toEqual(sheet.files.map((f) => f.split('/').pop()));
  });

  it('passes L4’s file-size rule, and keeps the provenance header on every chunk', async () => {
    const text = rules(120);
    const { files } = await reemitStyles([{ url: 'https://example.test/one.css', inline: false, text }]);
    const l4 = checkL4(files);
    expect(l4.rules.find((r) => r.rule === 'file-size')?.status).toBe('pass');
    expect(l4.rules.find((r) => r.rule === 'provenance')?.status).toBe('pass');
    expect(l4.pass).toBe(true);
  });

  it('keeps one rule that is longer than a whole file whole and declares its size, rather than cutting inside it', async () => {
    const giant = `.giant {\n${Array.from({ length: 500 }, (_, i) => `  --v${i}: ${i}px;`).join('\n')}\n}\n`;
    const { sheets, files } = await reemitStyles([{ url: 'https://example.test/giant.css', inline: false, text: giant }]);
    expect(sheets[0].files).toHaveLength(1);
    const body = files[sheets[0].file];
    expect(body).toContain('@size: measured');
    expect(body).toContain('--v499: 499px;');
    const l4 = checkL4(files);
    expect(l4.rules.find((r) => r.rule === 'file-size')?.status).toBe('pass');
  });
});

describe('Round 95: the engine summary line matches the report', () => {
  const stackOf = (engine: { name: string; version?: string | null } | null): StackDoc =>
    ({
      site: 'https://example.test/',
      readAt: '2026-12-11T00:00:00.000Z',
      engine: engine ? { name: engine.name, version: engine.version ?? null, category: '3d / webgl', label: 'Verified', evidence: [] } : null,
      ui: null,
      builder: null,
      hosting: null,
      target: null,
      versions: {},
      signals: [],
      notes: [],
    }) as unknown as StackDoc;

  it('names the library the stack reader found instead of saying the recording is empty', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r95-engine-'));
    try {
      const r = await engineCodegen({ site: 'https://lusion.co/', rebuildDir: dir, stack: stackOf({ name: 'three.js', version: 'r158' }) });
      expect(r.plan).toBeNull();
      expect(r.line).toContain('three.js r158');
      expect(r.line).not.toContain('none in the recording');
      // the line and the report name the same library
      expect(r.report).toContain('three.js r158');
      expect(r.files).toEqual({});
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('still says "none in the recording" when the run holds neither a recording nor a stack read', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r95-engine-none-'));
    try {
      const r = await engineCodegen({ site: 'https://example.test/', rebuildDir: dir, stack: null });
      expect(r.line).toBe('engine: none in the recording');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('keeps the turned-off line when the stage is off', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r95-engine-off-'));
    try {
      const r = await engineCodegen({ site: 'https://example.test/', rebuildDir: dir, stack: stackOf({ name: 'three.js', version: 'r158' }), only: 'off' });
      expect(r.line).toBe('engine: turned off (--engine off)');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
