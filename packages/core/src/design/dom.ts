// Phase 4 (Round 92): the page's DOM as evidence, not as a picture.
//
// The design run already reads computed styles and the stylesheet text; what it did not keep was the page's own structure: which
// element is a header, a section, a list item, what its id is, and where it sits. That structure is what a rebuild needs to
// group into components and to keep the selectors the site's own code reads (`#home-goal`, a section container) pointing at a
// real element. This file reads it once, as plain data: one row per element, with its parent, its tag, its id, its classes, its
// rectangle and its own text. Nothing is invented: an element the page does not have is not in the outline.

import type { Page } from 'playwright';

export interface DomNode {
  /** index in `elements`, the element's own id in this outline */
  i: number;
  /** the parent's index, -1 for the root (`html`) */
  p: number;
  /** depth from `html` (0) */
  d: number;
  tag: string;
  id: string;
  cls: string[];
  /** the explicit role attribute, else '' (the tag's implicit role is the reader's business) */
  role: string;
  /** aria-label, when the element has one */
  label: string;
  /** [x, y, w, h] in CSS px, relative to the document's top-left, rounded */
  rect: [number, number, number, number];
  /** the element's own direct text (not its children's), trimmed and capped */
  text: string;
  /**
   * The element's own `style` attribute, verbatim, when it carries one (Round 96).
   *
   * Framer — and any page that styles in place — puts part of its layout nowhere else: a page root can be `display:contents`, a
   * fixed layer `position:fixed;top:0;left:0;width:100vw;height:100vh`, a type layer its own font weight. A rebuild that keeps the
   * element and drops its inline style keeps the tag and loses the layout, so the outline reads it too.
   */
  style?: string;
  /** href for an `a`, src for an image/video */
  href: string;
  src: string;
  alt: string;
}

export interface DomOutline {
  schema: 'dea.dom/1';
  url: string;
  viewport: { width: number; height: number };
  /** document height and width at the read, in CSS px */
  document: { width: number; height: number };
  elements: DomNode[];
  /** true when the element cap was reached: the outline is the page's first N elements, not all of them */
  truncated: boolean;
  counts: { elements: number; sections: number; links: number; images: number };
}

/**
 * The elements worth keeping: the page's structure and its content-bearing leaves. A wrapper `div` with no id, no class and no
 * text of its own is the layout's plumbing, not a section; keeping every one of them would make the outline the page's HTML and
 * the grouping meaningless. An element is kept when it is a landmark or a heading or a paragraph or a link, button, media
 * element, or when it carries an id, a role or a class — which is exactly what a component's boundary is read from.
 */
export const OUTLINE_TAGS = new Set([
  'html',
  'body',
  'header',
  'nav',
  'main',
  'footer',
  'section',
  'article',
  'aside',
  'figure',
  'figcaption',
  'form',
  'ul',
  'ol',
  'li',
  'dl',
  'dt',
  'dd',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'blockquote',
  'a',
  'button',
  'img',
  'video',
  'picture',
  'source',
  'canvas',
  'input',
  'label',
  'select',
  'textarea',
  'table',
  'thead',
  'tbody',
  'tr',
  'td',
  'th',
  'iframe',
]);

/**
 * Read the page's outline. One `page.evaluate`, so the whole structure comes from one moment of the page (an element added
 * while the read runs cannot sit in the outline at a position that disagrees with its parent).
 */
export async function readDomOutline(page: Page, opts: { maxElements?: number; maxText?: number; maxStyle?: number } = {}): Promise<DomOutline> {
  const max = opts.maxElements ?? 1500;
  const maxText = opts.maxText ?? 120;
  // an inline style is a page's own layout, but it is also unbounded: a cap keeps a page that styles a data URI inline from
  // turning one row of the outline into a file
  const maxStyle = opts.maxStyle ?? 400;
  const raw = (await page.evaluate(
    ({ maxElements, maxTextChars, maxStyleChars, tags }) => {
      const keep = new Set(tags as string[]);
      const sx = window.scrollX;
      const sy = window.scrollY;
      const out: Array<{
        p: number;
        d: number;
        tag: string;
        id: string;
        cls: string[];
        role: string;
        label: string;
        rect: [number, number, number, number];
        text: string;
        href: string;
        src: string;
        alt: string;
        style?: string;
      }> = [];
      // the index each kept element's child is attached to: an element whose ancestors are all wrappers hangs off the nearest
      // kept ancestor, so the outline is a tree of the page's sections, not of its divs
      const keptIndex = new Map<Element, number>();
      let truncated = false;
      const walk = (el: Element, parent: number, depth: number) => {
        if (out.length >= maxElements) {
          truncated = true;
          return;
        }
        const tag = el.tagName.toLowerCase();
        const id = (el.getAttribute('id') || '').trim();
        const cls = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, 6);
        const role = (el.getAttribute('role') || '').trim();
        const label = (el.getAttribute('aria-label') || '').trim();
        const style = (el.getAttribute('style') || '').trim().slice(0, maxStyleChars);
        const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || '').trim().length > 0);
        const keepThis = parent < 0 || keep.has(tag) || Boolean(id || role || cls.length || label);
        let me = parent;
        let myDepth = depth;
        if (keepThis) {
          const r = el.getBoundingClientRect();
          const own = Array.from(el.childNodes)
            .filter((n) => n.nodeType === 3)
            .map((n) => (n.textContent || '').trim())
            .filter(Boolean)
            .join(' ')
            .replace(/\s+/g, ' ')
            .slice(0, maxTextChars);
          out.push({
            p: parent,
            d: depth,
            tag,
            id,
            cls,
            role,
            label,
            ...(style ? { style } : {}),
            rect: [Math.round(r.left + sx), Math.round(r.top + sy), Math.round(r.width), Math.round(r.height)],
            // an element whose only content is its children keeps an empty text, not its children's
            text: own || (hasText ? '' : ''),
            href: tag === 'a' || tag === 'iframe' ? (el as HTMLAnchorElement).href || '' : '',
            src: tag === 'img' || tag === 'video' || tag === 'source' || tag === 'iframe' ? (el as HTMLImageElement).src || '' : '',
            alt: el.getAttribute('alt') || '',
          });
          me = out.length - 1;
          myDepth = depth;
          keptIndex.set(el, me);
        }
        for (const child of Array.from(el.children)) walk(child, me, myDepth + 1);
      };
      walk(document.documentElement, -1, 0);
      const sections = out.filter((e) => /^(header|nav|main|footer|section|article|aside)$/.test(e.tag)).length;
      const links = out.filter((e) => e.tag === 'a' && e.href).length;
      const images = out.filter((e) => e.tag === 'img').length;
      return {
        viewport: { width: window.innerWidth, height: window.innerHeight },
        document: {
          width: Math.max(document.documentElement.scrollWidth, window.innerWidth),
          height: Math.max(document.documentElement.scrollHeight, window.innerHeight),
        },
        elements: out,
        truncated,
        counts: { elements: out.length, sections, links, images },
      };
    },
    { maxElements: max, maxTextChars: maxText, maxStyleChars: maxStyle, tags: [...OUTLINE_TAGS] },
  )) as Omit<DomOutline, 'schema' | 'url'>;
  return {
    schema: 'dea.dom/1',
    url: page.url(),
    viewport: raw.viewport,
    document: raw.document,
    elements: raw.elements.map((e, i) => ({ ...e, i })),
    truncated: raw.truncated,
    counts: raw.counts,
  };
}

/** `section#home-goal.hero.home-goal` — the element as a CSS selector, the way the report and the wiring table name it. */
export function selectorOf(n: Pick<DomNode, 'tag' | 'id' | 'cls'>): string {
  return `${n.tag}${n.id ? `#${n.id}` : ''}${n.cls.length ? `.${n.cls.slice(0, 2).join('.')}` : ''}`;
}

/** the children of `i` in the outline, in document order */
export function childrenOf(outline: DomOutline, i: number): DomNode[] {
  return outline.elements.filter((e) => e.p === i);
}
