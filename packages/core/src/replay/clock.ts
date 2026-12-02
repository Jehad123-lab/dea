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
 * The installer, as a string both pages get through `addInitScript` (before any of their own scripts). Written as plain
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
