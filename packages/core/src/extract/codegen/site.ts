// Phase 4 (Round 92): the site's DOM, CSS, routes, content and fonts, as a plan a generator can write.
//
// v5 chapter 3.5 and phase 4 ask for four things, and each is read from the site's own evidence:
//   1. the stylesheet *text* (not computed styles), parsed end re-emitted with lightningcss, so the rebuild's rules are the
//      site's rules;
//   2. the DOM grouped into components by structure — names and boundaries are `org:` choices, the structure is measured;
//   3. the site's routes, and the content each rendered, into `content/`;
//   4. each font's licence read from its own bits with fontTools, with a metric-matched free swap for one that may not travel.
//
// This file is analysis: it reads the evidence and returns a plan. `gen.ts` writes the plan as files (gen-next and gen-r3f). No
// line here changes behaviour: a name is a name, a boundary is a boundary, and a rule is the site's own bytes.

import type { DomNode, DomOutline } from '../../design/dom.ts';
import { selectorOf } from '../../design/dom.ts';
import type { RouteContent, RouteDoc } from '../../design/routes.ts';
import type { HeroManifest } from './emit.ts';
import {
  type FontFile,
  type FontMetrics,
  fontFormat,
  type LicenceReading,
  type MetricMatch,
  metricMatch,
  readFontMetrics,
  readLicence,
  swapFaceCss,
} from './fonts.ts';
import { L4_MAX_LINES } from './l4.ts';

export interface SiteSheet {
  url: string;
  inline: boolean;
  text: string;
}

export interface SiteHero {
  /** `rebuild/hero.json`, when the run wrote one: which pass is a module, and which stayed on the tape */
  manifest: HeroManifest | null;
  /** the app's own singleton layer (`rebuild/hero/singletons.js`), whose DOM reads the rebuild must satisfy */
  layerModule: string | null;
}

export interface SiteInput {
  site: string;
  sheets: SiteSheet[];
  dom: DomOutline | null;
  routes: RouteDoc | null;
  /** the site's font files, as the run kept them */
  fonts: FontFile[];
  hero?: SiteHero | null;
  /** a free font file the user supplied to stand in for a restricted one (`--swap-font`) */
  swapFont?: FontFile | null;
  /** the kit's own shader modules (file → code), for the R3F stage: the site's GLSL is what it draws with */
  shaderModules?: Array<{ file: string; name: string; fullscreen: boolean; points: boolean; code: string }>;
  /**
   * Round 97: the local files the run kept that the site names by path (`textures/1-t9.png`, `fonts/x.woff2`), relative to the
   * run — what the codebase is allowed to carry. A path the site names and this list does not hold is a gap, never invented.
   */
  localAssets?: string[];
  /** the run folder the local assets are copied from (`source` for each carried file); null keeps them run-relative */
  assetRoot?: string | null;
  target: 'next' | 'react' | 'vanilla' | 'framer';
}

/** One captured stylesheet, after lightningcss. A sheet it cannot parse is kept byte for byte and says so. */
export interface SheetResult {
  url: string;
  inline: boolean;
  bytes: number;
  outBytes: number;
  /** the file it was written as, under `styles/sheets/` (the first chunk when the sheet was split) */
  file: string;
  /** every file the sheet was written as: one, or one per top-level chunk when it is over the 400-line limit */
  files: string[];
  reemitted: boolean;
  warnings: string[];
  error: string | null;
}

export interface ComponentItem {
  /** the repeated sibling's own measured href ('' when it is not an anchor or carried none) */
  href: string;
  texts: string[];
  links: Array<{ href: string; text: string }>;
  images: Array<{ src: string; alt: string }>;
}

/**
 * One measured element of a component's own subtree — the wrappers the site's own stylesheet selects by.
 *
 * Round 96. The flat content (`headings`, `paragraphs`, `links`, `images`, `list`) says *what* a landmark holds; this says *where*
 * it sits: every element the design run kept, with its own tag, id, classes, role, aria-label, its own text, its href/src/alt and
 * the parent it hangs from. That nesting is what the site's re-emitted CSS is written against — `.framer-dj5mgm > .framer-1womkwn`
 * matches nothing when the wrappers are dropped — so the rebuild writes the measured tree instead of a content array per landmark.
 * A nested landmark is not copied into its parent's tree: the node carries `comp`, the component that renders that element, so the
 * page keeps one component per measured landmark and one DOM element per measured element.
 */
export interface TreeNode {
  /** the element's own index in `design/dom.json` — the row this node was read from, and the rebuild's React key */
  i: number;
  tag: string;
  /** the measured id, omitted when the element carries none */
  id?: string;
  /** the measured classes joined by one space: the class attribute's own shape */
  cls?: string;
  role?: string;
  label?: string;
  /** the element's own `style` attribute, verbatim: what the page sets in place (a `display:contents` root, a fixed layer) */
  style?: string;
  /** the element's own direct text (not its children's) */
  text?: string;
  /** href for an anchor, src/alt for an image or video */
  href?: string;
  src?: string;
  alt?: string;
  /** a nested landmark: the name of the component that renders this element here */
  comp?: string;
  children?: TreeNode[];
}

/** One component the DOM groups into: a measured element, its content, its repeated items and its own child components. */
export interface ComponentNode {
  name: string;
  /** the name of the component this one sits inside, when it is a child component */
  parent: string | null;
  tag: string;
  id: string;
  classes: string[];
  role: string;
  label: string;
  /**
   * Round 97: the element's own measured inline `style`, verbatim.
   *
   * A landmark's own element is written by its component (`components/<Name>.tsx`), not by the tree, so until this round the
   * inline style of a landmark was dropped on the floor while the wrappers below it kept theirs: the page's own gallery container
   * lost `width:100%;height:100%;min-height:100%` and grew to the height of its content, and a page root that measured
   * `display:contents` was written as a block.
   */
  style: string;
  /** the measured href, for an element that is an anchor ('' otherwise) */
  href: string;
  /** the selector the report names it by (`section#home-goal.hero`) */
  selector: string;
  rect: [number, number, number, number];
  /** the outline index it was read from, so every written line can point at it */
  index: number;
  text: string;
  headings: Array<{ level: number; text: string }>;
  paragraphs: string[];
  links: Array<{ href: string; text: string }>;
  images: Array<{ src: string; alt: string }>;
  /** repeated sibling structures inside this component (cards, list items), grouped into one list component */
  list: { name: string; tag: string; signature: string; items: ComponentItem[] } | null;
  /** the measured wrappers below this element, nested as the page has them (a nested landmark is a `comp` node) */
  tree: TreeNode[];
  children: ComponentNode[];
}

export interface SiteRoute {
  path: string;
  /** `app/works/page.tsx`, relative to the site folder */
  file: string;
  /** `content/works.json`, relative to the site folder */
  contentFile: string;
  name: string;
  captured: boolean;
  title: string;
  /** the source the route was found by (link, framework, home) */
  source: string;
  textChars: number;
  error: string | null;
}

export interface SiteFontRow {
  family: string;
  weight: string;
  style: string;
  /** `public/fonts/x.woff2` */
  file: string;
  metrics: FontMetrics;
  licence: LicenceReading;
  verdict: 'installable' | 'restricted' | 'unknown';
  /** the free font that stands in, with the measured match, when the site's own font may not be shipped */
  swap: { family: string; file: string; license: string; match: MetricMatch } | null;
  /** the `@font-face` rule the rebuild gets */
  css: string;
}

/**
 * A file the codebase serves but the generator cannot write as text: a font the licence check passed, or a texture a shader
 * module names.
 *
 * The bytes stay bytes — `site/public/fonts/x.woff2` is the same file the run kept, copied, not re-encoded — so a stage hands the
 * writer a source path instead of a string, and `styles/fonts.css` (written by this stage) points at `/fonts/x.woff2`.
 */
export interface SiteAsset {
  /** what the file is: a font face the codebase declares, or a texture a shader module or the DOM names */
  kind: 'font' | 'texture';
  /** where it goes inside the codebase (`public/fonts/x.woff2`, which Next.js serves at `/fonts/x.woff2`) */
  path: string;
  /** where the run kept the bytes ('' when only the run's own copy of `path` holds them) */
  source: string;
  family?: string;
  weight?: string;
  style?: string;
  /** why this file may travel: the font's own licence reading, or the reference that names a texture */
  reason: string;
}

export interface SiteWiring {
  /** the selector the site's own code reads (`#home-goal`) */
  selector: string;
  /** the component the rebuild gives that selector, or null when the page has no such element */
  component: string | null;
  /** the code that reads it, in words */
  readBy: string;
  matched: boolean;
}

/** One local file the site names by path, and where the rebuild gets it (or why it cannot). */
export interface TextureRow {
  /** the path the site itself asks for (`/textures/1-t9.png`), as its shader module or its DOM writes it */
  url: string;
  /** where it goes in the codebase (`public/textures/1-t9.png`, served at the same URL) */
  path: string;
  /** what names it: `shaders/VelocityTimeBendStrengthShader.js`, `content/dom.json`, `styles/sheets/000-inline.css` */
  namedBy: string[];
  /** true when the run kept the bytes (and they are copied), false when it did not (and a gap names it) */
  carried: boolean;
}

export interface SitePlan {
  site: string;
  target: SiteInput['target'];
  styles: SheetResult[];
  components: ComponentNode[];
  routes: SiteRoute[];
  fonts: SiteFontRow[];
  /** the font files the codebase has to carry for its `@font-face` rules not to 404 */
  fontAssets: SiteAsset[];
  /** the local files the site names by path (textures and the like), carried when the run holds them */
  textures: TextureRow[];
  /** the texture bytes the codebase has to carry for the paths above to answer (the run’s own copies) */
  textureAssets: SiteAsset[];
  wiring: SiteWiring[];
  dom: { elements: number; sections: number; links: number; images: number; components: number; truncated: boolean } | null;
  routeList: { measured: number; written: number; captured: number; limits: string[] } | null;
  gaps: string[];
  /** the WebGL stage the R3F generator writes: the kit's shader modules (the site's GLSL), and the DOM quads the measured sections give it */
  gl: {
    passes: Array<{ file: string; name: string; fullscreen: boolean; points: boolean; code: string }>;
    quads: Array<{ selector: string; rect: [number, number, number, number] }>;
    /** Round 97: the measured WebGL canvas the page itself has (`<canvas>` in design/dom.json), when it has one */
    canvas: { index: number; selector: string; id: string } | null;
    /** where the Stage is mounted: in the measured canvas' place, at the top of the page, or nowhere */
    mount: 'dom' | 'page' | null;
  };
  /** everything this stage writes that is not a generator's own code: styles, content, fonts, provenance, gaps */
  files: Record<string, string>;
  line: string;
}

/**
 * How many lines one stylesheet file may hold: v5 2.3's 400, less the one header line every chunk carries (and a safety line,
 * so a chunk never lands exactly on the limit and then grows by a trailing newline).
 */
const SHEET_CHUNK_LINES = L4_MAX_LINES - 2;

const LANDMARKS = new Set(['header', 'nav', 'main', 'footer', 'section', 'article', 'aside']);
const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
const SKIP_TAGS = new Set(['script', 'style', 'br', 'template', 'noscript', 'link', 'meta']);

const pascal = (s: string): string => {
  const words = s
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const out = words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('')
    .replace(/[^\p{L}\p{N}]/gu, '');
  if (!out) return 'Block';
  return /^\d/.test(out) ? `N${out}` : out;
};

const slug = (path: string): string =>
  path === '/'
    ? 'home'
    : path
        .replace(/^\/+/, '')
        .replace(/\/+/g, '-')
        .replace(/[^\w.-]+/g, '-')
        .toLowerCase();

/** Is this element the page's own landmark, or a wrapper that only carries an id/role (which still groups a component)? */
function isLandmark(n: DomNode): boolean {
  return LANDMARKS.has(n.tag) || Boolean((n.id || n.role) && ['div', 'form', 'ul', 'ol'].includes(n.tag));
}

/**
 * Group the measured DOM into components.
 *
 * The boundary of a component is a landmark — `header`, `nav`, `main`, `footer`, `section`, `article`, `aside`, or a wrapper
 * that carries an id or a role — and a child component is the next landmark inside it. That is the page's own structure; the
 * name is the one piece DEA chooses (`org:`), from the element's id, else its aria-label, else its first heading, else its tag
 * and position. Repeated siblings with one tag and one class signature (three cards, five rows) become one list component with
 * their content as data, because that is what the page repeated, not five components DEA invented.
 */
export function groupComponents(dom: DomOutline | null, opts: { maxComponents?: number; maxItems?: number } = {}): ComponentNode[] {
  if (!dom) return [];
  const max = opts.maxComponents ?? 40;
  const maxItems = opts.maxItems ?? 24;
  const els = dom.elements;
  const byIndex = new Map(els.map((e) => [e.i, e]));
  const nameTaken = new Map<string, number>();
  const latin = (s: string, fallback: string) => (s ? s : fallback);

  const landmarks = els.filter(isLandmark).slice(0, max * 3);
  const inside = new Set(landmarks.map((l) => l.i));
  const nearestLandmark = (n: DomNode): DomNode | null => {
    let p = n.p;
    while (p >= 0) {
      const el = byIndex.get(p);
      if (!el) return null;
      if (inside.has(el.i)) return el;
      p = el.p;
    }
    return null;
  };
  const children = new Map<number, DomNode[]>();
  for (const l of landmarks) {
    const parent = nearestLandmark(l);
    const key = parent ? parent.i : -1;
    const arr = children.get(key) ?? [];
    arr.push(l);
    children.set(key, arr);
  }

  const descendants = (root: DomNode): DomNode[] => {
    const out: DomNode[] = [];
    const walk = (i: number, depth: number) => {
      if (depth > 6) return;
      for (const e of els) {
        if (e.p !== i) continue;
        // a nested landmark belongs to its own component, not to this one's content
        if (inside.has(e.i) && e.i !== root.i) continue;
        out.push(e);
        walk(e.i, depth + 1);
      }
    };
    walk(root.i, 0);
    return out;
  };

  const signatureOf = (n: DomNode) => `${n.tag}.${[...n.cls].sort().join('.')}`;

  // every element's measured children, by parent index: the tree below a landmark is read from here, so the rebuild keeps the
  // wrappers the page had instead of a flat list of its content
  const kidsOf = new Map<number, DomNode[]>();
  for (const e of els) {
    const arr = kidsOf.get(e.p) ?? [];
    arr.push(e);
    kidsOf.set(e.p, arr);
  }

  /**
   * The measured subtree below one element, nested as the page has it. A nested landmark is a `comp` node (the component that
   * renders it) and is not walked into, so no element is written twice: the child component writes its own subtree.
   */
  /**
   * Round 97: the page's own carousel strip — the one layout the capture could not measure, written as one rule instead of a guess.
   *
   * A JavaScript-driven slider gives every card its position on every frame, so what `design/dom.json` holds for those cards is a
   * frame of the animation (the measured anchors sit in one column, each 309 px below the last, while the page shows them in a
   * row). Writing that frame as if it were layout is what makes a rebuild wrap the page's cards into a grid that covers its
   * header. The rule below reads the shape instead: in the element the site's renderer draws into, a run of three or more siblings
   * of one tag, all the measured width and each measured below the one before it, is that strip — and `white-space: nowrap` keeps
   * the measured cards on the one line the page shows them on. Every card keeps its own measured width, classes, href and image;
   * no position is invented, and nothing is placed where the page did not put it.
   *
   * @evidence measured: the measured children of the container that holds the site's `<canvas>` (their tags, widths and y).
   */
  const canvasHosts = new Set(els.filter((e) => e.tag === 'canvas').map((e) => e.p));
  const stripOf = (e: DomNode): string | null => {
    if (!canvasHosts.has(e.i)) return null;
    const groups = new Map<string, DomNode[]>();
    for (const k of kidsOf.get(e.i) ?? []) {
      const arr = groups.get(k.tag) ?? [];
      arr.push(k);
      groups.set(k.tag, arr);
    }
    for (const arr of groups.values()) {
      if (arr.length < 3) continue;
      if (!arr.every((k, i) => i === 0 || k.rect[1] > arr[i - 1].rect[1])) continue;
      return 'white-space: nowrap;';
    }
    return null;
  };

  const subtree = (root: DomNode, compAt: Map<number, string>): TreeNode[] => {
    const rows = kidsOf.get(root.i) ?? [];
    return rows.map((e) => {
      const comp = compAt.get(e.i);
      if (comp) return { i: e.i, tag: e.tag, comp };
      const node: TreeNode = { i: e.i, tag: e.tag };
      if (e.id) node.id = e.id;
      if (e.cls.length) node.cls = e.cls.join(' ');
      if (e.role) node.role = e.role;
      if (e.label) node.label = e.label;
      const strip = stripOf(e);
      if (strip) node.style = `${e.style ? `${e.style.replace(/;\s*$/, '')}; ` : ''}${strip}`;
      else if (e.style) node.style = e.style;
      if (e.text) node.text = e.text;
      if (e.href) node.href = e.href;
      if (e.src) node.src = e.src;
      if (e.alt) node.alt = e.alt;
      const kids = subtree(e, compAt);
      if (kids.length) node.children = kids;
      return node;
    });
  };

  const build = (n: DomNode, depth: number): ComponentNode => {
    const seed = n.id || n.label || '';
    const heads0 = descendants(n).filter((e) => HEADINGS.has(e.tag) && e.text);
    const base = seed ? pascal(seed) : heads0[0]?.text ? pascal(heads0[0].text.split(/\s+/).slice(0, 4).join(' ')) : pascal(n.tag);
    const count = (nameTaken.get(base) ?? 0) + 1;
    nameTaken.set(base, count);
    const name = count === 1 ? base : `${base}${count}`;
    const insideEls = descendants(n);
    // repeated sibling structure: the same tag and class signature, three or more times, directly inside this landmark. Read
    // before the content, because an item's own text belongs to the list's data and not again to the section's copy.
    const direct = els.filter((e) => e.p === n.i);
    const buckets = new Map<string, DomNode[]>();
    for (const e of direct) {
      if (SKIP_TAGS.has(e.tag) || inside.has(e.i)) continue;
      const k = signatureOf(e);
      const arr = buckets.get(k) ?? [];
      arr.push(e);
      buckets.set(k, arr);
    }
    const repeated = [...buckets.entries()].filter(([, v]) => v.length >= 3).sort((a, b) => b[1].length - a[1].length)[0];
    const inList = new Set<number>();
    if (repeated) {
      for (const item of repeated[1]) {
        inList.add(item.i);
        for (const e of descendants(item)) inList.add(e.i);
      }
    }
    const contentEls = insideEls.filter((e) => !inList.has(e.i));
    const heads = contentEls.filter((e) => HEADINGS.has(e.tag) && e.text);
    const paragraphs = contentEls
      .filter((e) => (e.tag === 'p' || e.tag === 'blockquote' || e.tag === 'figcaption') && e.text.length > 1)
      .map((e) => e.text)
      .slice(0, 12);
    const links = contentEls
      .filter((e) => e.tag === 'a' && e.href && e.text)
      .map((e) => ({ href: e.href, text: e.text }))
      .slice(0, 16);
    const images = contentEls
      .filter((e) => e.tag === 'img' && e.src)
      .map((e) => ({ src: e.src, alt: e.alt }))
      .slice(0, 12);
    let list: ComponentNode['list'] = null;
    if (repeated) {
      const [signature, elsOf] = repeated;
      const items: ComponentItem[] = elsOf.slice(0, maxItems).map((item) => {
        const all = [item, ...descendants(item)];
        return {
          href: item.href,
          texts: all
            .filter((e) => (e.tag === 'p' || e.tag === 'li' || HEADINGS.has(e.tag) || e.tag === 'span' || e.tag === 'figcaption') && e.text)
            .map((e) => e.text)
            .slice(0, 6),
          links: all.filter((e) => e.tag === 'a' && e.href).map((e) => ({ href: e.href, text: e.text })),
          images: all.filter((e) => e.tag === 'img' && e.src).map((e) => ({ src: e.src, alt: e.alt })),
        };
      });
      const itemTag = elsOf[0].tag;
      list = {
        name: `${name}${pascal(itemTag === 'li' ? 'item' : itemTag)}s`,
        tag: itemTag,
        signature,
        items,
      };
    }
    const kids = depth < 4 ? (children.get(n.i) ?? []).map((c) => build(c, depth + 1)) : [];
    for (const k of kids) k.parent = name;
    // the nested landmarks the tree renders through their own components — built first, because a tree node names the component
    const compAt = new Map<number, string>();
    for (const [k, c] of (children.get(n.i) ?? []).entries()) if (kids[k]) compAt.set(c.i, kids[k].name);
    return {
      name,
      parent: null,
      tag: n.tag,
      id: n.id,
      classes: n.cls,
      role: n.role,
      label: n.label,
      style: stripOf(n) ? `${n.style ? `${n.style.replace(/;\s*$/, '')}; ` : ''}${stripOf(n)}` : (n.style ?? ''),
      href: n.href,
      selector: selectorOf(n),
      rect: n.rect,
      index: n.i,
      text: latin(n.text, ''),
      headings: heads.map((h) => ({ level: Number(h.tag.slice(1)), text: h.text })),
      paragraphs,
      links,
      images,
      list,
      tree: subtree(n, compAt),
      children: kids,
    };
  };

  const roots = (children.get(-1) ?? []).map((n) => build(n, 0));
  // the page's landmarks can hang off `html`/`body` (kept, but not components): those roots are the page's own children
  const flat: ComponentNode[] = [];
  const flatten = (n: ComponentNode) => {
    flat.push(n);
    for (const c of n.children) flatten(c);
  };
  for (const r of roots) flatten(r);
  const kept = flat.slice(0, max);
  // a nested landmark the component cap left out is a `comp` node with no component to render it: it is dropped rather than
  // written as an import of a file that does not exist (and `report/site.md` says the list was capped)
  const names = new Set(kept.map((c) => c.name));
  const prune = (nodes: TreeNode[]): TreeNode[] => {
    const out: TreeNode[] = [];
    for (const node of nodes) {
      if (node.comp && !names.has(node.comp)) continue;
      out.push(node.children ? { ...node, children: prune(node.children) } : node);
    }
    return out;
  };
  for (const c of kept) c.tree = prune(c.tree);
  return kept;
}

/** The component whose measured rectangle/id holds a selector, for the wiring table. */
export function componentForSelector(components: ComponentNode[], selector: string): ComponentNode | null {
  const id = /^#([\w-]+)$/.exec(selector)?.[1];
  const cls = /^\.([\w-]+)$/.exec(selector)?.[1];
  for (const c of components) {
    if (id && c.id === id) return c;
    if (cls && c.classes.includes(cls)) return c;
    if (selector.startsWith('[') && selector.slice(1, -1).split('=')[0] && c.role === selector.replace(/[[\]"'\s=]/g, '').replace('role', '')) return c;
  }
  return null;
}

/** The DOM selectors the site's own decoded code reads — the layer's `querySelector('#home-goal')` and `getElementById`. */
export function selectorsReadBy(code: string | null): string[] {
  if (!code) return [];
  const out = new Set<string>();
  for (const m of code.matchAll(/querySelector(?:All)?\(\s*['"`]([^'"`]+)['"`]/g)) out.add(m[1].trim());
  for (const m of code.matchAll(/getElementById\(\s*['"`]([^'"`]+)['"`]/g)) out.add(`#${m[1].trim()}`);
  return [...out].filter((s) => /^[#.[]/.test(s)).slice(0, 40);
}

/**
 * lightningcss is loaded when the stage runs, not when the CLI starts: a CLI whose install has no build of lightningcss for
 * this platform still answers `dea --version`, and this stage then keeps every sheet as captured and says so.
 */
type LightningTransform = typeof import('lightningcss').transform;
let lightning: { transform: LightningTransform } | null | undefined;

async function loadLightningcss(): Promise<{ transform: LightningTransform } | null> {
  if (lightning !== undefined) return lightning;
  try {
    const m = await import('lightningcss');
    lightning = typeof m.transform === 'function' ? { transform: m.transform } : null;
  } catch {
    lightning = null;
  }
  return lightning;
}

const lineCount = (text: string): number => {
  if (!text) return 0;
  const n = text.split('\n').length;
  return text.endsWith('\n') ? n - 1 : n;
};

/**
 * A stylesheet cut at its top-level boundaries: every rule and at-rule with its block, in the sheet's own order. The scanner
 * follows comments, quoted strings and escapes, and counts braces, so a `}` inside a string or a comment is not a boundary and
 * a boundary is only taken at depth 0 — which is what makes every piece a valid stylesheet on its own.
 */
export function cssSegments(css: string): string[] {
  const out: string[] = [];
  let start = 0;
  let depth = 0;
  let i = 0;
  while (i < css.length) {
    const c = css[i];
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const quote = c;
      i++;
      while (i < css.length) {
        if (css[i] === '\\') {
          i += 2;
          continue;
        }
        if (css[i] === quote) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (c === '{') {
      depth++;
      i++;
      continue;
    }
    if (c === '}') {
      depth = Math.max(0, depth - 1);
      i++;
      if (depth === 0) {
        out.push(css.slice(start, i));
        start = i;
      }
      continue;
    }
    if (c === ';' && depth === 0) {
      i++;
      out.push(css.slice(start, i));
      start = i;
      continue;
    }
    i++;
  }
  if (start < css.length) out.push(css.slice(start));
  return out;
}

/**
 * Split a stylesheet into files of at most `budget` lines, at top-level rule boundaries only.
 *
 * A rule that is on its own longer than a whole file is kept whole: cutting inside a block would change the site's CSS, and a
 * chunk that is one line over the limit is honest where a broken rule is not. The caller names that case in the report.
 */
export function splitCss(css: string, budget: number): string[] {
  const segments = cssSegments(css);
  if (lineCount(css) <= budget) return [css];
  const chunks: string[] = [];
  let current = '';
  let lines = 0;
  for (const seg of segments) {
    // whitespace between rules is part of neither: it rides along with the chunk it follows and costs no line
    if (!seg.trim()) {
      current += seg;
      continue;
    }
    const n = lineCount(seg);
    if (current.trim() && lines + n > budget) {
      chunks.push(current);
      current = '';
      lines = 0;
    }
    current += seg;
    lines += n;
  }
  if (current.trim()) chunks.push(current);
  return chunks.length ? chunks : [css];
}

/** A sheet's header names its source, and which chunk of how many it is. It is 1 line, so a chunk keeps its whole line budget. */
function sheetHeader(input: { url: string; inline: boolean; bytes: number; reemitted: boolean; part?: { index: number; of: number } }): string {
  const from = input.inline ? 'an inline <style>' : 'the page’s own stylesheet';
  const how = input.reemitted ? ', re-emitted with lightningcss' : ' (kept as captured: lightningcss could not parse it)';
  const part = input.part ? `; part ${input.part.index} of ${input.part.of}, split at a top-level rule boundary` : '';
  return `/* @evidence measured: ${input.url} — ${input.bytes} bytes captured from ${from}${how}${part} */`;
}

/**
 * Re-emit the captured stylesheets with lightningcss. The output is the site's own rules — lightningcss parses and prints them,
 * lowering what a browser would have lowered and keeping every declaration; it does not add, drop or rename one silently. A
 * sheet it cannot parse is written exactly as captured, with the error in the plan, because a rebuild with the site's own bytes
 * is better than one with DEA's guess at them.
 *
 * v5 2.3's 400-line limit is a file limit, and a real site can ship one 90 KB stylesheet: so a re-emitted sheet that is over it is
 * split at its top-level rule boundaries into `000-app-01.css`, `-02.css`, … in the sheet's own order, all imported from
 * `styles/site.css` in that order. Every rule, its order and the cascade are the site's; only the file boundaries are DEA's
 * (`org:`, declared here).
 */
export async function reemitStyles(sheets: SiteSheet[]): Promise<{ sheets: SheetResult[]; files: Record<string, string> }> {
  const lc = await loadLightningcss();
  const out: SheetResult[] = [];
  const files: Record<string, string> = {};
  const seen = new Map<string, number>();
  for (const [i, sh] of sheets.entries()) {
    const base = sh.inline
      ? 'inline'
      : (() => {
          try {
            return new URL(sh.url).pathname.split('/').filter(Boolean).pop() ?? 'sheet';
          } catch {
            return 'sheet';
          }
        })();
    const stem = `${String(i).padStart(3, '0')}-${(base || 'sheet')
      .replace(/\.css$/i, '')
      .replace(/[^\w.-]+/g, '_')
      .slice(0, 48)}`;
    const n = (seen.get(stem) ?? 0) + 1;
    seen.set(stem, n);
    const fileStem = n === 1 ? stem : `${stem}-${n}`;
    let code = sh.text;
    let reemitted = false;
    let warnings: string[] = [];
    let error: string | null = null;
    try {
      if (!lc) throw new Error('lightningcss is not installed in this build, so the sheet is kept as captured');
      const r = lc.transform({
        filename: base,
        code: Buffer.from(sh.text),
        minify: false,
        errorRecovery: true,
        // no `targets`: the rebuild is read by a current browser, and lowering to an old one is a choice the site did not make
      });
      code = r.code.toString();
      reemitted = true;
      warnings = (r.warnings ?? []).map((w) => {
        const loc = w.loc ? ` (line ${w.loc.line}:${w.loc.column})` : '';
        return `${w.message}${loc}`;
      });
    } catch (e) {
      error = String((e as Error)?.message ?? e)
        .split('\n')[0]
        .slice(0, 300);
    }
    const chunks = splitCss(code, SHEET_CHUNK_LINES);
    const written: string[] = [];
    for (const [k, chunk] of chunks.entries()) {
      const path = chunks.length === 1 ? `styles/sheets/${fileStem}.css` : `styles/sheets/${fileStem}-${String(k + 1).padStart(2, '0')}.css`;
      const header = [
        sheetHeader({
          url: sh.url,
          inline: sh.inline,
          bytes: sh.text.length,
          reemitted,
          part: chunks.length === 1 ? undefined : { index: k + 1, of: chunks.length },
        }),
      ];
      // a single rule longer than a whole file cannot be cut without changing the site's CSS; it is declared, not hidden
      if (lineCount(chunk) + header.length > L4_MAX_LINES)
        header.push(
          `/* @size: measured — one top-level rule of ${lineCount(chunk)} lines, kept whole: splitting it inside its block would change the site’s CSS. Named in report/site.md. */`,
        );
      files[path] = `${header.join('\n')}\n${chunk}${chunk.endsWith('\n') ? '' : '\n'}`;
      written.push(path);
    }
    out.push({
      url: sh.url,
      inline: sh.inline,
      bytes: sh.text.length,
      outBytes: code.length,
      file: written[0],
      files: written,
      reemitted,
      warnings,
      error,
    });
  }
  const index = out.flatMap((r) => r.files.map((f) => `@import "./sheets/${f.split('/').pop()}";`)).join('\n');
  files['styles/site.css'] =
    `/* @evidence measured: every stylesheet the page carried, in the order it declared them, re-emitted with lightningcss (MPL-2.0). A sheet lightningcss could not parse is kept byte for byte and named in report/site.md. */\n${index}\n`;
  files['styles/index.json'] = `${JSON.stringify({ schema: 'dea.styles/1', sheets: out }, null, 2)}\n`;
  return { sheets: out, files };
}

/** The site's routes as files: `app/<path>/page.tsx` and `content/<slug>.json`, with the content that was captured. */
export function routePlan(routes: RouteDoc | null): { routes: SiteRoute[]; files: Record<string, string>; gaps: string[] } {
  const out: SiteRoute[] = [];
  const files: Record<string, string> = {};
  const gaps: string[] = [];
  if (!routes) return { routes: out, files, gaps };
  const taken = new Set<string>();
  for (const r of routes.routes) {
    const path = r.path === '/' ? '/' : r.path;
    const segs = path.split('/').filter(Boolean);
    const bad = segs.find((s) => !/^[\w.~%+-]+$/.test(s));
    if (bad) {
      gaps.push(`route ${path} was not written: its segment "${bad}" is not a path a file can hold verbatim`);
      continue;
    }
    const base = path === '/' ? 'home' : slug(path);
    const contentFile = `content/${base}.json`;
    if (taken.has(base)) {
      gaps.push(`route ${path} was not written: its content file (${contentFile}) is taken by another route`);
      continue;
    }
    taken.add(base);
    const content: RouteContent | null = r.content;
    files[contentFile] = `${JSON.stringify(
      {
        schema: 'dea.content/1',
        path,
        url: r.url,
        source: r.source,
        linkText: r.text,
        captured: Boolean(content?.captured),
        status: content?.status ?? 0,
        title: content?.title ?? '',
        description: content?.description ?? '',
        lang: content?.lang ?? '',
        headings: content?.headings ?? [],
        paragraphs: content?.paragraphs ?? [],
        images: content?.images ?? [],
        links: content?.links ?? [],
        framework: content?.framework ?? null,
        ...(content?.error ? { error: content.error } : {}),
      },
      null,
      2,
    )}\n`;
    const textChars = content ? content.paragraphs.reduce((n, p) => n + p.length, 0) : 0;
    out.push({
      path,
      file: path === '/' ? 'app/page.tsx' : `app/${segs.join('/')}/page.tsx`,
      contentFile,
      name: path === '/' ? 'Home' : pascal(segs.join(' ')),
      captured: Boolean(content?.captured),
      title: content?.title ?? '',
      source: r.source,
      textChars,
      error: content?.error ?? null,
    });
    if (!content) gaps.push(`route ${path} was found but not visited (route capture limit); its URL is written and its content is a gap`);
    else if (!content.captured)
      gaps.push(`route ${path} did not answer for its content read (${content.error ?? 'no answer'}); its page is written empty and the gap is named`);
    else if (textChars === 0 && content.headings.length === 0)
      gaps.push(`route ${path} answered, but the read found neither headings nor paragraphs in it (a canvas-only page, or a page behind a shell)`);
  }
  files['content/routes.json'] = `${JSON.stringify(
    {
      schema: 'dea.routes/1',
      site: routes.url,
      home: routes.home,
      measured: routes.routes.length,
      captured: routes.captured,
      links: routes.links,
      limits: routes.limits,
      routes: out.map((r) => ({ path: r.path, file: r.file, content: r.contentFile, source: r.source, captured: r.captured })),
    },
    null,
    2,
  )}\n`;
  return { routes: out, files, gaps };
}

/**
 * The fonts: read each file's own bits, decide whether it may travel, and for one that may not, measure a free stand-in and
 * emit the `@font-face` that keeps the site's own family name with the swap's metrics.
 */
export async function fontPlan(input: {
  fonts: FontFile[];
  swapFont?: FontFile | null;
  metrics?: FontMetrics[] | null;
}): Promise<{ fonts: SiteFontRow[]; files: Record<string, string>; gaps: string[]; assets: SiteAsset[] }> {
  const gaps: string[] = [];
  const assets: SiteAsset[] = [];
  const all = input.swapFont ? [...input.fonts, input.swapFont] : input.fonts;
  const metrics = input.metrics ?? (all.length ? await readFontMetrics(all) : []);
  const byFile = new Map(metrics.map((m) => [m.file, m]));
  const rows: SiteFontRow[] = [];
  const css: string[] = [
    '/* @evidence measured: the site’s @font-face rules and each font file’s own OS/2 + name tables, read with fontTools (MIT).',
    '   A font whose own bits allow installation is served as itself; one that does not is served by a free font under the same',
    '   family name, with the measured size-adjust/override so the text sets at the same width and the same line box. */',
  ];
  const swapMetrics = input.swapFont ? byFile.get(input.swapFont.file) : undefined;
  for (const f of input.fonts) {
    const m = byFile.get(f.file);
    if (!m || m.error) {
      const reason = m?.error ?? 'the font file was not among the run’s font files';
      rows.push({
        family: f.family,
        weight: f.weight,
        style: f.style,
        file: f.file,
        metrics: m ?? emptyMetrics(f),
        licence: { verdict: 'unknown', reason },
        verdict: 'unknown',
        swap: null,
        css: '',
      });
      gaps.push(`font ${f.family} ${f.weight} (${f.file}): its licence could not be read — ${reason}`);
      continue;
    }
    const licence = readLicence({ fsType: m.fsType, licence: m.name.licence, licenceUrl: m.name.licenceUrl });
    if (licence.verdict === 'installable') {
      const rule = `/* @evidence measured: ${f.family} ${f.weight} ${f.style}, fsType ${m.fsType}, licence: "${m.name.licence.slice(0, 120) || 'none stated'}" */
@font-face {
  font-family: "${f.family}";
  src: url("/${f.file.replace(/^public\//, '')}") format("${fontFormat(f.file)}");
  font-weight: ${f.weight};
  font-style: ${f.style};
  font-display: swap;
}`;
      css.push(rule);
      rows.push({ family: f.family, weight: f.weight, style: f.style, file: f.file, metrics: m, licence, verdict: 'installable', swap: null, css: rule });
      // the file the rule points at has to be in the codebase, or the rebuild sets its text in a fallback face and the browser’s
      // 404 is the only trace of it: the bytes are copied, unchanged, to `site/public/fonts/` (Next serves `public/` at `/`)
      assets.push({ kind: 'font', path: f.file, source: f.source, family: f.family, weight: f.weight, style: f.style, reason: licence.reason });
      continue;
    }
    // restricted: the file is not shipped, and a free one stands in under the same family name
    const candidate = input.swapFont && swapMetrics && !swapMetrics.error ? { file: input.swapFont.file, m: swapMetrics, family: input.swapFont.family } : null;
    if (!candidate) {
      rows.push({
        family: f.family,
        weight: f.weight,
        style: f.style,
        file: f.file,
        metrics: m,
        licence,
        verdict: licence.verdict === 'unknown' ? 'unknown' : 'restricted',
        swap: null,
        css: '',
      });
      gaps.push(
        `font ${f.family} (${f.file}): ${licence.reason} — no free stand-in was measured, so the page keeps a fallback stack and its line breaks will differ (pass --swap-font <a free .ttf/.otf/.woff2>)`,
      );
      continue;
    }
    const match = metricMatch(m, candidate.m);
    const rule = swapFaceCss({
      family: f.family,
      weight: f.weight,
      style: f.style,
      url: `/${candidate.file.replace(/^public\//, '')}`,
      format: fontFormat(candidate.file),
      match,
      licence: candidate.m.name.licence ? candidate.m.name.licence.slice(0, 80) : candidate.m.name.fullName || 'free font',
    });
    css.push(rule);
    rows.push({
      family: f.family,
      weight: f.weight,
      style: f.style,
      file: f.file,
      metrics: m,
      licence,
      verdict: licence.verdict === 'unknown' ? 'unknown' : 'restricted',
      swap: { family: candidate.family, file: candidate.file, license: candidate.m.name.licence.slice(0, 160), match },
      css: rule,
    });
    // the stand-in is served under the restricted font’s family name, so its own file has to be in the codebase too
    assets.push({
      kind: 'font',
      path: candidate.file,
      source: input.swapFont?.source ?? candidate.file,
      family: candidate.family,
      weight: f.weight,
      style: f.style,
      reason: candidate.m.name.licence ? candidate.m.name.licence.slice(0, 200) : 'a free font, supplied with --swap-font',
    });
    if (Math.abs(match.widthDelta) > 0.005)
      gaps.push(
        `font ${f.family}: the free stand-in ${candidate.family} sets the sample ${(match.widthDelta * 100).toFixed(1)}% ${match.widthDelta > 0 ? 'wider' : 'narrower'} before size-adjust; size-adjust ${match.sizeAdjust}% corrects the average, but individual line breaks may still move`,
      );
  }
  if (!input.fonts.length) gaps.push('no font file was captured, so the rebuild ships no @font-face rule and the report says so');
  return { fonts: rows, files: { 'styles/fonts.css': `${css.join('\n\n')}\n` }, gaps, assets };
}

function emptyMetrics(f: FontFile): FontMetrics {
  return {
    family: f.family,
    weight: f.weight,
    style: f.style,
    file: f.file,
    name: { family: '', subfamily: '', fullName: '', version: '', trademark: '', licence: '', licenceUrl: '' },
    fsType: 0,
    unitsPerEm: 0,
    typoAscender: 0,
    typoDescender: 0,
    typoLineGap: 0,
    hheaAscender: 0,
    hheaDescender: 0,
    capHeight: null,
    xAvgCharWidth: 0,
    avgAdvance: 0,
    sampleCovered: 0,
    glyphs: 0,
    error: 'not read',
  };
}

/**
 * The local files the site names by path, and the ones the rebuild can actually carry.
 *
 * Round 97. A shader module DEA writes keeps the site's own sampler lines (`uTexture: { file: '/textures/1-t9.png' }`) and the
 * page's own DOM keeps its `img src`; a served build answers 404 for each one it does not have, and a texture that does not load
 * is a shader sampling nothing. The run already keeps the bytes the site served for that path (`--own-assets` writes a placeholder
 * of the measured size instead, which is still what the run holds), so the fix is the same one Round 96 made for fonts: copy them
 * into `site/public/` unchanged. A path the run does not hold is named as a gap — DEA invents no texture.
 */
export function localAssetPlan(input: {
  shaderModules: Array<{ file: string; code: string }>;
  sheets: Array<{ url: string; text: string; inline?: boolean }>;
  dom: DomOutline | null;
  localAssets: string[];
  assetRoot: string | null;
}): { rows: TextureRow[]; assets: SiteAsset[]; gaps: string[] } {
  const named = new Map<string, Set<string>>();
  const note = (url: string, by: string) => {
    if (!named.has(url)) named.set(url, new Set());
    named.get(url)!.add(by);
  };
  // a path the site itself asks for: one slash at the root, no scheme, no query
  const LOCAL = /(^|[\s'"`(])\/((?:textures|images|assets|models|audio|videos)\/[\w./%-]+)/g;
  for (const m of input.shaderModules) for (const hit of m.code.matchAll(LOCAL)) note(`/${hit[2]}`, m.file);
  for (const sh of input.sheets) for (const hit of sh.text.matchAll(LOCAL)) note(`/${hit[2]}`, sh.inline ? 'the page’s inline <style>' : sh.url);
  for (const e of input.dom?.elements ?? []) if (e.src.startsWith('/')) note(e.src.split(/[?#]/)[0], 'content/dom.json');
  const have = new Set(input.localAssets.map((p) => p.replace(/^\.?\//, '')));
  const rows: TextureRow[] = [];
  const assets: SiteAsset[] = [];
  const gaps: string[] = [];
  for (const [url, by] of [...named.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const rel = url.slice(1);
    const at = have.has(rel) ? rel : have.has(`public/${rel}`) ? `public/${rel}` : null;
    const namedBy = [...by].sort();
    if (!at) {
      rows.push({ url, path: `public/${rel}`, namedBy, carried: false });
      gaps.push(`${url} is named by ${namedBy.join(', ')}, but the run does not hold that file: the served build answers 404 for it`);
      continue;
    }
    rows.push({ url, path: `public/${rel}`, namedBy, carried: true });
    assets.push({
      kind: 'texture',
      path: `public/${rel}`,
      source: input.assetRoot ? `${input.assetRoot.replace(/\/$/, '')}/${at}` : '',
      reason: `named by ${namedBy.join(', ')}`,
    });
  }
  return { rows, assets, gaps };
}

/**
 * The measured WebGL canvas the page itself has, if any.
 *
 * Round 97. A site that draws its hero in WebGL has a `<canvas>` in the DOM it measured — the element its own renderer appends to
 * — and that element is where the stage belongs: the site's stylesheet (or its own inline style) already sizes it (`1440×900` at
 * the section's own origin, above the section's background and below its `z-index:10` text layer), so mounting the rebuild's
 * `Stage` there reproduces the page's own stacking instead of putting a fixed layer behind a white section. Writing the canvas as
 * an empty element, which is what Rounds 92–96 did, mounts a canvas that paints nothing and lets the DOM behind it show through.
 */
export function measuredCanvas(dom: DomOutline | null): { index: number; selector: string; id: string } | null {
  const el = dom?.elements.find((e) => e.tag === 'canvas');
  return el ? { index: el.i, selector: selectorOf(el), id: el.id } : null;
}

/**
 * The DOM wiring: the selectors the site's own code reads, and the component the rebuild gives each one. This is the link
 * Phase D's layer needed: the translated classes measure `#home-goal`, so the rebuilt page has to have a `#home-goal` that is
 * the same section — and when it does not, that is a gap the report names instead of a runtime `null`.
 */
export function wiringPlan(components: ComponentNode[], layerModule: string | null, manifest: HeroManifest | null): SiteWiring[] {
  const selectors = selectorsReadBy(layerModule);
  const rows: SiteWiring[] = selectors.map((selector) => {
    const c = componentForSelector(components, selector);
    return {
      selector,
      component: c?.name ?? null,
      readBy: manifest ? 'the app’s own singleton layer (Phase D), translated from the bundle' : 'the site’s own code (no translated layer in this run)',
      matched: Boolean(c),
    };
  });
  return rows;
}

/** The whole Phase 4 analysis, from the evidence the design run and the teardown left. */
export async function buildSitePlan(input: SiteInput): Promise<SitePlan> {
  const { sheets, files: styleFiles } = await reemitStyles(input.sheets);
  const components = groupComponents(input.dom);
  const route = routePlan(input.routes);
  const font = await fontPlan({ fonts: input.fonts, swapFont: input.swapFont ?? null });
  // Round 97: the local files the site names by path (a shader's sampler, a page's img) travel with the codebase when the run
  // holds them, the way the fonts do
  const local = localAssetPlan({
    shaderModules: input.shaderModules ?? [],
    sheets: input.sheets.map((s) => ({ url: s.url, text: s.text })),
    dom: input.dom,
    localAssets: input.localAssets ?? [],
    assetRoot: input.assetRoot ?? null,
  });
  const canvas = measuredCanvas(input.dom);
  const wiring = wiringPlan(components, input.hero?.layerModule ?? null, input.hero?.manifest ?? null);
  const gaps = [...route.gaps, ...font.gaps, ...local.gaps];
  for (const s of sheets) {
    if (s.error) gaps.push(`stylesheet ${s.url} was kept exactly as captured: lightningcss could not parse it (${s.error})`);
    for (const w of s.warnings.slice(0, 4)) gaps.push(`stylesheet ${s.url}: lightningcss warning — ${w}`);
  }
  if (input.dom?.truncated) gaps.push(`the DOM outline stopped at ${input.dom.counts.elements} elements, so components past that point are not in the plan`);
  if (components.length >= 40)
    gaps.push(
      'the component list stops at 40 landmarks: a nested landmark past that point is not written as a component, and its element is left out of the tree it sits in',
    );
  if (!input.dom) gaps.push('no DOM outline was captured, so no component could be grouped');
  if (!input.routes) gaps.push('no route list was captured, so the rebuild has the home page only');
  for (const w of wiring)
    if (!w.matched) gaps.push(`the site’s own code reads ${w.selector}, but no measured element carries it: the translated layer would read null there`);
  const split = sheets.reduce((n, s) => n + s.files.length, 0);
  const wrappers = components.reduce((n, c) => n + countTree(c.tree), 0);
  const stylesLine = sheets.length
    ? `${sheets.length} stylesheet${sheets.length === 1 ? '' : 's'} re-emitted (${sheets.reduce((n, s) => n + s.bytes, 0)} → ${sheets.reduce((n, s) => n + s.outBytes, 0)} bytes${split > sheets.length ? `, split into ${split} files` : ''}${sheets.some((s) => s.error) ? `, ${sheets.filter((s) => s.error).length} kept as captured` : ''})`
    : 'no stylesheet was captured';
  const line = `site: ${components.length} component${components.length === 1 ? '' : 's'}, ${wrappers} measured wrapper element${wrappers === 1 ? '' : 's'}, ${stylesLine}, ${route.routes.length} route${route.routes.length === 1 ? '' : 's'} (${route.routes.filter((r) => r.captured).length} with content), ${font.fonts.length} font${font.fonts.length === 1 ? '' : 's'} (${font.fonts.filter((f) => f.verdict === 'installable').length} installable, ${font.fonts.filter((f) => f.verdict === 'restricted').length} restricted, ${font.assets.length} file${font.assets.length === 1 ? '' : 's'} copied), ${local.rows.length} local asset${local.rows.length === 1 ? '' : 's'} named by the site (${local.rows.filter((r) => r.carried).length} carried by the run), ${canvas ? `WebGL canvas \`${canvas.selector || canvas.id || 'canvas'}\` mounts the stage in place` : 'no measured canvas'}, ${wiring.filter((w) => w.matched).length}/${wiring.length} DOM selectors wired`;
  const plan: SitePlan = {
    site: input.site,
    target: input.target,
    styles: sheets,
    components,
    routes: route.routes,
    fonts: font.fonts,
    fontAssets: font.assets,
    textures: local.rows,
    textureAssets: local.assets,
    wiring,
    dom: input.dom
      ? {
          elements: input.dom.counts.elements,
          sections: input.dom.counts.sections,
          links: input.dom.counts.links,
          images: input.dom.counts.images,
          components: components.length,
          truncated: input.dom.truncated,
        }
      : null,
    routeList: input.routes
      ? {
          measured: input.routes.routes.length,
          written: route.routes.length,
          captured: route.routes.filter((r) => r.captured).length,
          limits: input.routes.limits,
        }
      : null,
    gaps,
    gl: {
      passes: (input.shaderModules ?? []).map((m) => ({ file: m.file, name: m.name, fullscreen: m.fullscreen, points: m.points, code: m.code })),
      quads: wiring
        .filter((w) => w.matched)
        .map((w) => {
          const c = components.find((x) => x.name === w.component);
          return c ? { selector: w.selector, rect: c.rect } : null;
        })
        .filter((q): q is { selector: string; rect: [number, number, number, number] } => q !== null),
      canvas: canvas ? { index: canvas.index, selector: canvas.selector, id: canvas.id } : null,
      // the stage mounts in the measured canvas' own element when the page has one (its stacking context is the page's), and at
      // the top of the page only when it does not; with no shader module there is no stage at all
      mount: !(input.shaderModules ?? []).length ? null : canvas ? 'dom' : 'page',
    },
    files: {},
    line,
  };
  plan.files = { ...styleFiles, ...route.files, ...font.files, ...provenance(plan) };
  return plan;
}

/** How many measured elements a component's tree writes below it (a `comp` node counts as the one element it renders). */
export function countTree(nodes: TreeNode[]): number {
  let n = 0;
  for (const node of nodes) n += 1 + countTree(node.children ?? []);
  return n;
}

/** `dea/provenance.json` and `dea/gaps.md`: the sources behind the plan and the gaps it names. */
function provenance(plan: SitePlan): Record<string, string> {
  return {
    'dea/provenance.json': `${JSON.stringify(
      {
        schema: 'dea.provenance/1',
        site: plan.site,
        lines: 'every file names the evidence it was written from in its own header; this index lists the sources by kind',
        sources: {
          styles: plan.styles.map((s) => ({ file: s.file, files: s.files, from: s.url, bytes: s.bytes, outBytes: s.outBytes, reemitted: s.reemitted })),
          dom: plan.dom
            ? 'design/dom.json (the page’s own elements, ids, classes and rectangles): kept as the measured tree in content/dom.json, nested as the page has it'
            : null,
          routes: plan.routes.map((r) => ({ path: r.path, file: r.file, content: r.contentFile, from: r.source })),
          fonts: plan.fonts.map((f) => ({ family: f.family, file: f.file, verdict: f.verdict, reason: f.licence.reason })),
          fontFiles: plan.fontAssets.map((a) => ({
            file: `${a.path} (copied unchanged from ${a.source})`,
            family: a.family,
            weight: a.weight,
            style: a.style,
            reason: a.reason,
          })),
          textures: plan.textures.map((t) => ({
            url: t.url,
            file: t.carried ? `${t.path} (copied unchanged from the run)` : `${t.path} — not in the run`,
            namedBy: t.namedBy,
          })),
          stage: plan.gl.mount
            ? {
                mount:
                  plan.gl.mount === 'dom'
                    ? `in the measured canvas’ place (${plan.gl.canvas?.selector || plan.gl.canvas?.id})`
                    : 'at the top of the page (no canvas was measured)',
                passes: plan.gl.passes.map((p) => p.file),
              }
            : null,
        },
      },
      null,
      2,
    )}\n`,
    'dea/gaps.md': `# Gaps (Phase 4)\n\n${plan.gaps.length ? plan.gaps.map((g) => `- ${g}`).join('\n') : 'None: every measured stylesheet, component, route and font was written.'}\n`,
  };
}
