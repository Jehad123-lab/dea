// The shared clock (P3 of the Playback plan): one fixed time step, taken by both pages.
//
// A motion comparison is only as honest as its two timelines. Until now the live site ran on the browser's own clock
// (performance.now, requestAnimationFrame, setTimeout) while the kit ran on its bus, and two screenshots taken a few
// hundred ms apart on a software renderer compared two different moments of two different clocks — so a difference in
// timing read as a difference in motion. This module installs the same clock in both pages, before their own scripts
// run:
//
//   * it starts live, so the page loads, its loaders finish and its intro plays exactly as it would;
//   * `pause()` freezes time, and `step(n)` advances it by exactly n fixed steps, running one animation frame and the
//     timers that fall due at each step. A screenshot taken after each step is the page at a known, identical time.
//
// What it patches: requestAnimationFrame / cancelAnimationFrame, performance.now, Date.now, and setTimeout / setInterval
// (with their clears). Everything else, microtasks and promises included, behaves as before. This is DEA's harness, not
// the site's code, and it is installed only in the verification browser — no kit ships it.
//
// The clock is deliberately honest about what it cannot step: CSS transitions and animations run on the compositor, not
// on the page's clock, so they keep moving in real time and are not part of the fixed step. A report says so.
//
// Round 88 (Phase B of the v5 handover): saying so is not enough — the score must name which ones. This module reads the CSS
// motion the design run recorded (its animations, its transitions and its @keyframes, each with the timing the page ran
// them at) and turns them into *unmeasured channels*: real movement of the site that no step of the fixed clock could
// produce, and therefore movement the idle/pointer/scroll score excludes. Nothing here measures a value: the timing is the
// design run's own reading, and every entry says what it is.

import type { Page } from 'playwright';

/** the default fixed step: 250 ms of page time for every rendered frame the harness takes */
export const SHARED_CLOCK_STEP_MS = 250;

export interface ClockOptions {
  /** ms of page time a step advances (default SHARED_CLOCK_STEP_MS) */
  stepMs?: number;
  /** a label the state carries back (site, kit) */
  label?: string;
}

export interface ClockState {
  /** live: the page runs on its own clock; fixed: only step() moves it */
  mode: 'live' | 'fixed';
  /** ms of page time since the clock was installed */
  t: number;
  /** ms a step advances */
  stepMs: number;
  /** steps taken since the clock was frozen */
  steps: number;
  /** animation callbacks waiting for the next step */
  pendingFrames: number;
  /** timers waiting (setTimeout / setInterval) */
  pendingTimers: number;
  /** frame callbacks that threw (counted, never fatal: one bad frame does not stop the harness) */
  errors: number;
  label: string | null;
}

/** The arithmetic of the fixed clock, apart from the browser: the same numbers the page's clock answers with. */
export class FixedStepClock {
  readonly stepMs: number;
  private t: number;
  private n = 0;
  constructor(opts: { stepMs?: number; startMs?: number } = {}) {
    this.stepMs = opts.stepMs && opts.stepMs > 0 ? opts.stepMs : SHARED_CLOCK_STEP_MS;
    this.t = opts.startMs ?? 0;
  }
  /** ms of page time */
  now(): number {
    return this.t;
  }
  /** the step count */
  get steps(): number {
    return this.n;
  }
  /** advance by `steps` steps; returns the new time */
  tick(steps = 1): number {
    const n = Math.max(0, Math.floor(steps));
    this.t += n * this.stepMs;
    this.n += n;
    return this.t;
  }
}

/**
 * The CSS motion a design run recorded, structurally: `MotionDoc['css']` (motion/index.ts) without importing it, so this
 * module stays a clock and a report, not a decoder.
 */
export interface CssMotionSource {
  animations?: Array<{
    type?: string;
    name?: string;
    target: string;
    duration?: number | string;
    delay?: number;
    easing?: string;
    iterations?: number;
    playState?: string;
    timeline?: string;
    /**
     * the animation's keyframes as the design run read them. Chromium answers a CSS animation's own `getTiming().easing`
     * with the effect's easing ('linear'), and puts the page's easing on each keyframe — so the keyframes are where the
     * measured `ease-out` really is.
     */
    keyframes?: Array<Record<string, unknown>>;
  }>;
  keyframes?: Array<{ name: string; css: string }>;
  transitions?: Array<{ property: string; duration: string; easing: string; delay?: string; count?: number; example: string }>;
}

/** One channel of the site's motion the fixed clock does not step, named with the timing the design run read. */
export interface CssMotionChannel {
  kind: 'animation' | 'transition' | 'keyframes';
  /** the animation's name, the transitioned property, or the @keyframes name */
  name: string;
  /** what it runs on (the element the design run described; '?' when it could not) */
  target: string;
  /** the timing the design run recorded, in words */
  timing: string;
  /** why it is not in the score */
  why: string;
}

/** How many keyframe stops a rule declares (its own 0%, 50%, … lines), read from the rule's CSS text. */
export function keyframeStops(css: string): number {
  const body = /\{([\s\S]*)\}\s*$/.exec(css.trim());
  if (!body) return 0;
  return (body[1].match(/(?:^|\})\s*(?:from|to|\d+(?:\.\d+)?%)\s*\{/g) ?? []).length;
}

const ms = (d: number | string | undefined): string => {
  if (typeof d === 'number' && Number.isFinite(d)) return `${Math.round(d)} ms`;
  if (typeof d === 'string' && d.trim()) return d.trim();
  return 'no duration read';
};

/**
 * The easing a CSS animation really ran with. The effect's own easing is 'linear' for a CSS animation in Chromium: the page's
 * `ease-out` sits on each keyframe (`getKeyframes()[i].easing`). One easing over every keyframe is the animation's; several are
 * named as such, never averaged into one.
 */
export function animationEasing(a: { easing?: string; keyframes?: Array<Record<string, unknown>> }): string | null {
  const own = a.easing && a.easing !== 'linear' ? a.easing : null;
  const perKey = [
    ...new Set((a.keyframes ?? []).map((k) => (typeof k.easing === 'string' ? k.easing : null)).filter((x): x is string => Boolean(x) && x !== 'linear')),
  ];
  if (perKey.length === 0) return own ?? a.easing ?? null;
  if (perKey.length === 1) return own && own !== perKey[0] ? `${own} (keyframes ${perKey[0]})` : perKey[0];
  return `${perKey.join(' / ')} per keyframe`;
}

/**
 * The CSS motion of a design run as unmeasured channels of the score. A channel is the site's own movement that runs on the
 * compositor: the fixed clock cannot step it, so both sides keep moving in real time and the pair of frames carries a
 * difference the score would wrongly call the kit's. `max` caps the list (the report names the rest by count).
 */
export function cssMotionChannels(css: CssMotionSource | null | undefined, opts: { max?: number } = {}): CssMotionChannel[] {
  const max = opts.max ?? 40;
  const out: CssMotionChannel[] = [];
  const why = 'runs on the compositor: the fixed clock does not step it, so it is not measured in the idle/pointer/scroll score';
  for (const a of css?.animations ?? []) {
    if (out.length >= max) break;
    const parts = [ms(a.duration)];
    if (a.delay) parts.push(`${a.delay} ms delay`);
    const easing = animationEasing(a);
    if (easing) parts.push(easing);
    if (a.iterations != null) parts.push(Number.isFinite(a.iterations) ? `${a.iterations}×` : 'infinite');
    if (a.playState) parts.push(a.playState);
    if (a.timeline && a.timeline !== 'DocumentTimeline') parts.push(`on a ${a.timeline}`);
    out.push({
      kind: 'animation',
      name: a.name ?? a.type ?? 'animation',
      target: a.target || '?',
      timing: parts.join(', '),
      why,
    });
  }
  for (const t of css?.transitions ?? []) {
    if (out.length >= max) break;
    const parts = [`${t.duration}`.trim() || 'no duration read'];
    if (t.delay && !/^0s(,\s*0s)*$/.test(t.delay.trim())) parts.push(`${t.delay} delay`);
    if (t.easing) parts.push(t.easing);
    if (t.count) parts.push(`${t.count} element(s)`);
    out.push({
      kind: 'transition',
      name: t.property.split(',')[0]?.trim() || 'transition',
      target: t.example || '?',
      timing: parts.join(', '),
      why,
    });
  }
  for (const k of css?.keyframes ?? []) {
    if (out.length >= max) break;
    const stops = keyframeStops(k.css);
    out.push({
      kind: 'keyframes',
      name: k.name,
      target: '@keyframes in the stylesheets',
      timing: `${stops || 'no'} stop(s); a duration comes from whichever animation uses it`,
      why,
    });
  }
  return out;
}

/** The one line a report prints about the channels the clock cannot step. Never a score, never silent. */
export function unmeasuredLine(channels: CssMotionChannel[]): string {
  if (!channels.length) return 'unmeasured: no CSS transition or animation was recorded, so the clock had nothing it could not step';
  const kinds = (['animation', 'transition', 'keyframes'] as const)
    .map((k) => [k, channels.filter((c) => c.kind === k).length] as const)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`);
  return `unmeasured: ${channels.length} CSS channel(s) the fixed clock does not step (${kinds.join(', ')}) — named one by one in report/motion.md and motion-modes.md, and not counted in the score`;
}

/** The installer, as a string both pages get through `addInitScript` (before any of their own scripts). Written as plain
 * ES5 inside an IIFE: it has to run in a page DEA does not build, and it must not need a module loader.
 */
export function clockScript(opts: ClockOptions = {}): string {
  const stepMs = opts.stepMs && opts.stepMs > 0 ? Math.round(opts.stepMs) : SHARED_CLOCK_STEP_MS;
  const label = JSON.stringify(opts.label ?? null);
  return `(function (w) {
  if (!w || w.__deaClock) return;
  var STEP = ${stepMs};
  var LABEL = ${label};
  var live = true;
  var t = 0;
  var steps = 0;
  var errors = 0;
  var frameId = 0;
  var timerId = 0;
  var frames = [];
  var timers = [];
  var perf = w.performance || {};
  var nativePerfNow = typeof perf.now === 'function' ? perf.now.bind(perf) : function () { return Date.now(); };
  var t0 = nativePerfNow();
  var epoch0 = Date.now();
  var nativeRaf = typeof w.requestAnimationFrame === 'function' ? w.requestAnimationFrame.bind(w) : null;
  var nativeCaf = typeof w.cancelAnimationFrame === 'function' ? w.cancelAnimationFrame.bind(w) : null;
  var bridge = 0;
  function now() { return live ? nativePerfNow() - t0 : t; }
  function flushFrames(at) {
    var due = frames;
    frames = [];
    for (var i = 0; i < due.length; i++) {
      try { due[i].cb(at); } catch (e) { errors++; if (w.console && w.console.warn) w.console.warn('[dea clock] a frame callback threw: ' + ((e && e.message) || String(e))); }
    }
  }
  function flushTimers(at) {
    for (var i = 0; i < timers.length; i++) {
      var tm = timers[i];
      if (!tm.gone && tm.at <= at) {
        try { tm.fn.apply(null, tm.args); } catch (e) { errors++; if (w.console && w.console.warn) w.console.warn('[dea clock] a timer threw: ' + ((e && e.message) || String(e))); }
        if (tm.every != null) tm.at = at + tm.every; else tm.gone = true;
      }
    }
    timers = timers.filter(function (x) { return !x.gone; });
  }
  function pump() {
    if (!live) return;
    var at = now();
    flushTimers(at);
    if (frames.length) flushFrames(at);
    bridge = nativeRaf ? nativeRaf(pump) : 0;
  }
  w.requestAnimationFrame = function (cb) {
    if (typeof cb !== 'function') return 0;
    var id = ++frameId;
    frames.push({ id: id, cb: cb });
    return id;
  };
  w.cancelAnimationFrame = function (id) {
    frames = frames.filter(function (f) { return f.id !== id; });
  };
  w.setTimeout = function (fn, delay) {
    if (typeof fn !== 'function') return 0;
    var args = Array.prototype.slice.call(arguments, 2);
    var id = ++timerId;
    timers.push({ id: id, at: now() + Math.max(0, Number(delay) || 0), fn: fn, args: args, every: null, gone: false });
    return id;
  };
  w.setInterval = function (fn, delay) {
    if (typeof fn !== 'function') return 0;
    var args = Array.prototype.slice.call(arguments, 2);
    var every = Math.max(1, Number(delay) || 1);
    var id = ++timerId;
    timers.push({ id: id, at: now() + every, fn: fn, args: args, every: every, gone: false });
    return id;
  };
  w.clearTimeout = function (id) { for (var i = 0; i < timers.length; i++) if (timers[i].id === id) timers[i].gone = true; };
  w.clearInterval = w.clearTimeout;
  try {
    perf.now = function () { return now(); };
  } catch (e) {
    try { Object.defineProperty(perf, 'now', { value: function () { return now(); }, configurable: true }); } catch (e2) {}
  }
  try {
    Date.now = function () { return epoch0 + now(); };
  } catch (e3) {}
  function pause() {
    if (!live) return state();
    t = nativePerfNow() - t0;
    live = false;
    if (bridge && nativeCaf) nativeCaf(bridge);
    bridge = 0;
    return state();
  }
  function resume() {
    if (live) return state();
    t0 = nativePerfNow() - t;
    live = true;
    bridge = nativeRaf ? nativeRaf(pump) : 0;
    return state();
  }
  function step(n) {
    pause();
    var k = Math.max(1, Math.floor(n || 1));
    for (var i = 0; i < k; i++) {
      t += STEP;
      steps++;
      flushTimers(t);
      flushFrames(t);
    }
    return state();
  }
  function state() {
    return { mode: live ? 'live' : 'fixed', t: now(), stepMs: STEP, steps: steps, pendingFrames: frames.length, pendingTimers: timers.length, errors: errors, label: LABEL };
  }
  w.__deaClock = { step: step, pause: pause, resume: resume, state: state, now: now };
  if (nativeRaf) bridge = nativeRaf(pump);
})(typeof window !== 'undefined' ? window : null);`;
}

/** Install the shared clock in a page before its own scripts run (Playwright runs this at document start). */
export async function installSharedClock(page: Page, opts: ClockOptions = {}): Promise<void> {
  await page.addInitScript({ content: clockScript(opts) });
}

const stateOf = (s: unknown): ClockState | null => {
  if (!s || typeof s !== 'object') return null;
  const o = s as Partial<ClockState>;
  if (typeof o.t !== 'number' || typeof o.stepMs !== 'number') return null;
  return {
    mode: o.mode === 'fixed' ? 'fixed' : 'live',
    t: o.t,
    stepMs: o.stepMs,
    steps: typeof o.steps === 'number' ? o.steps : 0,
    pendingFrames: typeof o.pendingFrames === 'number' ? o.pendingFrames : 0,
    pendingTimers: typeof o.pendingTimers === 'number' ? o.pendingTimers : 0,
    errors: typeof o.errors === 'number' ? o.errors : 0,
    label: typeof o.label === 'string' ? o.label : null,
  };
};

/** The clock's state in a page, or null when no clock was installed. */
export async function readClock(page: Page): Promise<ClockState | null> {
  const s = await page.evaluate(() => {
    const c = (window as unknown as { __deaClock?: { state(): unknown } }).__deaClock;
    return c && typeof c.state === 'function' ? c.state() : null;
  });
  return stateOf(s);
}

/** Freeze the page's clock where it is (the page keeps its picture until a step). */
export async function freezeClock(page: Page): Promise<ClockState | null> {
  const s = await page.evaluate(() => {
    const c = (window as unknown as { __deaClock?: { pause(): unknown } }).__deaClock;
    return c && typeof c.pause === 'function' ? c.pause() : null;
  });
  return stateOf(s);
}

/**
 * Advance the page by `steps` fixed steps and let the browser present what it drew. Throws when the page carries no clock:
 * a run that cannot step both sides cannot claim a fixed-step comparison.
 */
export async function stepClock(page: Page, steps = 1): Promise<ClockState> {
  const s = await page.evaluate(
    (n: number) => {
      const c = (window as unknown as { __deaClock?: { step(n: number): unknown } }).__deaClock;
      if (!c || typeof c.step !== 'function') return null;
      return c.step(n);
    },
    Math.max(1, Math.floor(steps)),
  );
  const state = stateOf(s);
  if (!state) throw new Error('the page carries no shared clock (window.__deaClock): install it before the page loads');
  // the compositor presents the frame the step just drew; a short real wait gives it the chance without touching the
  // page's frozen clock
  await page.waitForTimeout(16);
  return state;
}

/** The one line a report prints about the clock. */
export function clockLine(state: ClockState | null, opts: { site?: ClockState | null } = {}): string {
  if (!state) return 'clock: not installed (both sides ran on their own clocks)';
  const steps = state.steps;
  const tail = `${state.stepMs} ms a step, ${steps} step(s) = ${(steps * state.stepMs) / 1000}s of page time${state.errors ? `, ${state.errors} frame error(s)` : ', 0 frame errors'}`;
  const other = opts.site;
  if (other && other.stepMs === state.stepMs) return `clock: shared and fixed, both sides at ${tail}`;
  return `clock: fixed at ${tail}`;
}
