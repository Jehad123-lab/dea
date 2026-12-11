// The scroll probe: one wheel step, read. A --quick run does not read the whole page at every stop, so the page layer was
// absent and the architecture said `Scroll: unknown` about a site whose every section is moved by a virtual scroll. This
// asks the page the one question that decides it: does the window move, or does an element move instead? Pure function in,
// verdict out, so the rule is tested without a browser; one page load reads the numbers in a quick run.

import type { Page } from 'playwright';
import type { ScrollArchitecture } from './architecture.ts';

/** What one probe read: a screen of scrolling, then a wheel step, and what moved. */
export interface RawScrollProbe {
  viewport: { width: number; height: number };
  /** window.scrollY right after scrolling a screen down (native scroll answers; a virtual one stays at 0) */
  scrolledTo: number;
  /** the document's height */
  docHeight: number;
  /** wheel pixels sent in one step */
  wheel: number;
  /** window.scrollY after the wheel */
  afterWheel: number;
  /** the element that moved the most while the wheel ran, and by how much */
  moved: { what: string; dy: number; kind: 'transform' | 'layout' } | null;
  /** how many elements moved while the wheel ran (their window box or their transform changed) */
  movedCount: number;
  /** elements positioned `fixed` (a header pinned to the window) */
  fixedCount: number;
  /** elements the page holds */
  elements: number;
}

export interface ScrollProbe extends ScrollArchitecture {
  /** the facts the verdict used, in words a reader can check */
  evidence: string[];
  /** a wheel step of this many px moved the page by this many px (null when nothing moved) */
  wheelRatio: number | null;
  /** 'unknown' only when neither the window nor any element answered the wheel */
  mechanism: 'native' | 'wheel' | 'unknown';
}

const round = (x: number, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
/** a ratio under this is a read that stopped before a damped scroll arrived, not a ratio (`0.04 px of page per px` is no answer) */
const MIN_RATIO = 0.15;

/**
 * The verdict from one probe. Native when scrolling a screen moved the window; virtual (a wheel scroll that moves an
 * element instead) when it did not but an element's box or transform did; unknown when nothing answered at all, which is
 * said as unknown rather than guessed. The ratio is page pixels per wheel pixel, measured, so a damped scroll (ratio
 * about 1, the wheel distance) is told apart from a scaled one.
 */
export function summarizeScrollProbe(raw: RawScrollProbe, opts: { ratioTolerance?: number } = {}): ScrollProbe {
  const evidence: string[] = [];
  const tolerance = opts.ratioTolerance ?? 0.12;
  const native = raw.scrolledTo > Math.min(200, raw.viewport.height * 0.3);
  const docHeight = Math.round(raw.docHeight);
  if (native) {
    evidence.push(`scrolling a screen moved the window to ${Math.round(raw.scrolledTo)} px: the page scrolls natively`);
    let wheelRatio: number | null = null;
    if (raw.afterWheel > 20) {
      const r = raw.afterWheel / raw.wheel;
      if (r >= MIN_RATIO) {
        wheelRatio = round(r);
        evidence.push(
          `a ${raw.wheel} px wheel moved the window ${Math.round(raw.afterWheel)} px (${wheelRatio} px per px${Math.abs(wheelRatio - 1) > tolerance ? ', a damped or scaled scroll' : ''})`,
        );
      } else evidence.push(`a ${raw.wheel} px wheel moved the window ${Math.round(raw.afterWheel)} px: too little to read a ratio from`);
    }
    if (raw.movedCount > 0 && raw.moved) evidence.push(`${raw.movedCount} element(s) also moved with it (${raw.moved.what})`);
    return {
      mechanism: 'native',
      wheelRatio,
      documentHeight: docHeight,
      fixedCount: raw.fixedCount,
      movingCount: raw.movedCount,
      staticCount: Math.max(0, raw.elements - raw.fixedCount - raw.movedCount),
      hasBackgroundTransitions: false,
      evidence,
    };
  }
  evidence.push(`the window stayed at ${Math.round(raw.scrolledTo)} px after scrolling a screen: the page does not scroll natively`);
  const dy = Math.abs(raw.moved?.dy ?? 0);
  const virtual = Boolean(raw.moved && dy > 1) || raw.movedCount > 0;
  if (virtual) {
    const r = dy > 1 ? dy / raw.wheel : null;
    const wheelRatio = r != null && r >= MIN_RATIO ? round(r) : null;
    evidence.push(
      `a ${raw.wheel} px wheel moved ${raw.moved?.what ?? `${raw.movedCount} element(s)`} by ${Math.round(raw.moved?.dy ?? 0)} px${raw.moved ? ` (its ${raw.moved.kind} changed)` : ''}: a virtual scroll moves the content, not the window`,
    );
    if (wheelRatio != null) evidence.push(`${wheelRatio} px of page per px of wheel`);
    else if (r != null)
      evidence.push(
        `${Math.round(dy)} px of movement is too little to read a ratio from: the scroll eases in, and the read stopped while it was still starting`,
      );
    return {
      mechanism: 'wheel',
      wheelRatio,
      documentHeight: docHeight,
      fixedCount: raw.fixedCount,
      movingCount: raw.movedCount,
      staticCount: Math.max(0, raw.elements - raw.fixedCount - raw.movedCount),
      hasBackgroundTransitions: false,
      evidence,
    };
  }
  evidence.push(`no element moved while the wheel ran (${raw.elements} element(s) read, ${raw.fixedCount} fixed): the scroll could not be read here`);
  return {
    mechanism: 'unknown',
    wheelRatio: null,
    documentHeight: docHeight,
    fixedCount: raw.fixedCount,
    movingCount: 0,
    staticCount: Math.max(0, raw.elements - raw.fixedCount),
    hasBackgroundTransitions: false,
    evidence,
  };
}

/**
 * Round 88 (Phase B of the v5 handover): a site's own scroll mechanism as measured, for the mode comparison's verdict. The
 * scroll probe's verdict when it ran (a --quick run, or a run with no page layer); otherwise the whole-page read's own wheel
 * test (a full run reads every stop and says which one answered). Neither is a guess: with neither, the mechanism is null and
 * the verdict falls back to what the mode itself measured.
 */
export function siteScrollMechanism(
  probe: ScrollProbe | null | undefined,
  page?: { mechanism: 'native' | 'wheel'; wheelRatio: number | null } | null,
): { mechanism: 'native' | 'wheel' | 'unknown' | null; wheelRatio: number | null } {
  if (probe) return { mechanism: probe.mechanism, wheelRatio: probe.wheelRatio };
  if (page) return { mechanism: page.mechanism, wheelRatio: page.wheelRatio };
  return { mechanism: null, wheelRatio: null };
}

/** the elements the probe watches: every element with a transform or a fixed position, plus the page's own containers */
const SNAP = `(() => {
  const all = [...document.querySelectorAll('body *')].slice(0, 5000);
  const snap = all.map((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { t: cs.transform, top: Math.round(r.top), pos: cs.position };
  });
  window.__deaScrollSnap = snap;
  return { elements: all.length, fixed: snap.filter((s) => s.pos === 'fixed').length };
})()`;

const AFTER_WHEEL = `(() => {
  const el = [...document.querySelectorAll('body *')].slice(0, 5000);
  const before = window.__deaScrollSnap || [];
  let best = null;
  let moved = 0;
  el.forEach((e, i) => {
    const b = before[i];
    if (!b) return;
    const cs = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    const dtop = Math.round(r.top) - b.top;
    const dt = cs.transform !== b.t;
    if (!dt && Math.abs(dtop) < 2) return;
    moved++;
    if (!best || Math.abs(dtop) > Math.abs(best.dy)) {
      const name = e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
      best = { what: name.slice(0, 60), dy: dtop, kind: dt ? 'transform' : 'layout' };
    }
  });
  return { moved, best, scrollY: Math.round(window.scrollY), docHeight: Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0) };
})()`;

/**
 * Probe a site's scroll in a fresh page: does the window scroll, does the page's own code move an element instead, and
 * how far one wheel step takes it. Bounded by `settleMs` so a slow loader cannot hold a quick run. The movement is read
 * until it stops growing rather than once after a fixed wait: a damped scroll keeps moving for a second or more, and reading
 * it once froze a slow start (lusion.co reported 0.038 px of page per px of wheel from a preloader digit that had moved 15 px).
 */
export async function probeScroll(
  page: Page,
  viewport: { width: number; height: number },
  opts: { settleMs?: number; wheelPx?: number } = {},
): Promise<RawScrollProbe> {
  const H = viewport.height;
  // a canvas site may still be loading: a short settle, then the probe (the scroll mechanism is in place before the artwork)
  await page.waitForTimeout(opts.settleMs ?? 1500);
  const start = (await page
    .evaluate(
      `(() => {
        const snap = ${SNAP};
        window.scrollTo(0, ${Math.round(H)});
        return snap;
      })()`,
    )
    .catch(() => null)) as { elements: number; fixed: number } | null;
  await page.waitForTimeout(400);
  const scrolledTo = (await page.evaluate('Math.round(window.scrollY)').catch(() => 0)) as number;
  const docHeight = (await page
    .evaluate('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)')
    .catch(() => 0)) as number;
  // back to the top, and take the snapshot the wheel step is compared against
  await page.evaluate('window.scrollTo(0, 0)').catch(() => {});
  await page.waitForTimeout(300);
  await page.evaluate(SNAP).catch(() => {});
  const wheelPx = opts.wheelPx ?? 400;
  await page.mouse.move(viewport.width / 2, H / 2).catch(() => {});
  await page.mouse.wheel(0, wheelPx).catch(() => {});
  // a damped or eased scroll keeps moving: read it until the displacement stops growing, then take the whole of it
  let best: { what: string; dy: number; kind: 'transform' | 'layout' } | null = null;
  let movedCount = 0;
  let scrollY = 0;
  let still = 0;
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(200);
    const r = (await page.evaluate(AFTER_WHEEL).catch(() => null)) as {
      moved: number;
      best: { what: string; dy: number; kind: 'transform' | 'layout' } | null;
      scrollY: number;
    } | null;
    if (!r) break;
    scrollY = r.scrollY;
    const grew = Boolean(r.best && Math.abs(r.best.dy) > Math.abs(best?.dy ?? 0));
    if (r.moved > 0) movedCount = Math.max(movedCount, r.moved);
    if (grew && r.best) best = r.best;
    // two reads in a row with nothing new is a settled scroll (or one that never started)
    still = grew || r.moved > 0 ? 0 : still + 1;
    if (still >= 2) break;
  }
  return {
    viewport,
    scrolledTo,
    docHeight,
    wheel: wheelPx,
    afterWheel: scrolledTo > 5 ? scrollY : 0,
    moved: best,
    movedCount,
    fixedCount: start?.fixed ?? 0,
    elements: start?.elements ?? 0,
  };
}
