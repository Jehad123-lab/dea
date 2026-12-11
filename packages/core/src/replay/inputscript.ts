// One input script, played on both sides (P3 of the Playback plan).
//
// A rebuild that is right at rest can still ignore the pointer or the wheel. Proving otherwise needs more than "take six
// screenshots": it needs the same inputs, at the same steps, on the live site and on the kit, so the difference in the
// pictures is the difference in the kit and not a difference in what the two pages were told. This module is that script:
// a deterministic list of steps — where the pointer is, how far the wheel turned, when the window was resized — built
// from numbers only, so two runs of the same mode are the same script.
//
// The script is DEA's glue, not a recording: the pointer path is a straight sweep across the viewport, the wheel turns a
// fixed 160 px a step, and the resize goes to a fixed size. What it measures is the page's response, which is measured.

import type { Page } from 'playwright';
import { type ClockState, stepClock } from './clock.ts';

export type InputMode = 'idle' | 'pointer' | 'scroll';

/** the modes, in the order a comparison runs them */
export const INPUT_MODES: InputMode[] = ['idle', 'pointer', 'scroll'];

export interface InputStep {
  /** 1-based */
  step: number;
  /** ms of page time when this step's frame is taken (stepMs x ticksPerShot x step) */
  at: number;
  /** pointer position as a share of the viewport, 0..1 */
  pointer?: { x: number; y: number };
  /** wheel delta for this step, in px (positive: down) */
  wheel?: number;
  /** the window size this step needs */
  resize?: { width: number; height: number };
  /** what this step is, for the report */
  label: string;
}

export interface ModePlan {
  mode: InputMode;
  stepMs: number;
  ticksPerShot: number;
  shots: number;
  /** ms of page time the whole mode covers */
  durationMs: number;
  what: string;
}

export interface ScriptOptions {
  stepMs?: number;
  /** animation frames run inside one screenshot's worth of time */
  ticksPerShot?: number;
  shots?: number;
  viewport?: { width: number; height: number };
  /** the size the pointer mode resizes to (both sides are driven to it at the same step) */
  resizeTo?: { width: number; height: number };
  /**
   * Round 88 (Phase B): how the scroll is driven on each side, so the script says what the wheel reaches — the site's own
   * wheel handling (a native document, or a virtual scroll whose content moves), and the kit's pane. Naming only: the step
   * the script sends is the same either way, because the wheel is the one input every scroll mechanism answers.
   */
  scroll?: ScrollDrive;
}

/** The two sides' scroll, in the terms a report uses: measured mechanism and ratio, and the kit's own pane. */
export interface ScrollDrive {
  mechanism: 'native' | 'wheel' | 'unknown' | null;
  /** page px per px of wheel, measured (null when the read was too little to make a ratio) */
  wheelRatio?: number | null;
  /** the kit's pane answers the wheel itself (`--virtual-scroll`) */
  kitVirtual?: boolean;
}

/** What one wheel step reaches on each side, in a few words. */
export function scrollDriveText(s: ScrollDrive | undefined): string {
  if (!s) return 'the page’s own wheel handling on both sides';
  const ratio = s.wheelRatio != null ? `${s.wheelRatio} px of page per px of wheel (measured)` : 'a ratio too small to read';
  if (s.mechanism === 'wheel')
    return s.kitVirtual
      ? `the site’s own wheel handling — a virtual scroll, ${ratio} — and the kit’s pane, which moves its content on the wheel too`
      : `the site’s own wheel handling — a virtual scroll, ${ratio} — while the kit’s page scrolls natively (its window is what the wheel moves)`;
  if (s.mechanism === 'native') return 'the site’s own wheel handling — a native document scroll — and the kit’s page, which scrolls natively';
  return `the page’s own wheel handling (the probe read no scroll mechanism on the site${s.kitVirtual ? '; the kit’s pane moves its content on the wheel' : ''})`;
}

const DEFAULTS = { stepMs: 250, ticksPerShot: 4, shots: 10, viewport: { width: 1440, height: 900 }, resizeTo: { width: 1280, height: 800 } };

/** Options with the defaults filled in: an option left undefined is the default, never NaN. */
function filled(opts: ScriptOptions): typeof DEFAULTS {
  const pos = (x: number | undefined, d: number): number => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.round(x) : d);
  return {
    stepMs: pos(opts.stepMs, DEFAULTS.stepMs),
    ticksPerShot: pos(opts.ticksPerShot, DEFAULTS.ticksPerShot),
    shots: pos(opts.shots, DEFAULTS.shots),
    viewport: opts.viewport ?? DEFAULTS.viewport,
    resizeTo: opts.resizeTo ?? DEFAULTS.resizeTo,
  };
}

/** The plan for one mode: its step, how many frames a screenshot spans, and how much page time it covers. */
export function modePlan(mode: InputMode, opts: ScriptOptions = {}): ModePlan {
  const o = filled(opts);
  return {
    mode,
    stepMs: o.stepMs,
    ticksPerShot: o.ticksPerShot,
    shots: o.shots,
    durationMs: o.shots * o.stepMs * o.ticksPerShot,
    what:
      mode === 'idle'
        ? `${(o.shots * o.stepMs * o.ticksPerShot) / 1000}s of nothing but time: the pointer parked at the centre, no scroll`
        : mode === 'pointer'
          ? `a pointer sweep across the viewport${o.shots >= 8 ? `, and a resize to ${o.resizeTo.width}x${o.resizeTo.height}` : ''}`
          : `a fixed 160 px wheel step on each of the first ${Math.max(1, o.shots - 2)} steps, then two steps at rest — ${scrollDriveText(opts.scroll)}`,
  };
}

/**
 * The steps of one mode. Deterministic: same options in, same numbers out. The pointer follows one straight sweep from
 * (0.2, 0.35) to (0.8, 0.65), so a pointer uniform that follows it must move every step it is given.
 */
export function inputScript(mode: InputMode, opts: ScriptOptions = {}): InputStep[] {
  const o = filled(opts);
  const plan = modePlan(mode, o);
  const steps: InputStep[] = [];
  const shotMs = plan.stepMs * plan.ticksPerShot;
  for (let i = 1; i <= plan.shots; i++) {
    const at = i * shotMs;
    const step: InputStep = { step: i, at, label: '' };
    if (mode === 'idle') {
      // nothing is sent at all: the frozen page only advances its clock
      step.label = `idle ${at / 1000}s`;
    } else if (mode === 'pointer') {
      const u = plan.shots > 1 ? (i - 1) / (plan.shots - 1) : 0;
      step.pointer = { x: 0.2 + 0.6 * u, y: 0.35 + 0.3 * u };
      step.label = `pointer ${step.pointer.x.toFixed(3)}, ${step.pointer.y.toFixed(3)}`;
      // the resize lands on the last step: a site that re-inits its renderer on a resize (lusion.co blanks its canvas for a
      // second) then costs one frame at the end of the mode, not every frame after it
      if (i === plan.shots) {
        step.resize = { width: o.resizeTo.width, height: o.resizeTo.height };
        step.label += ` + resize to ${o.resizeTo.width}x${o.resizeTo.height}`;
      }
    } else {
      if (i <= plan.shots - 2) {
        step.wheel = 160;
        step.label = `wheel 160 px`;
      } else step.label = 'at rest';
    }
    steps.push(step);
  }
  return steps;
}

/** The plan and its steps as one line, for a log or a report header. */
export function scriptLine(plan: ModePlan): string {
  return `${plan.mode}: ${plan.shots} frame(s), ${plan.ticksPerShot} animation frame(s) a shot at ${plan.stepMs} ms — ${plan.durationMs / 1000}s of page time (${plan.what})`;
}

export interface ScriptRun {
  mode: InputMode;
  plan: ModePlan;
  /** the PNG of each step (null when the page could not be captured) */
  pngs: Array<Buffer | null>;
  /** the clock after every step */
  states: ClockState[];
  /** the viewport when the last step was taken */
  viewport: { width: number; height: number };
  /** what the page answered after each step: how far it is scrolled, how far it can scroll, and its window height */
  dom: Array<{ scrollY: number; max: number; innerHeight: number }>;
  /** the error that stopped the script (a page that closed, a renderer that crashed): the frames before it are kept */
  crashed?: string;
}

/**
 * Play the script on a page whose clock is installed and frozen. Each step sends its input, advances the clock by
 * `ticksPerShot` fixed steps (the page draws once per step, exactly those steps), and then takes one screenshot. The
 * clock's own time, not the wall clock, decides when the frame is; that is what makes the two sides comparable.
 */
export async function runInputScript(
  page: Page,
  steps: InputStep[],
  opts: { mode: InputMode; plan: ModePlan; viewport?: { width: number; height: number }; shot?: boolean },
): Promise<ScriptRun> {
  const viewport = { ...(opts.viewport ?? DEFAULTS.viewport) };
  const pngs: Array<Buffer | null> = [];
  const states: ClockState[] = [];
  const dom: Array<{ scrollY: number; max: number; innerHeight: number }> = [];
  let crashed: string | undefined;
  for (const s of steps) {
    try {
      if (s.resize) {
        viewport.width = s.resize.width;
        viewport.height = s.resize.height;
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
      }
      if (s.pointer) await page.mouse.move(Math.round(s.pointer.x * viewport.width), Math.round(s.pointer.y * viewport.height));
      if (s.wheel) await page.mouse.wheel(0, s.wheel);
      states.push(await stepClock(page, opts.plan.ticksPerShot));
      dom.push(
        (await page
          .evaluate(() => {
            const de = document.documentElement as HTMLElement | null;
            const body = document.body as HTMLElement | null;
            const inner = window.innerHeight;
            const height = Math.max(de?.scrollHeight ?? 0, body?.scrollHeight ?? 0, inner);
            const scrolled = Math.max(window.scrollY, de?.scrollTop ?? 0, body?.scrollTop ?? 0);
            return { scrollY: Math.round(scrolled), max: Math.max(0, Math.round(height - inner)), innerHeight: Math.round(inner) };
          })
          .catch(() => null)) ?? { scrollY: 0, max: 0, innerHeight: viewport.height },
      );
      if (opts.shot !== false) pngs.push(await page.screenshot({ type: 'png', timeout: 30_000 }).catch(() => null));
    } catch (e) {
      // a page that closed or crashed mid-script (a software renderer runs out of memory) keeps the frames it gave us
      crashed = String((e as Error)?.message ?? e)
        .split('\n')[0]
        .slice(0, 160);
      break;
    }
  }
  return { mode: opts.mode, plan: opts.plan, pngs, states, viewport, dom, ...(crashed ? { crashed } : {}) };
}

/** The inputs the script sent, by kind — the report lists what the page was actually given. */
export function scriptInputs(steps: InputStep[]): { pointer: number; wheel: number; resize: number } {
  return {
    pointer: steps.filter((s) => s.pointer).length,
    wheel: steps.filter((s) => s.wheel).length,
    resize: steps.filter((s) => s.resize).length,
  };
}
