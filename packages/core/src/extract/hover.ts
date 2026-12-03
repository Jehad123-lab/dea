// CSS :hover, read from the site and carried into the kit.
//
// Round 84's finding: the kit's page is DEA's own absolute boxes keyed by their DOM path (`data-dea-k`), and nothing in it
// answered the pointer — the site's own `:hover` rules were never read. This module reads them the two ways there are, and
// keeps which way each one came from:
//
//  - declared: every rule the page's stylesheets hold whose selector carries `:hover`, matched against the live document and
//    mapped onto the layout items DEA recorded (the element itself, or the item inside it that stands for it). No pointer, so
//    it costs one evaluate and covers the whole page.
//  - measured: a real pointer is moved over the element (the browser's own hit testing sets `:hover`, which a script cannot),
//    the computed style is read before and after, and the difference is kept only when it reverts once the pointer leaves. This
//    is what proves the declared rules and catches the states a site turns on from JavaScript.
//
// Both are values read from the site, not guesses. Where a measured state exists for a key it replaces the declared one.

import type { HeroLayout } from './generate.ts';

/** One element's hover state, as the site shows it. */
export interface HoverState {
  /** the layout item's key (`data-dea-k` in the kit) the state applies to */
  k: string;
  /** the site's own selector that produced it (evidence), or the element's own descriptor for a measured one */
  sel: string;
  /** property → value as the site's rule (declared) or computed style diff (measured) gives it */
  decls: Record<string, string>;
  from: 'declared' | 'measured';
  /** the element the rule matched, as its DOM path (so the mapping can be checked) */
  at: string;
  /** 'self' when the matched element is the item itself, 'inside' when the item stands in for a box inside it */
  via: 'self' | 'inside';
  /** the transition the element has at rest, read from its computed style (a hover rule that fades uses it) */
  transition?: string;
  /** the cursor the element shows (only when it is not the default) */
  cursor?: string;
  /** what a person sees there: the element's text or its label, shortened */
  what?: string;
}

/** The keys a layout holds, for the browser side to map its elements onto. */
export function hoverKeys(l: HeroLayout): string[] {
  const keys = [...l.boxes.map((b) => b.k), ...(l.shapes ?? []).map((s) => s.k), ...(l.graphics ?? []).map((g) => g.k)].filter((k): k is string => Boolean(k));
  return [...new Set(keys)];
}

/**
 * Read every `:hover` rule the page declares and map it onto the layout's items. Runs in the page: returns the states, how
 * many rules and stylesheets were looked at, and what could not be read. One evaluate, no pointer.
 */
export const HOVER_READ = (keys: string[]) => `(() => {
  const KEYS = new Set(${JSON.stringify(keys)});
  if (!KEYS.size) return { states: [], rules: 0, sheets: 0, limits: ['the layout holds no keys to attach a state to'] };
  // the same path key the layout read uses: tag:index, from the document element down
  const keyOf = (el) => { const p = []; for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement || (n.getRootNode && n.getRootNode().host) || null) { let i = 1; for (let s = n.previousElementSibling; s; s = s.previousElementSibling) i++; p.push(n.tagName.toLowerCase() + ':' + i); } return p.reverse().join('>'); };
  // the item that stands in for the matched element: itself when it was recorded, else the nearest recorded box inside it
  const owner = (k) => {
    if (KEYS.has(k)) return { key: k, via: 'self' };
    let best = null;
    for (const K of KEYS) if (K.startsWith(k + '>') && (!best || K.length < best.length)) best = K;
    return best ? { key: best, via: 'inside' } : null;
  };
  const textOf = (el) => String(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '').replace(/\\s+/g, ' ').trim().slice(0, 40);
  // a transition that does nothing (the default) is not worth carrying
  const transOf = (cs) => { const t = cs.transition; return t && !/^(all )?0s( ease 0s)?$/.test(t.trim()) ? t.trim() : undefined; };
  const limits = [];
  const states = [];
  const seen = new Set();
  let rules = 0, sheets = 0, scanned = 0, unmatchedEls = 0;
  const walkRules = (list, baseSel) => {
    for (const r of list) {
      if (scanned > 6000) { if (!limits.includes('the page has more than 6000 rules: the read stopped there')) limits.push('the page has more than 6000 rules: the read stopped there'); return; }
      scanned++;
      // a style rule has a selectorText (and, under CSS nesting, may hold nested rules too); @media, @supports, @layer and
      // @container have only the inner list: their rules keep their own selectors
      if (r.selectorText === undefined) {
        const inner = r.cssRules || (r.styleSheet && r.styleSheet.cssRules);
        if (inner && inner.length) walkRules(inner, baseSel);
        continue;
      }
      const text = String(r.selectorText);
      // a nested rule says '&:hover': the parent's selector takes the ampersand's place
      const full = baseSel && text.indexOf('&') >= 0 ? text.split('&').join(baseSel) : text;
      if (r.cssRules && r.cssRules.length) walkRules(r.cssRules, full);
      if (full.indexOf(':hover') < 0) continue;
      rules++;
      // an empty value is a reset with nothing to show; a var() is resolved to the value the element actually gets, so
      // the kit's own tokens.css (which does not hold the site's variable names) still shows the right colour
      const resolve = (el, v) => {
        if (!v || !v.includes('var(')) return v;
        let out = v, guard = 0;
        while (out.includes('var(') && guard++ < 4) {
          out = out.replace(/var((--[w-]+)(?:s*,s*([^)]*))?)/g, (_m, name, fallback) => {
            const got = getComputedStyle(el).getPropertyValue(name).trim() || String(fallback ?? '').trim();
            return got;
          });
        }
        return out.trim();
      };
      const rawDecls = {};
      for (let i = 0; i < r.style.length; i++) {
        const p = r.style[i];
        if (p.startsWith('--')) continue;
        rawDecls[p] = r.style.getPropertyValue(p).trim();
      }
      if (!Object.keys(rawDecls).length) continue;
      for (const part of full.split(',')) {
        const sel = part.trim();
        if (!sel || sel.indexOf(':hover') < 0 || sel.indexOf('::') >= 0) continue;
        // the same rule without :hover finds every element it can apply to
        const base = sel.replace(/:hover/g, '').trim();
        if (!base) continue;
        let els;
        try { els = document.querySelectorAll(base); } catch { continue; }
        if (els.length > 200) { unmatchedEls += els.length; if (!limits.includes('a rule matches more than 200 elements: only its first 200 were mapped')) limits.push('a rule matches more than 200 elements: only its first 200 were mapped'); }
        let placed = 0;
        for (const el of Array.from(els).slice(0, 200)) {
          const k = keyOf(el);
          const at = owner(k);
          if (!at) continue;
          const id = at.key + '|' + sel;
          if (seen.has(id)) continue;
          seen.add(id);
          const cs = getComputedStyle(el);
          const decls = {};
          for (const [p, v] of Object.entries(rawDecls)) {
            const got = resolve(el, v);
            if (!got || got.includes('var(')) continue;
            // a declaration that says what the element already shows is not a state: color: currentcolor and friends
            if (got === 'currentcolor') continue;
            const base = cs.getPropertyValue(p).trim();
            const norm = (x) => x.replace(/s+/g, '').toLowerCase();
            if (base && norm(got) === norm(base)) continue;
            decls[p] = got;
          }
          if (!Object.keys(decls).length) continue;
          states.push({ k: at.key, sel, at: k, via: at.via, decls, from: 'declared', transition: transOf(cs), cursor: cs.cursor && cs.cursor !== 'auto' && cs.cursor !== 'default' ? cs.cursor : undefined, what: textOf(el) });
          placed++;
          if (states.length >= 400) { if (!limits.includes('more than 400 (element, rule) pairs: the rest were left out')) limits.push('more than 400 (element, rule) pairs: the rest were left out'); return; }
        }
        if (!placed) unmatchedEls += els.length;
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    sheets++;
    let list;
    try { list = sheet.cssRules; } catch { if (!limits.includes('a stylesheet is cross-origin and could not be read: its :hover rules are missing')) limits.push('a stylesheet is cross-origin and could not be read: its :hover rules are missing'); continue; }
    if (list) walkRules(list, '');
  }
  if (unmatchedEls && !states.length) limits.push('the page has :hover rules but none of their elements is one of the layout items');
  return { states, rules, sheets, limits };
})()`;

/** Only the properties that make sense on a placed box: the site's own layout properties are the kit's, not a state. */
const SKIP = new Set([
  'left',
  'top',
  'right',
  'bottom',
  'inset',
  'width',
  'height',
  'min-width',
  'max-width',
  'min-height',
  'max-height',
  'position',
  'display',
  'visibility',
  'content',
  'transition',
  'transition-property',
  'transition-duration',
  'transition-timing-function',
  'transition-delay',
  'pointer-events',
  'cursor',
  'z-index',
  'float',
  'flex',
  'flex-basis',
  'flex-grow',
  'flex-shrink',
  'order',
  'grid-area',
  'grid-column',
  'grid-row',
]);

/** Properties the kit's own scripts drive every frame; a hover that sets them would fight the scroll and keyframe code. */
const DRIVEN = new Set(['left', 'top', 'width', 'height', 'opacity']);

/**
 * The hover CSS for a layout: a base rule per item that carries the transition and re-enables the pointer, and a `:hover`
 * rule with the site's declarations. `!important` because the kit's items are placed with inline styles, which would
 * otherwise beat a stylesheet rule. Wrapped in a fine-pointer media query so a touch screen keeps the resting look.
 */
export function hoverCss(l: HeroLayout): string {
  const states = l.hover ?? [];
  if (!states.length) return '';
  const items = new Map<string, HeroLayout['boxes'][number] | NonNullable<HeroLayout['shapes']>[number] | NonNullable<HeroLayout['graphics']>[number]>();
  for (const b of l.boxes) if (b.k) items.set(b.k, b);
  for (const s of l.shapes ?? []) if (s.k) items.set(s.k, s);
  for (const g of l.graphics ?? []) if (g.k) items.set(g.k, g);
  const rules: Array<{ k: string; base: string[]; hover: string[]; from: string[] }> = [];
  const byKey = new Map<string, { states: HoverState[] }>();
  for (const s of states) {
    const e = byKey.get(s.k) ?? { states: [] };
    e.states.push(s);
    byKey.set(s.k, e);
  }
  for (const [k, e] of byKey) {
    const item = items.get(k) as (HeroLayout['boxes'][number] & { win?: unknown; kf?: unknown }) | undefined;
    if (!item) continue;
    const moves = Boolean(item.win || item.kf);
    const transition = e.states.map((s) => s.transition).find(Boolean);
    const cursor = e.states.map((s) => s.cursor).find(Boolean);
    const base: string[] = ['pointer-events: auto'];
    if (cursor) base.push(`cursor: ${cursor}`);
    if (transition) base.push(`transition: ${transition}`);
    const decls: Record<string, string> = {};
    for (const s of e.states) for (const [p, v] of Object.entries(s.decls)) if (!SKIP.has(p) && !(moves && DRIVEN.has(p)) && v) decls[p] = v;
    if (!Object.keys(decls).length) continue;
    rules.push({
      k,
      base,
      hover: Object.entries(decls).map(([p, v]) => `${p}: ${v} !important`),
      from: [...new Set(e.states.map((s) => `${s.from}${s.what ? ` ${s.what}` : ''}`))],
    });
  }
  if (!rules.length) return '';
  const sel = (k: string) => `[data-dea-k="${k.replace(/"/g, '\\"')}"]`;
  const L = [
    '/* :hover, read from the site: `declared` is a rule its stylesheet holds, `measured` is the computed style before and after',
    '   a real pointer was moved over the element. Applied with !important because the kit places each item inline. */',
    '@media (hover: hover) and (pointer: fine) {',
  ];
  for (const r of rules) {
    L.push(`  /* ${r.from.join('; ')} */`);
    L.push(`  ${sel(r.k)} { ${r.base.join('; ')} !important; }`);
    L.push(`  ${sel(r.k)}:hover { ${r.hover.join('; ')} }`);
  }
  L.push('}');
  return `${L.join('\n')}\n`;
}

/** The computed properties a measured hover compares before and after the pointer arrives. */
export const HOVER_PROPS = [
  'color',
  'background-color',
  'background-image',
  'background-size',
  'background-position',
  'opacity',
  'transform',
  'border-color',
  'border-radius',
  'border-width',
  'box-shadow',
  'text-decoration-line',
  'text-decoration-color',
  'filter',
  'backdrop-filter',
  'letter-spacing',
  'font-weight',
  'font-size',
  'text-shadow',
  'outline-color',
  'scale',
  'translate',
  'rotate',
  'clip-path',
  'mix-blend-mode',
  'fill',
  'stroke',
  'stroke-width',
];

/** Elements a pointer can be over: links, buttons and the page's own pointer roles, plus the elements a hover rule named. */
export const HOVER_CANDIDATES = (ats: string[]) => `(() => {
  const ATS = new Set(${JSON.stringify(ats)});
  const keyOf = (el) => { const p = []; for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement || (n.getRootNode && n.getRootNode().host) || null) { let i = 1; for (let s = n.previousElementSibling; s; s = s.previousElementSibling) i++; p.push(n.tagName.toLowerCase() + ':' + i); } return p.reverse().join('>'); };
  const textOf = (el) => String(el.innerText || el.getAttribute('aria-label') || el.getAttribute('title') || '').replace(/\\s+/g, ' ').trim().slice(0, 40);
  const out = [];
  const seen = new Set();
  const add = (el, why) => {
    if (!el || seen.has(el)) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return;
    if (cs.pointerEvents === 'none') return;
    const r = el.getBoundingClientRect();
    if (r.width < 12 || r.height < 8 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return;
    const x = Math.round(Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 2));
    const y = Math.round(Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 2));
    // the element under that point is the one a pointer would hover; when a child covers it, that child is the candidate
    const hit = document.elementFromPoint(x, y);
    const target = hit && el.contains(hit) ? hit : el;
    if (seen.has(target)) return;
    seen.add(target);
    const i = out.length;
    // marked now, so the later reads find exactly this element
    target.setAttribute('data-dea-hov', String(i));
    out.push({ i, at: keyOf(target), why, x, y, w: Math.round(r.width), h: Math.round(r.height), what: textOf(target), tag: target.tagName.toLowerCase() });
  };
  for (const el of document.querySelectorAll('a[href],button,[role="button"],label,summary,input[type="button"],input[type="submit"]')) add(el, 'pointer role');
  if (ATS.size) {
    // one pass over the document, so a page with :hover rules on many elements stays a single scan
    for (const el of document.querySelectorAll('body *')) { const k = keyOf(el); if (ATS.has(k)) add(el, 'hover rule'); }
  }
  return out;
})()`;

/** The computed values of HOVER_PROPS for one marked candidate (and, for a text colour that inherits, its children). */
export const HOVER_STYLE = (i: number) => `(() => {
  const el = document.querySelector('[data-dea-hov="${i}"]');
  if (!el) return null;
  const PROPS = ${JSON.stringify(HOVER_PROPS)};
  const read = (node) => { const cs = getComputedStyle(node); const o = {}; for (const p of PROPS) o[p] = cs.getPropertyValue(p); o['transition'] = cs.transition; return o; };
  const own = read(el);
  const kids = Array.from(el.querySelectorAll('*')).slice(0, 4).map((c) => read(c));
  return { own, kids };
})()`;

/** How long a transition takes, from its computed shorthand (`color 0.2s, transform 120ms`): the longest, in ms. */
export function transitionMs(t: string | undefined): number {
  if (!t || /^all( 0s)?$/.test(t.trim())) return 0;
  let ms = 0;
  for (const part of t.split(',')) for (const m of part.matchAll(/([\d.]+)(ms|s)\b/g)) ms = Math.max(ms, Number(m[1]) * (m[2] === 's' ? 1000 : 1));
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Move a real pointer over each candidate and keep the computed difference. The pointer leaves again and the element is read
 * a third time: a difference that is still there after it leaves is an animation, not a hover, and is dropped.
 */
export async function probeHoverStates(
  page: {
    evaluate: (s: string) => Promise<unknown>;
    mouse: { move: (x: number, y: number) => Promise<unknown> };
    waitForTimeout: (ms: number) => Promise<unknown>;
  },
  layout: HeroLayout,
  o: { budgetMs?: number; max?: number; settleMs?: number } = {},
): Promise<{ states: HoverState[]; tried: number; measured: number; ms: number; limits: string[] }> {
  const t0 = Date.now();
  const budget = Math.max(0, o.budgetMs ?? 25_000);
  const max = Math.max(0, o.max ?? 8);
  const settle = Math.max(30, o.settleMs ?? 120);
  const limits: string[] = [];
  const ats = [...new Set((layout.hover ?? []).map((h) => h.at))];
  const cands = (await page.evaluate(HOVER_CANDIDATES(ats)).catch(() => null)) as Array<{
    i: number;
    at: string;
    why: string;
    x: number;
    y: number;
    what: string;
    tag: string;
  }> | null;
  if (!cands?.length) return { states: [], tried: 0, measured: 0, ms: Date.now() - t0, limits: ['no element on the first screen takes a pointer'] };
  const keysOf = new Map<string, string>();
  for (const h of layout.hover ?? []) keysOf.set(h.at, h.k);
  const keys = hoverKeys(layout);
  const owner = (at: string): { k: string; via: 'self' | 'inside' } | null => {
    if (keysOf.has(at)) return { k: keysOf.get(at) as string, via: 'self' };
    if (keys.includes(at)) return { k: at, via: 'self' };
    let best: string | null = null;
    for (const k of keys) if (k.startsWith(`${at}>`) && (!best || k.length < best.length)) best = k;
    return best ? { k: best, via: 'inside' } : null;
  };
  const states: HoverState[] = [];
  let tried = 0;
  const order = cands.slice().sort((a, b) => (a.why === 'pointer role' ? 0 : 1) - (b.why === 'pointer role' ? 0 : 1) || a.i - b.i);
  for (const c of order) {
    if (tried >= max) {
      limits.push(`the pointer test stopped after ${max} element(s)`);
      break;
    }
    if (Date.now() - t0 > budget) {
      limits.push(`the pointer test used its ${Math.round(budget / 1000)} s budget after ${tried} element(s)`);
      break;
    }
    const at = owner(c.at);
    if (!at) continue;
    tried++;
    const base = (await page.evaluate(HOVER_STYLE(c.i)).catch(() => null)) as { own: Record<string, string>; kids: Array<Record<string, string>> } | null;
    if (!base) continue;
    // a hover that fades is read once it has arrived: the element's own transition says how long that is
    const fade = Math.min(1500, transitionMs(base.own.transition) + 120);
    const wait = Math.max(settle, fade);
    await page.mouse.move(c.x, c.y).catch(() => {});
    await page.waitForTimeout(wait);
    const on = (await page.evaluate(HOVER_STYLE(c.i)).catch(() => null)) as typeof base;
    if (!on) continue;
    const decls: Record<string, string> = {};
    for (const p of HOVER_PROPS) {
      const a = base.own[p];
      const b = on.own[p];
      if (a !== undefined && b !== undefined && a !== b) decls[p] = b;
    }
    // back to rest, then a third read: what is still different was never the pointer's
    await page.mouse.move(1, 1).catch(() => {});
    await page.waitForTimeout(wait);
    const off = (await page.evaluate(HOVER_STYLE(c.i)).catch(() => null)) as typeof base;
    const reverted = off ? HOVER_PROPS.every((p) => off.own[p] === base.own[p]) : true;
    if (Object.keys(decls).length && reverted) {
      states.push({
        k: at.k,
        sel: `${c.tag}${c.why === 'pointer role' ? '' : ' (hover rule)'}`,
        decls,
        from: 'measured',
        at: c.at,
        via: at.via,
        transition: transitionMs(on.own.transition) > 0 ? on.own.transition.trim() : undefined,
        cursor: undefined,
        what: c.what || undefined,
      });
    } else if (Object.keys(decls).length && !reverted) {
      limits.push(`${c.what || c.tag} changed under the pointer and stayed changed after it left: an animation, not a hover, left out`);
    }
  }
  return { states, tried, measured: states.length, ms: Date.now() - t0, limits: limits.slice(0, 6) };
}

/** The measured states win over a declared one for the same element and property. */
export function mergeHover(declared: HoverState[] | undefined, measured: HoverState[] | undefined): HoverState[] {
  const out = [...(declared ?? [])];
  for (const m of measured ?? []) {
    const i = out.findIndex((s) => s.k === m.k && s.from === 'measured');
    if (i >= 0) {
      out[i] = {
        ...out[i],
        decls: { ...out[i].decls, ...m.decls },
        sel: m.sel,
        at: m.at,
        via: m.via,
        what: m.what ?? out[i].what,
        transition: m.transition ?? out[i].transition,
        cursor: m.cursor ?? out[i].cursor,
      };
    } else out.push(m);
  }
  return out;
}

/** A one-line summary of what was read, for the run log and the report. */
export function hoverSummary(hover: HoverState[] | undefined): string | null {
  if (!hover?.length) return null;
  const keys = new Set(hover.map((h) => h.k));
  const measuredKeys = new Set(hover.filter((h) => h.from === 'measured').map((h) => h.k));
  const props = new Set(hover.flatMap((h) => Object.keys(h.decls)));
  const named = hover.filter((h) => h.what).map((h) => h.what);
  return `${keys.size} element(s) answer the pointer (${measuredKeys.size} measured with a real pointer): ${[...props].slice(0, 8).join(', ')}${props.size > 8 ? ` +${props.size - 8}` : ''}${named.length ? ` · ${[...new Set(named)].slice(0, 6).join(' / ')}` : ''}`;
}
