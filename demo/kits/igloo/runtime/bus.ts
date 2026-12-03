// DEA's input bus — glue, written by DEA, not the site's code (P1 of the Playback plan).
//
// One source of truth for the five live inputs a rebuilt page runs on: time, the pointer, the scroll, the viewport size, and
// the live rectangle of every DOM element a WebGL quad is placed from (u_domXY / u_domWH). Before this file the kit had
// each of them wired in a different place — the runner listened for `wheel` and `scroll` itself, motion/react read
// `window.scrollY` through its own listener, the Ufx layer called getBoundingClientRect every frame, and the clock was
// `performance.now()` at four call sites — so a page could scroll in one place and be drawn from another.
//
// How it is used (every kit ships this same file, byte for byte):
//   import { createBus } from '../runtime/bus';
//   const bus = createBus(window);
//   bus.subscribe((s) => draw(s.ms, s.pointer, s.scroll, s.viewport, s.dom));
//   bus.box('hero', '.hero');                 // a live DOM rectangle: measured on scroll and on resize
//   bus.setScroll(px, max);                   // a virtual page tells the bus where it is; a native page needs nothing
//
// What is measured and what is DEA's: the numbers are the page's own (scrollY, innerWidth, getBoundingClientRect), read by
// the browser. The scheduling and the shapes below are DEA's. Nothing here is guessed from a recording.

export type DomBox = {
  /** the element's left and top on screen, in CSS px */
  x: number;
  y: number;
  w: number;
  h: number;
  /** true when a live element was found and measured; false when the recorded rectangle is all there is */
  live: boolean;
};

export type PointerState = {
  /** the pointer's position across the viewport, 0..1 from the left and from the top */
  x: number;
  y: number;
  /** the same position one frame ago */
  px: number;
  py: number;
  /** change of x and y since the frame before, in 0..1 of the viewport */
  vx: number;
  vy: number;
  /** true while the pointer is over the page */
  inside: boolean;
};

export type ScrollState = {
  /** how far the page is scrolled, in px */
  y: number;
  /** the furthest it can scroll, in px */
  max: number;
  /** y / max, 0..1 */
  progress: number;
  /**
   * the same scroll in the wheel px a recorded scroll tape is keyed by: y x ratio. ratio is wheel px per px of the page's
   * own scroll, measured on the site (1 when nothing was measured). A page scrolling natively is converted with it.
   */
  wheel: number;
  /** native: window.scrollY; virtual: set by the scroll pane (a site that moves its content instead of the window) */
  source: 'native' | 'virtual';
  /** wheel px per px of scroll */
  ratio: number;
};

export type ViewportState = { w: number; h: number; dpr: number };

export type BusRead = {
  /** ms since the bus attached: the one clock every input and the render loop read */
  ms: number;
  /** the same in seconds */
  time: number;
  /** seconds since the previous frame */
  dt: number;
  /** frames since the bus attached */
  frame: number;
  pointer: PointerState;
  scroll: ScrollState;
  viewport: ViewportState;
  /** the live rectangle of every registered DOM box, by the key it was registered with */
  dom: Record<string, DomBox>;
};

export type BusListener = (bus: BusRead) => void;

/** what a box can be registered with: a CSS selector, an element, or a function that returns one (a React ref) */
export type BusTarget = string | Element | (() => Element | null) | null | undefined;

type WinLike = {
  addEventListener(type: string, fn: (e: unknown) => void, opts?: unknown): void;
  removeEventListener(type: string, fn: (e: unknown) => void, opts?: unknown): void;
  scrollY?: number;
  scrollX?: number;
  innerWidth?: number;
  innerHeight?: number;
  devicePixelRatio?: number;
  requestAnimationFrame?: (cb: (t: number) => void) => number;
  cancelAnimationFrame?: (id: number) => void;
  performance?: { now(): number };
};

type DocLike = {
  documentElement?: { scrollHeight?: number; clientHeight?: number } | null;
  body?: { scrollHeight?: number } | null;
  querySelector?: (s: string) => Element | null;
};

const rectOf = (el: Element): DomBox => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height, live: true };
};

/**
 * The page's inputs. Create one per page; `createBus(window)` in a browser, and the kit's own components share it through
 * `getBus()` (or `window.__deaBus`, for code that is not a module, such as the editable runner).
 */
export class InputBus {
  private win: WinLike | null;
  private doc: DocLike | null;
  /** ms of the bus's own clock: performance.now() at attach, subtracted on every read */
  private ms0: number;
  private now: () => number;
  private started = false;
  private raf = 0;
  private frameNo = 0;
  private lastMs = 0;
  private listeners = new Set<BusListener>();
  private boxes = new Map<string, { target: BusTarget; box: DomBox | null }>();
  private dirty = true;
  private vp: ViewportState = { w: 0, h: 0, dpr: 1 };
  private pointer: PointerState = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0, vy: 0, inside: false };
  private scrollY = 0;
  private scrollMax = 0;
  private scrollSource: 'native' | 'virtual' = 'native';
  private ratio = 1;
  private state: BusRead;

  constructor(win: WinLike | null, doc: DocLike | null = null, opts: { ratio?: number } = {}) {
    this.win = win && typeof win.addEventListener === 'function' ? win : null;
    this.doc = doc;
    // the page's one clock, in order: the shared clock a verification harness installed (P3: window.__deaClock, stepped by
    // fixed time steps), then performance.now, then Date.now. Read on every frame, so a clock installed after this bus
    // still owns the time.
    this.now = () => {
      const c = (win as unknown as { __deaClock?: { now?: () => number } } | null)?.__deaClock;
      if (c && typeof c.now === 'function') {
        try {
          const v = c.now();
          if (Number.isFinite(v)) return v;
        } catch {
          /* a broken clock never breaks the page: fall through to the browser's own */
        }
      }
      return win?.performance?.now ? (win.performance as { now(): number }).now() : Date.now();
    };
    this.ms0 = this.now();
    this.ratio = opts.ratio && Number.isFinite(opts.ratio) && opts.ratio > 0 ? opts.ratio : 1;
    this.state = {
      ms: 0,
      time: 0,
      dt: 0,
      frame: 0,
      pointer: this.pointer,
      scroll: { y: 0, max: 0, progress: 0, wheel: 0, source: 'native', ratio: this.ratio },
      viewport: this.vp,
      dom: {},
    };
    this.attach();
  }

  /** wire the page's events. Idempotent; a bus with no window (server render) attaches nothing. */
  attach(): this {
    if (this.started || !this.win) return this;
    this.started = true;
    const w = this.win;
    const onPointer = (e: unknown) => {
      const ev = e as { clientX?: number; clientY?: number; pointerType?: string };
      const vw = this.vp.w || w.innerWidth || 1;
      const vh = this.vp.h || w.innerHeight || 1;
      const x = (ev.clientX ?? 0) / vw;
      const y = (ev.clientY ?? 0) / vh;
      this.pointer.vx = x - this.pointer.x;
      this.pointer.vy = y - this.pointer.y;
      this.pointer.px = this.pointer.x;
      this.pointer.py = this.pointer.y;
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.inside = true;
    };
    const onLeave = () => {
      this.pointer.inside = false;
    };
    // a scroll or a resize moves elements on screen: the boxes are measured again on the next read, never per frame for no
    // reason (a page that does not scroll does not pay for one)
    const onMove = () => {
      this.dirty = true;
    };
    w.addEventListener('pointermove', onPointer, { passive: true });
    w.addEventListener('pointerdown', onPointer, { passive: true });
    w.addEventListener('touchmove', onPointer, { passive: true });
    w.addEventListener('pointerleave', onLeave);
    w.addEventListener('scroll', onMove, { passive: true });
    w.addEventListener('resize', onMove);
    return this;
  }

  /** the drawing buffer's device pixel ratio is the page's; kept apart so a test can set it */
  get size(): ViewportState {
    return this.refresh().viewport;
  }

  /**
   * Register a live DOM rectangle under `key`. The box is measured when the bus reads, after a scroll or a resize, and
   * whenever the page says something moved (a virtual pane calls refresh()); an element that is not on the page keeps the
   * rectangle recorded when the box was registered, with live: false.
   */
  box(key: string, target: BusTarget): () => void {
    this.boxes.set(key, { target, box: null });
    this.dirty = true;
    return () => {
      this.boxes.delete(key);
      delete this.state.dom[key];
    };
  }

  /** measure every box now (a pane that moves its content calls this as it moves) */
  refresh(): BusRead {
    this.dirty = true;
    return this.read();
  }

  /** a virtual page: where its content is, and how far it can go. A native page never calls this. */
  setScroll(y: number, max?: number): this {
    this.scrollSource = 'virtual';
    this.scrollY = Math.max(0, y || 0);
    if (max != null && Number.isFinite(max)) this.scrollMax = Math.max(0, max);
    this.dirty = true;
    return this;
  }

  /** wheel px per px of scroll, as measured on the site (see ScrollState.wheel) */
  setRatio(ratio: number): this {
    if (Number.isFinite(ratio) && ratio > 0) this.ratio = ratio;
    this.dirty = true;
    return this;
  }

  /** the element sitting on a recorded rectangle, for a kit page that does not carry the site's selector (see elementForRect) */
  elementForRect(rect: number[] | null | undefined): Element | null {
    return elementForRect(rect, this.doc);
  }

  /** read the page. The same object is returned every time (no allocation per frame); copy what has to outlive the frame. */
  read(): BusRead {
    const ms = Math.max(0, this.now() - this.ms0);
    const dt = this.lastMs ? Math.max(0, (ms - this.lastMs) / 1000) : 0;
    this.state.dt = dt;
    this.state.ms = ms;
    this.state.time = ms / 1000;
    this.state.frame = this.frameNo;
    if (this.dirty || !this.vp.w) this.measure();
    const s = this.state.scroll;
    s.y = this.scrollY;
    s.max = this.scrollMax;
    s.progress = this.scrollMax > 0 ? Math.min(1, this.scrollY / this.scrollMax) : 0;
    s.wheel = this.scrollY * this.ratio;
    s.source = this.scrollSource;
    s.ratio = this.ratio;
    this.state.viewport = this.vp;
    this.state.pointer = this.pointer;
    this.state.dom = this.domNow();
    return this.state;
  }

  /** called once per animation frame while anything listens: the clock, the pointer's speed and the boxes */
  private loop = () => {
    if (!this.listeners.size) {
      this.raf = 0;
      return;
    }
    this.frameNo++;
    const s = this.read();
    this.lastMs = s.ms;
    for (const l of this.listeners) {
      try {
        l(s);
      } catch (e) {
        // one listener's error never stops the frame or the others (the kit's own rule: never break the page)
        if (typeof console !== 'undefined') console.warn(`[dea bus] listener failed: ${(e as Error)?.message ?? String(e)}`);
      }
    }
    this.raf = this.win?.requestAnimationFrame ? (this.win.requestAnimationFrame(this.loop) as number) : 0;
  };

  /** run `fn` once per frame with the page's inputs. Returns the unsubscribe. */
  subscribe(fn: BusListener): () => void {
    this.listeners.add(fn);
    if (!this.raf && this.win?.requestAnimationFrame) this.raf = this.win.requestAnimationFrame(this.loop) as number;
    return () => {
      this.listeners.delete(fn);
      if (!this.listeners.size && this.raf && this.win?.cancelAnimationFrame) {
        this.win.cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
    };
  }

  /** how many listeners the bus has (a page that unmounted everything holds no frame loop) */
  get listening(): number {
    return this.listeners.size;
  }

  dispose(): void {
    this.listeners.clear();
    this.boxes.clear();
    this.state.dom = {};
    if (this.raf && this.win?.cancelAnimationFrame) this.win.cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (!this.win || !this.started) return;
    this.started = false;
  }

  private measure(): void {
    const w = this.win;
    if (!w) return;
    this.vp = { w: w.innerWidth ?? this.vp.w, h: w.innerHeight ?? this.vp.h, dpr: w.devicePixelRatio ?? 1 };
    if (this.scrollSource === 'native') {
      this.scrollY = Math.max(0, w.scrollY ?? 0);
      const de = this.doc?.documentElement ?? null;
      const docH = Math.max(de?.scrollHeight ?? 0, this.doc?.body?.scrollHeight ?? 0, this.vp.h);
      this.scrollMax = Math.max(0, docH - this.vp.h);
    }
    this.dirty = false;
  }

  /** resolve each registered box once per read; an element that is gone keeps the rectangle it last had */
  private domNow(): Record<string, DomBox> {
    const out: Record<string, DomBox> = this.state.dom;
    for (const [key, entry] of this.boxes) {
      const el = this.resolve(entry.target);
      if (el) {
        entry.box = rectOf(el);
      } else if (!entry.box && entry.target && typeof entry.target !== 'string') {
        // never measured and nothing to measure: a zero box, said as not live, rather than a made-up rectangle
        entry.box = { x: 0, y: 0, w: 0, h: 0, live: false };
      }
      const b = entry.box;
      out[key] = b ? { x: b.x, y: b.y, w: b.w, h: b.h, live: b.live } : { x: 0, y: 0, w: 0, h: 0, live: false };
    }
    return out;
  }

  private resolve(target: BusTarget): Element | null {
    if (!target) return null;
    if (typeof target === 'function') {
      try {
        return target();
      } catch {
        return null;
      }
    }
    if (typeof target === 'string') return this.doc?.querySelector ? this.doc.querySelector(target) : null;
    return target;
  }
}

/**
 * The element that sits on a recorded rectangle — the same measure the recorder used to match a quad to an element on the site,
 * with a strict bar: at least 0.8 of the union, and a width and height within a tenth of the recorded ones. A kit's page is
 * DEA's own markup, so the site's selector often matches nothing there; an element that fills the recorded box is the one the
 * quad belongs to, while a full-screen wrapper that merely contains it is not (it would stretch the quad over the page).
 *
 * Called only when a selector fails (and again only if that element leaves the page), never per frame: the scan is the most
 * expensive thing in this file.
 */
export function elementForRect(rect: number[] | null | undefined, doc?: DocLike | null): Element | null {
  const d = doc ?? (typeof document === 'undefined' ? null : (document as unknown as DocLike));
  const body = (d as unknown as { body?: Element | null } | null)?.body;
  if (!body || !rect || rect.length < 4) return null;
  const [x, y, w, h] = rect as [number, number, number, number];
  if (!(w >= 2 && h >= 2)) return null;
  let best: Element | null = null;
  let bestIou = 0;
  let sizeOff = 1;
  let all: Element[];
  try {
    all = Array.prototype.slice.call(body.querySelectorAll('*')) as Element[];
  } catch {
    return null;
  }
  for (const el of all) {
    const tag = el.tagName ? el.tagName.toLowerCase() : '';
    if (tag === 'canvas' || tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'br') continue;
    const r = el.getBoundingClientRect();
    if (!(r.width >= 8 && r.height >= 8)) continue;
    const ix = Math.min(x + w, r.left + r.width) - Math.max(x, r.left);
    const iy = Math.min(y + h, r.top + r.height) - Math.max(y, r.top);
    if (ix <= 0 || iy <= 0) continue;
    const inter = ix * iy;
    const iou = inter / (w * h + r.width * r.height - inter);
    if (iou > bestIou + 0.0005) {
      bestIou = iou;
      best = el;
      sizeOff = Math.max(Math.abs(r.width - w) / w, Math.abs(r.height - h) / h);
    }
  }
  return best && bestIou >= 0.8 && sizeOff <= 0.1 ? best : null;
}

/**
 * A bus bound to the page. `ratio` is wheel px per px of the page's own scroll, when the run measured one; without it the
 * scroll is taken as it is.
 */
export function createBus(win: WinLike | null, doc: DocLike | null = null, opts: { ratio?: number } = {}): InputBus {
  const page = win ?? (typeof window === 'undefined' ? null : (window as unknown as WinLike));
  const dom = doc ?? (typeof document === 'undefined' ? null : (document as unknown as DocLike));
  return new InputBus(page, dom, opts);
}

let shared: InputBus | null = null;

/**
 * The page's one bus. Every DEA kit component asks for this instead of creating its own, and the bus puts itself on
 * `window.__deaBus` so code that is not a module (the editable runner, `rebuild/rebuild.js`) can read the same inputs.
 */
export function getBus(): InputBus {
  if (!shared) {
    shared = createBus(
      typeof window === 'undefined' ? null : (window as unknown as WinLike),
      typeof document === 'undefined' ? null : (document as unknown as DocLike),
    );
    if (typeof window !== 'undefined') (window as unknown as { __deaBus?: InputBus }).__deaBus = shared;
  }
  return shared;
}

/** what a scroll pane or a test hands the page's bus when it knows the page's own scroll ratio */
export function busRatio(ratio: number | null | undefined): number {
  return ratio != null && Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
}
