import { describe, expect, it } from 'vitest';
import { shaderKey } from '../src/debug/trace.ts';
import { motionChannels, renderMotionChannelsMd } from '../src/replay/channels.ts';
import { firstMovement, type IntroTape, introLine, introTime, traceIntro } from '../src/replay/intro.ts';
import { matrixChannelsFromTrace } from '../src/replay/matrices.ts';
import { perDrawAt, perDrawRampsFromTrace, rampAt, rampsFromTrace } from '../src/replay/ramps.ts';
import { REBUILD_RUNNER } from '../src/replay/runner.ts';

// Round 87 (Phase A of the v5 handover): the intro tape.
//   1. The kit plays the page's own intro, from where the measured movement begins to the recorded moment, then hands over
//      to the steady-state tapes — with the measured samples, never an invented curve.
//   2. A site with no measured intro (and every kit built before this round) plays exactly as it did.

const SRC = 'synthetic ease-out source';
const KEY = shaderKey([SRC]);
const PROGRAMS = [{ id: 7, shaders: [{ src: SRC }] }];

type TraceUniform = Parameters<typeof traceIntro>[0][number];
const uni = (over: Partial<TraceUniform>): TraceUniform =>
  ({
    name: 'uReveal',
    fn: 'uniform1f',
    series: [],
    programKey: KEY,
    driver: { kind: 'animated', min: 0, max: 1 },
    last: [1],
    ...over,
  }) as TraceUniform;

/** ease-out cubic (1 - (1 - t)^3), the shape a reveal typically has */
const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const STEP = 250;
/** elapsed playback time (from where the movement begins) at which the recorded moment is reached */
const atRecorded = (intro: IntroTape): number => intro.ms - intro.from;

/**
 * A synthetic page: still at 0 until `startMs`, a 3 s ease-out to 1 by `endMs` (the recorded moment), then a steady drift
 * back down to 0.5 by `endMs + 4 s`. Every 250 ms sample is kept (the trace records a value when it changes).
 */
function syntheticSeries(startMs = 5000, endMs = 8000, untilMs = 12_000): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let ms = 0; ms <= untilMs; ms += STEP) {
    let v: number;
    if (ms <= startMs) v = 0;
    else if (ms <= endMs) v = easeOut((ms - startMs) / (endMs - startMs));
    else v = 1 - 0.5 * Math.min(1, (ms - endMs) / 4000);
    out.push([ms, Math.round(v * 1e6) / 1e6]);
  }
  return out;
}

describe('Round 87: the intro is measured, not invented', () => {
  it('reads the recorded moment and where the measured movement begins', () => {
    const intro = traceIntro([uni({ series: syntheticSeries() })], PROGRAMS, () => 1);
    expect(intro).not.toBeNull();
    expect(intro?.ms).toBe(8000); // the sample nearest the recorded value (1)
    expect(intro?.from).toBe(5000); // the last still sample before the first value that moves
    expect(intro?.firstMoveMs).toBe(5250);
    expect(intro?.src).toBe('trace');
    expect(introLine(intro).startsWith('intro: plays from 5.0 s')).toBe(true);
  });

  it('plays the 3 s ease-out from its start, through its midpoint, to the recorded moment', () => {
    const intro = traceIntro([uni({ series: syntheticSeries() })], PROGRAMS, () => 1) as IntroTape;
    const built = rampsFromTrace([uni({ series: syntheticSeries() })], PROGRAMS, () => 1, undefined, { intro: true, at: intro.ms });
    expect(built.ramps).toHaveLength(1);
    const ramp = built.ramps[0];
    // the tape is on the page's own clock: from the start of the movement to the sample past the recorded moment
    expect(ramp.t[0]).toBe(0);
    expect(ramp.t[ramp.t.length - 1]).toBe(12_000);
    const at = (elapsed: number): number => rampAt(ramp, introTime(elapsed, intro));
    expect(atRecorded(intro)).toBe(3000);
    expect(at(0)).toBeCloseTo(0, 6); // the start of the reveal
    expect(at(750)).toBeCloseTo(easeOut(0.25), 4);
    expect(at(1500)).toBeCloseTo(0.875, 4); // the midpoint: ease-out cubic at t = 0.5
    expect(at(2250)).toBeCloseTo(easeOut(0.75), 4);
    expect(at(atRecorded(intro))).toBeCloseTo(1, 6); // the recorded moment: exactly the value DEA scored
  });

  it('hands over to the steady state: past the recorded moment it is the timeline the kit already had', () => {
    const intro = traceIntro([uni({ series: syntheticSeries() })], PROGRAMS, () => 1) as IntroTape;
    const withIntro = rampsFromTrace([uni({ series: syntheticSeries() })], PROGRAMS, () => 1, undefined, { intro: true, at: intro.ms });
    // the older contract, unchanged: t = ms from the recorded moment, which is what a kit played before this round
    const steady = rampsFromTrace([uni({ series: syntheticSeries() })], PROGRAMS, () => 1);
    const ramp = withIntro.ramps[0];
    const old = steady.ramps[0];
    // the kit at the recorded moment equals the old kit at its own start, exactly
    expect(rampAt(ramp, introTime(atRecorded(intro), intro))).toBeCloseTo(rampAt(old, 0), 9);
    for (const past of [250, 1000, 2000, 4000]) expect(rampAt(ramp, introTime(atRecorded(intro) + past, intro))).toBeCloseTo(rampAt(old, past), 9);
    // and before the recorded moment the intro is still playing, not aliased onto the steady state
    expect(rampAt(ramp, introTime(atRecorded(intro) - 1000, intro))).toBeCloseTo(easeOut(2 / 3), 4);
  });

  it('a tween that finishes on the recorded moment is the intro, so it plays now', () => {
    // a reveal that has already settled when DEA scores the page: its series ends on the recorded moment (the trace records
    // a sample only when the value changes), which before this round was dropped as "ended"
    const series: Array<[number, number]> = [];
    for (let ms = 0; ms <= 5000; ms += STEP) series.push([ms, Math.round(easeOut(ms / 5000) * 1e6) / 1e6]);
    const dropped = rampsFromTrace([uni({ series })], PROGRAMS, () => 1);
    expect(dropped.endedNames).toContain('uReveal');
    expect(dropped.ramps).toHaveLength(0);
    const intro = traceIntro([uni({ series })], PROGRAMS, () => 1);
    expect(intro).not.toBeNull();
    const played = rampsFromTrace([uni({ series })], PROGRAMS, () => 1, undefined, { intro: true, at: intro?.ms });
    expect(played.ramps).toHaveLength(1);
    expect(rampAt(played.ramps[0], introTime(0, intro))).toBeCloseTo(0, 6);
    expect(rampAt(played.ramps[0], introTime(atRecorded(intro as IntroTape), intro))).toBeCloseTo(1, 6);
  });
});

describe('Round 87: a site with no intro is left alone', () => {
  it('says so, and builds no intro tape', () => {
    // a value that only jumps at the recorded moment: nothing moved before it to play
    const series: Array<[number, number]> = [];
    for (let ms = 0; ms <= 12_000; ms += STEP) series.push([ms, ms < 8000 ? 0 : 1]);
    expect(traceIntro([uni({ series })], PROGRAMS, () => 1)).toBeNull();
    expect(
      firstMovement(
        series.map(([ms]) => ms),
        series.map(([, v]) => [v]),
      ),
    ).toEqual({ still: 7750, moved: 8000 });
    expect(introLine(null)).toContain('none measured');
  });

  it('keeps the older timeline: t is ms from the recorded moment, and the ramp is the same one', () => {
    const series = syntheticSeries();
    const withOpts = rampsFromTrace([uni({ series })], PROGRAMS, () => 1, undefined, { intro: false });
    const older = rampsFromTrace([uni({ series })], PROGRAMS, () => 1);
    expect(withOpts.ramps).toEqual(older.ramps);
    const ramp = older.ramps[0];
    // t = 0 is the recorded moment; everything before it is negative and never played (the kit starts at 0)
    expect(ramp.t[0]).toBeLessThan(0);
    expect(ramp.t.some((x) => x === 0)).toBe(true);
    expect(rampAt(ramp, 0)).toBeCloseTo(1, 6);
    expect(introTime(1500, null)).toBe(1500);
  });

  it('a kit built before this round has no intro key, so nothing about it changes', () => {
    const p = {
      version: 1,
      glVersion: 2,
      url: 'https://example.test/',
      at: '2026-12-11T00:00:00Z',
      data: 'data.bin',
      canvas: { x: 0, y: 0, w: 800, h: 600, cssW: 800, cssH: 600 },
      attrs: {},
      extensions: [],
      resources: { textures: [], renderbuffers: [], samplers: [], framebuffers: [], buffers: [] },
      materials: [{ program: 7 }],
      cameras: [{ view: [], projection: [] }],
      passes: [],
      frames: [{ steps: [] }],
      clocks: [],
      inputs: [],
    } as unknown as Parameters<typeof motionChannels>[0];
    const m = motionChannels(p, { site: 'synthetic' });
    expect(m.intro).toBeNull();
    expect(renderMotionChannelsMd(m)).toContain('**intro**: none measured');
    expect(introTime(0, m.intro)).toBe(0);
  });
});

describe('Round 87: the camera and the per-draw objects carry the intro too', () => {
  const mat4 = (t: number): number[] => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t, 0, 0, 1];
  /** a camera pulling back over 4 s and settling: a sample only when the matrix changes, as the trace records it */
  const pullBack = (): Array<[number, number[]]> => {
    const out: Array<[number, number[]]> = [];
    let prev: number[] | null = null;
    for (let ms = 0; ms <= 10_000; ms += 500) {
      const m = mat4(-Math.max(0, 4 - ms / 1000));
      if (prev && m.every((x, i) => x === prev?.[i])) continue;
      out.push([ms, m]);
      prev = m;
    }
    return out;
  };

  it('a matrix channel starts at the page load and holds the recorded matrix at the recorded moment', () => {
    const u = { name: 'viewMatrix', fn: 'uniformMatrix4fv', seriesM: pullBack(), programKey: KEY };
    const recorded = () => [{ m: mat4(0), cam: 0 }];
    const withIntro = matrixChannelsFromTrace([u], PROGRAMS, recorded, { intro: true });
    expect(withIntro.channels).toHaveLength(1);
    const ch = withIntro.channels[0];
    // the tape is on the page's clock: from the load (0) through the intro and past the recorded moment (4000)
    expect(ch.t[0]).toBe(0);
    expect(ch.t).toContain(4000);
    // the correction is the identity at the recorded moment: the scored frame is unchanged
    expect(ch.corr[12]).toBeCloseTo(0, 9);
    // and the sample at the recorded moment is the recorded matrix itself
    expect(ch.m[ch.t.indexOf(4000)][12]).toBeCloseTo(0, 9);
    const older = matrixChannelsFromTrace([u], PROGRAMS, recorded);
    // nothing moved after the scored frame: dropped before this round, so the camera was held
    expect(older.channels).toHaveLength(0);
    expect(older.ended).toContain('viewMatrix');
  });

  it('a per-draw uniform keeps each object on the page clock', () => {
    const tracks: Array<{ s: Array<[number, number[]]> }> = [
      {
        s: [
          [0, [0, 0]],
          [1500, [1, 0]],
          [3000, [2, 0]],
          [4500, [3, 0]],
          [6000, [4, 0]],
        ],
      },
      {
        s: [
          [0, [0, 5]],
          [1500, [0, 6]],
          [3000, [0, 7]],
          [4500, [0, 8]],
          [6000, [0, 9]],
        ],
      },
    ];
    const u = { name: 'u_selfPosition', fn: 'uniform2fv', tracks, programKey: KEY };
    const recorded = () => [
      { o: 0, v: [2, 0] }, // object 0 at the recorded moment (3000 ms)
      { o: 1, v: [0, 7] },
    ];
    const withIntro = perDrawRampsFromTrace([u], PROGRAMS, recorded, 3000, { intro: true, at: 3000 });
    expect(withIntro.perDraw).toHaveLength(1);
    const draws = withIntro.perDraw[0].draws;
    expect(draws).toHaveLength(2);
    for (const d of draws) {
      // the whole measured series, on the page's clock
      expect(d.t[0]).toBe(0);
      expect(d.t[d.t.length - 1]).toBe(6000);
      // and the recorded value is exactly on the anchor (a straight series is thinned to its ends: read it by time)
      expect(perDrawAt({ draws }, d.o, 3000)).toEqual(d.o === 0 ? [2, 0] : [0, 7]);
    }
    // the same build without the intro starts at the recorded moment, as before
    const older = perDrawRampsFromTrace([u], PROGRAMS, recorded, 3000);
    expect(older.perDraw[0].draws.every((d) => d.t[0] === 0)).toBe(true);
    expect(perDrawAt(older.perDraw[0], 0, 0)).toEqual([2, 0]);
  });
});

describe('Round 87: the kit plays it after the preloader gate, and can be told to skip', () => {
  it('the runner holds the intro behind the boot gate and starts it when the loader clears', () => {
    expect(REBUILD_RUNNER).toContain('data-dea-preloader');
    expect(REBUILD_RUNNER).toContain('const intro = p.intro && p.intro.ms > 0 ? p.intro : null;');
    expect(REBUILD_RUNNER).toMatch(/const playMs = \(\) => \{/);
    expect(REBUILD_RUNNER).toContain('if (bootGateUp()) return introFrom;');
    expect(REBUILD_RUNNER).toContain('return introFrom + Math.max(0, nowMs() - introAt);');
    // no intro: the clock is the one the kit always had
    expect(REBUILD_RUNNER).toContain('if (!intro) return nowMs() - t0;');
    // skipped or turned off: straight to the recorded moment, the older timeline
    expect(REBUILD_RUNNER).toContain('if (!introOn || introSkipped) return introMs + (nowMs() - t0);');
    expect(REBUILD_RUNNER).toContain('skipIntro()');
  });

  it('every tape reads the one playback clock', () => {
    // a clock, a ramp, a per-draw uniform and the matrix tape all advance together
    expect(REBUILD_RUNNER).toContain('c.base + c.rate * sinceRecorded()');
    expect(REBUILD_RUNNER).toContain('rampAt(r, playMs())');
    expect(REBUILD_RUNNER).toContain('rampAtVec(r, playMs())');
    expect(REBUILD_RUNNER).toMatch(/const ms = playMs\(\);\n\s+for \(const c of list\)/);
    expect(REBUILD_RUNNER).toContain('const ms = playMs();');
  });

  it('the intro line reaches report/motion.md', () => {
    const p = {
      version: 1,
      glVersion: 2,
      url: 'https://example.test/',
      at: '2026-12-11T00:00:00Z',
      data: 'data.bin',
      canvas: { x: 0, y: 0, w: 800, h: 600, cssW: 800, cssH: 600 },
      attrs: {},
      extensions: [],
      resources: { textures: [], renderbuffers: [], samplers: [], framebuffers: [], buffers: [] },
      materials: [{ program: 7 }],
      cameras: [{ view: [], projection: [] }],
      passes: [],
      frames: [{ steps: [] }],
      clocks: [],
      inputs: [],
      intro: { ms: 8000, from: 5000, firstMoveMs: 5250, samples: 3, src: 'trace' as const },
      ramps: [{ program: 7, uniform: 'uReveal', t: [0, 5000, 5250, 8000, 12_000], v: [0, 0, 0.17, 1, 0.5] }],
    } as unknown as Parameters<typeof motionChannels>[0];
    const m = motionChannels(p, { site: 'synthetic' });
    expect(m.intro?.ms).toBe(8000);
    const md = renderMotionChannelsMd(m);
    expect(md).toContain("**intro**: plays from 5.0 s of the page's own load to the recorded moment at 8.0 s");
    expect(md).toContain("ms on the page's own clock");
    // and the ramp's own row says where it is, on that clock
    expect(md).toContain("from 0.0 s to 12.0 s of the page's clock");
  });
});
