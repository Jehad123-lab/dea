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
          : `a fixed 160 px wheel step on each of the first ${Math.max(1, o.shots - 2)} steps, then two steps at rest`,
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
      // the resize lands near the end, so its own frame is compared at the new size on both sides
      if (i === Math.min(8, plan.shots)) {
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
  for (const s of steps) {
    if (s.resize) {
      viewport.width = s.resize.width;
      viewport.height = s.resize.height;
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
    }
    if (s.pointer) await page.mouse.move(Math.round(s.pointer.x * viewport.width), Math.round(s.pointer.y * viewport.height));
    if (s.wheel) await page.mouse.wheel(0, s.wheel);
    states.push(await stepClock(page, opts.plan.ticksPerShot));
    if (opts.shot !== false) pngs.push(await page.screenshot({ type: 'png', timeout: 30_000 }).catch(() => null));
  }
  return { mode: opts.mode, plan: opts.plan, pngs, states, viewport };
}

/** The inputs the script sent, by kind — the report lists what the page was actually given. */
export function scriptInputs(steps: InputStep[]): { pointer: number; wheel: number; resize: number } {
  return {
    pointer: steps.filter((s) => s.pointer).length,
    wheel: steps.filter((s) => s.wheel).length,
    resize: steps.filter((s) => s.resize).length,
  };
}
