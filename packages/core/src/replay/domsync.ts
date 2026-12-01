// DOM-to-WebGL sync (P1 of the Playback plan, chapter 11): which DOM element each recorded quad is placed from, and the
// live binding the kit runs instead of the static rectangle.
//
// The recorded render graph proves a quad is placed from a DOM rectangle (detectDomSync reads u_domXY / u_domWH in a
// program's GLSL), and the recording holds the rectangle's numbers. What it never held is *which element* those numbers came
// from, so a rebuilt page drew the quad where the element was at the recorded moment for ever: scroll the page and the WebGL
// twin stays behind. This module adds the missing half — the element, as a CSS selector — and the kit takes the rectangle
// from that element's own getBoundingClientRect() through the input bus, on scroll and on resize.
//
// Two halves:
//   DOM_BOX_MATCH   runs in the page at the recorded moment (found by IoU against the recorded rectangle) and returns the
//                   selector of the best element. It is a string so the recorder can carry it; it also takes a document, so a
//                   test can hand it a fake one.
//   matchDomBoxes   joins those matches to the recording's programs and materials, writes pipeline.json's `domBoxes`, and
//                   says what each match is worth (IoU, the element, whether it is unique on the page).

import type { PipelineDoc, RebuildMaterial } from './rebuild.ts';

/** A recorded quad's DOM rectangle: the uniforms that carry it, and the numbers. */
export interface DomRectQuad {
  program: number;
  /** the uniform that carries the element's left/top (a vec2), when the program names one */
  xy: string | null;
  /** the uniform that carries its width/height (a vec2) */
  wh: string | null;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What the page answered for one rectangle. */
export interface DomBoxMatch {
  program: number;
  xy: string | null;
  wh: string | null;
  /** the recorded rectangle: left, top, width, height (CSS px) */
  rect: [number, number, number, number];
  /** the element's own rectangle at the recorded moment */
  matched: [number, number, number, number];
  selector: string;
  /** the selector, then alternatives (a class-only form, a full nth-of-type path): the kit tries them in order */
  selectors: string[];
  tag: string;
  id: string | null;
  classes: string[];
  /** intersection over union of the recorded rectangle and the element's */
  iou: number;
}

/** the uniforms that carry a DOM rectangle, lower-cased (the GLSL name is matched case-insensitively) */
export const DOMP_XY = ['u_domxy', 'u_ufxxy', 'u_ufxrectxy', 'u_domrectxy'];
export const DOMP_WH = ['u_domwh', 'u_ufxwh', 'u_ufxrectwh', 'u_domrectwh'];
/** a single vec4 uniform carrying x, y, w, h (Lusion's u_ufxRect) */
export const DOMP_RECT4 = ['u_ufxrect', 'u_domrect', 'u_domxywh'];
const XY = DOMP_XY;
const WH = DOMP_WH;
const RECT4 = DOMP_RECT4;

const asNums = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number) : typeof v === 'number' ? [v] : []);

/**
 * The recorded DOM rectangles of a capture: every program that carries one, with the numbers it was placed from. A program
 * that names both a position and a size uniform, or one vec4 rectangle uniform, is a DOM quad; nothing else is read.
 */
export function domQuadsFromCapture(programs: Array<{ id: number; uniforms: Array<{ name: string; v: number | number[] }> }>): DomRectQuad[] {
  const out: DomRectQuad[] = [];
  for (const p of programs) {
    const byLower = new Map(p.uniforms.map((u) => [u.name.toLowerCase(), u]));
    const rect4 = RECT4.map((n) => byLower.get(n)).find((u) => u && asNums(u.v).length >= 4);
    if (rect4) {
      const v = asNums(rect4.v);
      const x = v[0] as number;
      const y = v[1] as number;
      const w = v[2] as number;
      const h = v[3] as number;
      if (w >= 2 && h >= 2) out.push({ program: p.id, xy: null, wh: null, x, y, w, h });
      continue;
    }
    const xy = XY.map((n) => byLower.get(n)).find((u) => u && asNums(u.v).length >= 2);
    const wh = WH.map((n) => byLower.get(n)).find((u) => u && asNums(u.v).length >= 2);
    if (!xy || !wh) continue;
    const a = asNums(xy.v);
    const b = asNums(wh.v);
    const w = b[0] as number;
    const h = b[1] as number;
    if (w >= 2 && h >= 2) out.push({ program: p.id, xy: xy.name, wh: wh.name, x: a[0] as number, y: a[1] as number, w, h });
  }
  return out;
}

/** the same, from the rebuild's materials (the kit's own view of the graph) */
export function domQuadsFromMaterials(materials: RebuildMaterial[]): DomRectQuad[] {
  return domQuadsFromCapture(materials.map((m) => ({ id: m.program, uniforms: Object.entries(m.uniforms).map(([name, v]) => ({ name, v: asNums(v) })) })));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * In-page: for each recorded rectangle, the element it was placed from. Runs at the recorded moment, before the page is
 * scrolled on, and scores every visible element by intersection over union with the recorded rectangle — the one measure
 * that needs no knowledge of the site's markup. A rectangle no element fills is returned with iou 0 and no selector, never
 * with a guess.
 *
 * Kept as source text so the recorder script can carry it, and written as a function of (rects, page document) so a test can
 * hand it a fake page instead of a browser.
 */
export const DOM_BOX_MATCH = String.raw`function deaDomMatch(rects, doc) {
  doc = doc || (typeof document === 'undefined' ? null : document);
  var win = doc && doc.defaultView ? doc.defaultView : typeof window === 'undefined' ? null : window;
  if (!doc || !win || !rects || !rects.length) return [];
  var esc = function (s) { return win.CSS && win.CSS.escape ? win.CSS.escape(s) : String(s).replace(/[^\w-]/g, '-'); };
  var selOf = function (el) {
    var out = [];
    var tag = function (n) { return String(n.tagName || '').toLowerCase(); };
    var cls = function (n) { return Array.prototype.slice.call(n.classList || []).filter(function (c) { return /^[A-Za-z_][\w-]*$/.test(c); }); };
    var uniq = function (s) { try { return doc.querySelectorAll(s).length === 1; } catch (e) { return false; } };
    if (el.id) { var s = '#' + esc(el.id); if (uniq(s)) return [s]; out.push(s); }
    var cs = cls(el).slice(0, 3);
    for (var i = 0; i < cs.length; i++) {
      // a class of its own first (short, and what a rebuilt page is most likely to share), then tag.class
      var sc = '.' + cs[i];
      if (uniq(sc)) return [sc].concat(out);
      var s2 = tag(el) + '.' + cs[i];
      if (uniq(s2)) return [s2].concat(out);
      out.push(s2);
    }
    var path = [];
    var n = el;
    for (var d = 0; n && n.nodeType === 1 && d < 8; d++) {
      var p = tag(n);
      if (n.id) { path.unshift('#' + esc(n.id)); break; }
      var c0 = cls(n)[0];
      if (c0) p += '.' + c0;
      var par = n.parentElement;
      if (par) {
        var same = Array.prototype.filter.call(par.children, function (x) { return x.tagName === n.tagName; });
        if (same.length > 1) p += ':nth-of-type(' + (same.indexOf(n) + 1) + ')';
      }
      path.unshift(p);
      var joined = path.join(' > ');
      if (uniq(joined)) return [joined].concat(out);
      n = par;
    }
    return (path.length ? [path.join(' > ')] : []).concat(out);
  };
  var els = [];
  var root = doc.body || doc.documentElement;
  if (!root || !root.querySelectorAll) return [];
  var all = root.querySelectorAll('*');
  var SKIP = { script: 1, style: 1, noscript: 1, link: 1, meta: 1, head: 1, br: 1, canvas: 1, svg: 0 };
  for (var i = 0; i < all.length && i < 6000; i++) {
    var el = all[i];
    var t = String(el.tagName || '').toLowerCase();
    if (!t || SKIP[t]) continue;
    var r = el.getBoundingClientRect();
    if (!(r.width >= 8 && r.height >= 8)) continue;
    var st = win.getComputedStyle ? win.getComputedStyle(el) : null;
    if (st && (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0)) continue;
    els.push({ el: el, r: r, area: r.width * r.height });
  }
  var vw = win.innerWidth || 0;
  var vh = win.innerHeight || 0;
  var res = [];
  for (var q = 0; q < rects.length; q++) {
    var Q = rects[q];
    var qx = Q.x, qy = Q.y, qw = Q.w, qh = Q.h;
    var best = null, bestIou = 0;
    for (var j = 0; j < els.length; j++) {
      var E = els[j].r;
      var ix = Math.min(qx + qw, E.left + E.width) - Math.max(qx, E.left);
      var iy = Math.min(qy + qh, E.top + E.height) - Math.max(qy, E.top);
      if (ix <= 0 || iy <= 0) continue;
      var inter = ix * iy;
      var uni = qw * qh + E.width * E.height - inter;
      var iou = uni > 0 ? inter / uni : 0;
      // a tie goes to the element closer in size: a giant wrapper that contains the quad and a tiny one inside it both have
      // a low IoU, but only one was the quad's own box
      if (iou > bestIou + 0.0005) { bestIou = iou; best = els[j]; }
    }
    var sels = best && bestIou >= 0.35 ? selOf(best.el) : [];
    res.push({
      program: Q.program,
      xy: Q.xy || null,
      wh: Q.wh || null,
      rect: [qx, qy, qw, qh],
      matched: best ? [best.r.left, best.r.top, best.r.width, best.r.height] : null,
      selector: sels[0] || null,
      selectors: sels,
      tag: best ? String(best.el.tagName || '').toLowerCase() : null,
      id: best && best.el.id ? String(best.el.id) : null,
      classes: best ? Array.prototype.slice.call(best.el.classList || []).slice(0, 4).map(String) : [],
      iou: Math.round(bestIou * 1000) / 1000,
      viewport: [vw, vh],
    });
  }
  return res;
}`;

/** what the page answers (the parts of DOM_BOX_MATCH's rows this side keeps) */
export interface RawDomMatch {
  program: number;
  xy: string | null;
  wh: string | null;
  rect: [number, number, number, number];
  matched: [number, number, number, number] | null;
  selector: string | null;
  selectors: string[];
  tag: string | null;
  id: string | null;
  classes: string[];
  iou: number;
}

/** the fewest IoU a match needs to be kept: below this the rectangle is not that element's box */
export const MIN_MATCH_IOU = 0.6;

/**
 * Keep the matches worth keeping: an element that fills the recorded rectangle (IoU ≥ MIN_MATCH_IOU, or a perfect size
 * match with the same top-left, which a rounding difference can push just under). Everything else is returned apart, so the
 * report can say how many quads have no element.
 */
export function keepDomMatches(raw: RawDomMatch[]): { kept: DomBoxMatch[]; missed: RawDomMatch[] } {
  const kept: DomBoxMatch[] = [];
  const missed: RawDomMatch[] = [];
  for (const m of raw) {
    const [x, y, w, h] = m.rect;
    const near = m.matched != null && Math.abs(m.matched[2] - w) <= Math.max(2, w * 0.02) && Math.abs(m.matched[3] - h) <= Math.max(2, h * 0.02);
    if (m.selector && (m.iou >= MIN_MATCH_IOU || near)) {
      kept.push({
        program: m.program,
        xy: m.xy,
        wh: m.wh,
        rect: [round2(x), round2(y), round2(w), round2(h)],
        matched: (m.matched ?? [x, y, w, h]).map(round2) as [number, number, number, number],
        selector: m.selector,
        selectors: (m.selectors.length ? m.selectors : [m.selector]).slice(0, 4),
        tag: m.tag ?? '',
        id: m.id,
        classes: m.classes,
        iou: m.iou,
      });
    } else missed.push(m);
  }
  return { kept, missed };
}

/**
 * Write the live boxes into pipeline.json: one entry per matched material, carrying the selector the kit resolves at runtime
 * and the recorded rectangle as the fallback. A program that drew the same rectangle twice (two passes over one element)
 * yields two entries with their own material ids and the same selector.
 */
export function attachDomBoxes(pipeline: PipelineDoc & { domBoxes?: unknown }, matches: DomBoxMatch[]): number {
  if (!matches.length) return 0;
  const boxes: Array<{
    key: string;
    material: number;
    program: number;
    xy: string | null;
    wh: string | null;
    selector: string;
    selectors: string[];
    rect: [number, number, number, number];
    iou: number;
  }> = [];
  const seen = new Set<number>();
  for (const [i, mat] of pipeline.materials.entries()) {
    if (seen.has(i)) continue;
    const rects = domQuadsFromMaterials([mat]);
    if (!rects.length) continue;
    const q = rects[0] as DomRectQuad;
    // the match with the same program and the same rectangle (within a hundredth of a px): the numbers came from one uniform
    const hit = matches.find(
      (m) =>
        m.program === q.program &&
        Math.abs(m.rect[0] - q.x) < 0.02 &&
        Math.abs(m.rect[1] - q.y) < 0.02 &&
        Math.abs(m.rect[2] - q.w) < 0.02 &&
        Math.abs(m.rect[3] - q.h) < 0.02,
    );
    if (!hit) continue;
    seen.add(i);
    boxes.push({
      key: `dom-${mat.id}`,
      material: i,
      program: q.program,
      xy: q.xy,
      wh: q.wh,
      selector: hit.selector,
      selectors: hit.selectors,
      rect: [round2(q.x), round2(q.y), round2(q.w), round2(q.h)],
      iou: hit.iou,
    });
  }
  if (boxes.length) (pipeline as { domBoxes?: typeof boxes }).domBoxes = boxes;
  return boxes.length;
}

/** One line for the run and the reports: what the DOM sync matched, and what it could not. */
export function domSyncLine(matches: DomBoxMatch[], missed: number, quads: number): string {
  if (!quads) return 'DOM boxes: no quad is placed from a DOM rectangle in this recording';
  if (!matches.length) return `DOM boxes: ${quads} rectangle(s) recorded, none matched an element on the page (the kit keeps the recorded rectangles)`;
  const best = matches.map((m) => m.iou).sort((a, b) => b - a);
  return `DOM boxes: ${matches.length} of ${quads} rectangle(s) matched a live element (IoU ${best[0]?.toFixed(2)}${
    matches.length > 1 ? `–${best[best.length - 1]?.toFixed(2)}` : ''
  })${missed ? `, ${missed} with no element` : ''}: ${matches
    .slice(0, 3)
    .map((m) => `${m.selector} (${Math.round(m.rect[2])}×${Math.round(m.rect[3])})`)
    .join(', ')}${matches.length > 3 ? ` +${matches.length - 3}` : ''}`;
}
