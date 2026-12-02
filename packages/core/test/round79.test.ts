import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { heldCells, judgeSite, metricValue, motionCell, parseScoreboardFile, readRunScores, scoreboardMd } from '../src/extract/scoreboard.ts';
import { createBus } from '../src/kit/bus.ts';
import { clockLine, clockScript, FixedStepClock, SHARED_CLOCK_STEP_MS } from '../src/replay/clock.ts';
import { cellBoxes, GRID_CELLS, scoreGridSequence, worstCells } from '../src/replay/grid.ts';
import { INPUT_MODES, inputScript, modePlan, scriptInputs, scriptLine } from '../src/replay/inputscript.ts';
import { type MotionModesReport, modeScores, motionModesLine, renderMotionModesMd } from '../src/replay/modes.ts';
import { resolveKitTarget, type StackHit } from '../src/see/stack.ts';

// P3 of the Playback plan: one fixed clock on both sides, one input script played on both, a 16 x 16 grid that says where
// the kit holds still, the three modes beside the still scores on the scoreboard, and `--to auto` as the default shell.

// ---- the shared clock ----------------------------------------------------------------------------------------------------

/** a window just big enough for the clock installer: a performance clock, an animation frame, and timers it can replace */
function fakeWindow() {
  const nativeFrames: Array<(t: number) => void> = [];
  const win = {
    performance: { now: () => 1000 },
    requestAnimationFrame: (cb: (t: number) => void) => {
      nativeFrames.push(cb);
      return nativeFrames.length;
    },
    cancelAnimationFrame: () => {},
    setTimeout: () => 0,
    setInterval: () => 0,
    clearTimeout: () => {},
    clearInterval: () => {},
    console: { warn: () => {} },
  };
  return {
    win: win as unknown as Record<string, unknown> & {
      __deaClock?: Record<string, (...a: never[]) => unknown>;
      requestAnimationFrame: (cb: (t: number) => void) => number;
      setTimeout: (fn: () => void, ms: number) => number;
    },
    nativeFrames,
  };
}

describe('Round 79: the shared clock', () => {
  const realNow = Date.now;
  afterEach(() => {
    Date.now = realNow;
  });

  it('steps by exactly one step a tick, whatever else happens', () => {
    const c = new FixedStepClock({ stepMs: 250 });
    expect(c.now()).toBe(0);
    expect(c.tick()).toBe(250);
    expect(c.tick(3)).toBe(1000);
    expect(c.steps).toBe(4);
    const d = new FixedStepClock();
    d.tick();
    expect(d.now()).toBe(SHARED_CLOCK_STEP_MS);
  });

  it('starts live, freezes on pause, and runs one animation frame per step', () => {
    const { win } = fakeWindow();
    new Function('window', clockScript({ stepMs: 100, label: 'test' }))(win);
    const clock = win.__deaClock as unknown as {
      state(): Record<string, unknown>;
      pause(): Record<string, unknown>;
      step(n?: number): Record<string, unknown>;
    };
    expect(clock.state()).toMatchObject({ mode: 'live', stepMs: 100, label: 'test' });
    expect(clock.pause()).toMatchObject({ mode: 'fixed', t: 0 });
    const seen: number[] = [];
    win.requestAnimationFrame((t: number) => seen.push(t));
    // a frame that registers the next one: it must run on the next step, not in this one
    win.requestAnimationFrame((t: number) => {
      seen.push(t);
      win.requestAnimationFrame((t2: number) => seen.push(t2));
    });
    clock.step();
    expect(seen).toEqual([100, 100]);
    clock.step();
    expect(seen).toEqual([100, 100, 200]);
    expect(clock.state()).toMatchObject({ t: 200, steps: 2, mode: 'fixed' });
  });

  it('fires the timers that fall due at each step, and not before', () => {
    const { win } = fakeWindow();
    new Function('window', clockScript({ stepMs: 250 }))(win);
    const clock = win.__deaClock as unknown as { pause(): unknown; step(n?: number): unknown };
    clock.pause();
    const fired: string[] = [];
    win.setTimeout(() => fired.push('late'), 500);
    win.setTimeout(() => fired.push('soon'), 200);
    clock.step();
    expect(fired).toEqual(['soon']);
    clock.step();
    expect(fired).toEqual(['soon', 'late']);
  });

  it('counts a frame that throws and keeps stepping', () => {
    const { win } = fakeWindow();
    new Function('window', clockScript({ stepMs: 50 }))(win);
    const clock = win.__deaClock as unknown as { pause(): unknown; step(n?: number): unknown; state(): { errors: number; t: number } };
    clock.pause();
    win.requestAnimationFrame(() => {
      throw new Error('a bad frame');
    });
    win.requestAnimationFrame(() => {});
    clock.step(2);
    expect(clock.state().errors).toBe(1);
    expect(clock.state().t).toBe(100);
  });

  it('the bus takes its time from the shared clock when one is installed', () => {
    let t = 0;
    const listeners = new Map<string, (e: unknown) => void>();
    const win = {
      addEventListener: (k: string, fn: (e: unknown) => void) => listeners.set(k, fn),
      removeEventListener: () => {},
      innerWidth: 1440,
      innerHeight: 900,
      devicePixelRatio: 1,
      scrollY: 0,
      performance: { now: () => 999999 },
      __deaClock: { now: () => t },
    };
    const bus = createBus(win as never, null);
    expect(bus.read().ms).toBe(0);
    t = 750;
    expect(bus.read().ms).toBe(750);
  });

  it('says in one line whether both sides shared the clock', () => {
    expect(clockLine(null)).toContain('not installed');
    const a = { mode: 'fixed' as const, t: 4000, stepMs: 250, steps: 16, pendingFrames: 0, pendingTimers: 0, errors: 0, label: 'kit' };
    expect(clockLine(a, { site: a })).toBe('clock: shared and fixed, both sides at 250 ms a step, 16 step(s) = 4s of page time, 0 frame errors');
  });
});

// ---- the input script ----------------------------------------------------------------------------------------------------

describe('Round 79: one input script on both sides', () => {
  it('is deterministic: the same mode gives the same steps', () => {
    expect(inputScript('pointer')).toEqual(inputScript('pointer'));
    expect(inputScript('idle').map((s) => s.label)).toEqual(inputScript('idle').map((s) => s.label));
    expect(INPUT_MODES).toEqual(['idle', 'pointer', 'scroll']);
  });

  it('idle sends nothing and covers ten seconds', () => {
    const steps = inputScript('idle');
    expect(steps).toHaveLength(10);
    expect(scriptInputs(steps)).toEqual({ pointer: 0, wheel: 0, resize: 0 });
    const plan = modePlan('idle');
    expect(plan.durationMs).toBe(10_000);
    expect(steps[steps.length - 1].at).toBe(10_000);
    expect(scriptLine(plan)).toContain('10s of page time');
  });

  it('pointer sweeps across the viewport and resizes at the end', () => {
    const steps = inputScript('pointer');
    expect(steps[0].pointer).toEqual({ x: 0.2, y: 0.35 });
    expect(steps[9].pointer?.x).toBeCloseTo(0.8, 6);
    expect(steps[9].pointer?.y).toBeCloseTo(0.65, 6);
    const at = steps.filter((s) => s.resize);
    expect(at).toHaveLength(1);
    expect(at[0].resize).toEqual({ width: 1280, height: 800 });
    // Round 80: the resize lands on the last step, so a site that re-inits its renderer on one costs a single frame
    expect(at[0].step).toBe(steps.length);
  });

  it('scroll turns the wheel a fixed 160 px and then rests', () => {
    const steps = inputScript('scroll');
    expect(steps.filter((s) => s.wheel === 160)).toHaveLength(8);
    expect(steps[8].wheel).toBeUndefined();
    expect(steps[9].wheel).toBeUndefined();
  });

  it('the plan can be shortened without changing its meaning', () => {
    const plan = modePlan('scroll', { shots: 4, stepMs: 100, ticksPerShot: 2 });
    expect(plan.durationMs).toBe(800);
    expect(inputScript('scroll', { shots: 4 }).filter((s) => s.wheel)).toHaveLength(2);
  });
});

// ---- the 16-cell grid ----------------------------------------------------------------------------------------------------

const frame = (w: number, h: number, shade: (x: number, y: number) => number): { width: number; height: number; rgba: Uint8Array } => {
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = shade(x, y);
      rgba[i] = v;
      rgba[i + 1] = v;
      rgba[i + 2] = v;
      rgba[i + 3] = 255;
    }
  return { width: w, height: h, rgba };
};

describe('Round 79: the 16-cell grid', () => {
  const W = 128;
  const H = 128;

  it('tiles the whole frame in 16 x 16 cells', () => {
    const boxes = cellBoxes(W, H);
    expect(GRID_CELLS).toBe(16);
    expect(boxes).toHaveLength(256);
    expect(boxes[0]).toMatchObject({ cx: 0, cy: 0, x: 0, y: 0, w: 8, h: 8 });
    expect(boxes[255]).toMatchObject({ cx: 15, cy: 15, x: 120, y: 120, w: 8, h: 8 });
  });

  it('scores an identical pair at 100% on every cell, with nothing held', () => {
    const a = frame(W, H, (x, y) => (x * 2 + y) % 255);
    const seq = scoreGridSequence([a, a], [a, a]);
    expect(seq.score[0].ssim).toHaveLength(256);
    expect(seq.summary.cellSsim).toBeCloseTo(1, 5);
    expect(seq.score[0].min).toBeCloseTo(1, 5);
    expect(seq.summary.held).toBe(0);
  });

  it('holds every cell the site moved when the kit is frozen', () => {
    const a = frame(W, H, (x, y) => (x * 3 + y * 5) % 200);
    const b = frame(W, H, (x, y) => (x * 7 + y * 2 + 90) % 200);
    const seq = scoreGridSequence([a, b], [a, a]);
    expect(seq.summary.moved).toBe(256);
    expect(seq.summary.held).toBe(256);
    expect(seq.summary.heldRatio).toBe(1);
    expect(seq.summary.motionRatio).toBe(0);
    expect(seq.summary.heldFrames).toBe(1);
  });

  it('holds only the half that moved when the site moved one side', () => {
    const a = frame(W, H, (x, y) => (x * 3 + y * 5) % 200);
    const half = frame(W, H, (x, y) => (x < W / 2 ? (x * 11 + y * 3) % 200 : (x * 3 + y * 5) % 200));
    const seq = scoreGridSequence([a, half], [a, a]);
    expect(seq.summary.moved).toBe(128);
    expect(seq.summary.held).toBe(128);
  });

  it('holds nothing when the kit moves with the site, and names the worst cells', () => {
    const a = frame(W, H, (x, y) => (x + y) % 200);
    const b = frame(W, H, (x, y) => (x * 3 + y * 2) % 200);
    const seq = scoreGridSequence([a, b], [a, b]);
    expect(seq.summary.held).toBe(0);
    expect(seq.summary.motionRatio).toBeCloseTo(1, 5);
    const worst = worstCells(seq.score, 3);
    expect(worst).toHaveLength(3);
    expect(worst[0].ssim).toBeLessThanOrEqual(worst[2].ssim);
  });

  it('does not read held cells from frames showing different pictures', () => {
    const black = frame(W, H, () => 0);
    const white = frame(W, H, () => 255);
    // the site moves black -> white; the kit draws an unrelated pattern (a loader against a hero, not a held frame)
    const pattern = frame(W, H, (x, y) => (x * 37 + y * 17) % 255);
    const seq = scoreGridSequence([black, white], [pattern, pattern]);
    expect(seq.summary.comparable).toBe(0);
    expect(seq.summary.incomparable).toBe(2);
    expect(seq.summary.moved).toBe(0);
    expect(seq.summary.held).toBe(0);
    expect(seq.score[1].held).toBe(256);
  });
  it('names a blank side instead of counting its cells as held', () => {
    const a = frame(W, H, (x, y) => (x * 3 + y * 5) % 200);
    const b = frame(W, H, (x, y) => (x * 7 + y * 2 + 90) % 200);
    const white = frame(W, H, () => 255);
    const seq = scoreGridSequence([a, b], [white, white]);
    expect(seq.summary.blank).toBe(2);
    expect(seq.summary.comparable).toBe(0);
    expect(seq.summary.held).toBe(0);
    expect(seq.summary.moved).toBe(0);
  });

  it('does not read movement across a resize', () => {
    const a = frame(W, H, () => 20);
    const b = frame(64, 64, () => 100);
    const seq = scoreGridSequence([a, b], [a, b]);
    expect(seq.summary.resized).toBe(1);
    expect(seq.summary.held).toBe(0);
    expect(seq.score[1].siteMotion).toBeNull();
  });
});

// ---- the report ----------------------------------------------------------------------------------------------------------

const report = (): MotionModesReport => ({
  site: 'https://x.test',
  kit: 'rebuild',
  grid: 16,
  clock: { stepMs: 250, ticksPerShot: 4, shots: 10, modes: 2 },
  siteClock: null,
  kitClock: { mode: 'fixed', t: 20_000, stepMs: 250, steps: 80, pendingFrames: 0, pendingTimers: 0, errors: 0, label: 'kit' },
  modes: [
    {
      mode: 'idle',
      plan: modePlan('idle'),
      inputs: { pointer: 0, wheel: 0, resize: 0 },
      frames: 10,
      clock: null,
      grid: {
        frames: 10,
        size: { width: 1440, height: 900 },
        cellSsim: 0.962,
        meanSsim: 0.96,
        minSsim: 0.9,
        worstFrame: 3,
        worstCell: { cx: 2, cy: 9 },
        siteMotion: 2,
        kitMotion: 1.5,
        motionRatio: 0.75,
        held: 10,
        moved: 100,
        heldRatio: 0.1,
        heldFrames: 0,
        stillFrames: 0,
        resized: 0,
        comparable: 9,
        incomparable: 1,
        blank: 0,
        engine: { wasmBytes: 1080, from: 'file' },
      },
      perFrame: [{ frame: 1, mean: 0.96, min: 0.9, held: 0, moved: 0, comparable: true }],
      notes: [],
      ms: 1000,
    },
    {
      mode: 'pointer',
      plan: modePlan('pointer'),
      inputs: { pointer: 10, wheel: 0, resize: 1 },
      frames: 10,
      clock: null,
      grid: {
        frames: 10,
        size: { width: 1280, height: 800 },
        cellSsim: 0.9,
        meanSsim: 0.9,
        minSsim: 0.7,
        worstFrame: 8,
        worstCell: { cx: 15, cy: 15 },
        siteMotion: 3,
        kitMotion: 0.9,
        motionRatio: 0.3,
        held: 40,
        moved: 100,
        heldRatio: 0.4,
        heldFrames: 2,
        stillFrames: 1,
        resized: 1,
        comparable: 8,
        incomparable: 2,
        blank: 0,
        engine: { wasmBytes: 1080, from: 'file' },
      },
      perFrame: [{ frame: 1, mean: 0.9, min: 0.7, held: 0, moved: 0, comparable: true }],
      notes: ['one frame could not be read'],
      ms: 1000,
    },
  ],
  console: { site: [], kit: ['a kit error'] },
  notes: ['both sides took the same fixed steps'],
  ms: 20_000,
});

describe('Round 79: the mode report', () => {
  it('keeps the compact numbers a scoreboard reads', () => {
    const s = modeScores(report());
    expect(s.idle).toMatchObject({ ssim: 0.962, motionRatio: 0.75, held: 10, moved: 100, heldRatio: 0.1, frames: 10 });
    expect(s.pointer.motionRatio).toBe(0.3);
  });

  it('prints one line and a markdown table with the held cells', () => {
    const r = report();
    expect(motionModesLine(r)).toContain('idle SSIM 96.2%');
    expect(motionModesLine(r)).toContain('held 10/100');
    const md = renderMotionModesMd(r);
    expect(md).toContain('| idle | 10 | 96.2% |');
    expect(md).toContain('| pointer | 10 | 90.0% |');
    expect(md).toContain('a kit error');
    expect(md).toContain('0 frame errors');
  });
});

// ---- the scoreboard ------------------------------------------------------------------------------------------------------

describe('Round 79: the scoreboard beside the still scores', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'dea-r79-'));
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  const write = async (body: unknown) => {
    await writeFile(join(dir, 'extract.json'), JSON.stringify(body));
    return readRunScores(dir, 'run-79');
  };

  it('reads the three modes out of extract.json', async () => {
    const s = await write({
      url: 'https://lusion.co',
      diff: { final: 0.99 },
      replay: {
        motionModes: {
          grid: 16,
          modes: {
            idle: { ssim: 0.96, motionRatio: 0.8, held: 2, moved: 100, heldRatio: 0.02 },
            scroll: { ssim: 0.9, motionRatio: 0.6, held: 9, moved: 90, heldRatio: 0.1 },
          },
        },
      },
    });
    expect(s.motion?.idle).toMatchObject({ motionRatio: 0.8, held: 2 });
    expect(s.motion?.scroll?.heldRatio).toBe(0.1);
  });

  it('reads motion-modes.json when extract.json carries none (the standalone check writes it into the run)', async () => {
    await writeFile(
      join(dir, 'motion-modes.json'),
      JSON.stringify({ modes: [{ mode: 'idle', frames: 4, grid: { cellSsim: 0.704, motionRatio: 0, held: 271, moved: 271, heldRatio: 1 } }] }),
    );
    await writeFile(join(dir, 'extract.json'), JSON.stringify({ url: 'https://a.test', diff: { final: 0.99 } }));
    const s = await readRunScores(dir, 'run-79');
    expect(s.motion?.idle).toMatchObject({ ssim: 0.704, motionRatio: 0, held: 271, moved: 271 });
  });

  it('an older run without motion keeps its still scores and reports no motion', async () => {
    const s = await write({ url: 'https://x.test', diff: { final: 0.8 } });
    expect(s.motion).toBeNull();
    expect(s.page).toBe(0.8);
    expect(judgeSite({ url: 'https://x.test', targets: { page: 0.8 } }, s).status).toBe('holds');
  });

  it('motionRatio is a minimum and heldRatio a maximum', async () => {
    const s = await write({
      url: 'https://a.test',
      diff: { final: 0.9 },
      replay: { motionModes: { modes: { idle: { motionRatio: 0.7, heldRatio: 0.2 }, scroll: { motionRatio: 0.4, heldRatio: 0.5 } } } },
    });
    expect(metricValue(s, 'motionRatio')).toBe(0.4);
    expect(metricValue(s, 'heldRatio')).toBe(0.5);
    expect(judgeSite({ url: 'https://a.test', targets: { motionRatio: 0.6 } }, s).status).toBe('regressed');
    expect(judgeSite({ url: 'https://a.test', targets: { motionRatio: 0.3 } }, s).status).toBe('holds');
    expect(judgeSite({ url: 'https://a.test', targets: { heldRatio: 0.4 } }, s).status).toBe('regressed');
    expect(judgeSite({ url: 'https://a.test', targets: { heldRatio: 0.6 } }, s).status).toBe('holds');
    expect(judgeSite({ url: 'https://a.test', targets: { heldRatio: 0.6 } }, await write({ url: 'https://a.test' })).status).toBe('regressed');
  });

  it('the markdown carries held cells per mode and the worst movement ratio', async () => {
    const s = await write({
      url: 'https://a.test',
      diff: { final: 0.9 },
      replay: {
        motionModes: {
          modes: {
            idle: { motionRatio: 0.7, held: 1, moved: 10 },
            pointer: { motionRatio: 0.4, held: 3, moved: 10 },
            scroll: { motionRatio: 0.5, held: 0, moved: 0 },
          },
        },
      },
    });
    expect(heldCells(s)).toBe('1/10 · 3/10 · 0/0');
    expect(motionCell(s)).toBe('40%');
    const md = scoreboardMd([judgeSite({ url: 'https://a.test', name: 'A', targets: { page: 0.8 } }, s)]);
    expect(md).toContain('held i/p/s');
    expect(md).toContain('| 1/10 · 3/10 · 0/0 | 40% |');
  });

  it('a sites file may target motion, and a wrong key is refused', () => {
    const f = parseScoreboardFile(
      JSON.stringify({ schema: 'dea.scoreboard/2', sites: [{ url: 'https://a.test', targets: { motionRatio: 0.5, heldRatio: 0.25 } }] }),
    );
    expect(f.sites[0].targets?.motionRatio).toBe(0.5);
    expect(() => parseScoreboardFile(JSON.stringify({ sites: [{ url: 'https://a.test', targets: { held: 0.5 } }] }))).toThrow(/motionRatio/);
  });
});

// ---- --to auto -----------------------------------------------------------------------------------------------------------

describe('Round 79: --to auto', () => {
  const hit = (id: string, name: string, category: StackHit['category'], version: string | null = null): StackHit => ({
    id,
    name,
    category,
    version,
    label: 'Verified',
    versionLabel: version ? 'Verified' : 'Unknown',
    evidence: [{ source: 'global', pointer: 'window', excerpt: id }],
  });

  it('picks the three.js page from a three.js site', () => {
    const c = resolveKitTarget('auto', [hit('three', 'three.js', '3d / webgl', 'r158')]);
    expect(c).toMatchObject({ target: 'vanilla', picked: 'three', auto: true, needsYourCall: false });
    expect(c.why).toContain('three.js');
  });

  it('picks next, then react, from their own markers', () => {
    expect(resolveKitTarget('auto', [hit('next', 'Next.js', 'meta-framework'), hit('react', 'React', 'ui framework')]).target).toBe('next');
    expect(resolveKitTarget('auto', [hit('react', 'React', 'ui framework'), hit('r3f', 'React Three Fiber', 'ui framework')]).target).toBe('react');
  });

  it('falls back to react and says it is the closest shell, not the site’s', () => {
    const c = resolveKitTarget('auto', []);
    expect(c.target).toBe('react');
    expect(c.needsYourCall).toBe(true);
    expect(c.why).toContain('not the site');
  });

  it('never overrules an explicit --to', () => {
    expect(resolveKitTarget('three', [hit('react', 'React', 'ui framework')])).toMatchObject({ target: 'vanilla', auto: false });
    expect(resolveKitTarget('next', [])).toMatchObject({ target: 'next', auto: false });
    expect(() => resolveKitTarget('svelte', [])).toThrow(/--to must be auto/);
  });
});
