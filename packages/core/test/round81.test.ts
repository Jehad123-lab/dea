// Round 81: the per-draw time tape.
//
// lusion.co's hero drift lives in uniforms the site sets once per draw of a program (`u_selfPositionRadius`, `u_selfRotation`,
// `u_nearRotationList`, …): one value per object. The trace used to keep one series per (program, uniform), so its samples
// swept through every object in turn; writing that series back over all the objects collapsed the hero into shards, and the
// kit held the scored frame instead (278 of 278 moved cells `held` in `idle`). The trace now measures each draw ordinal's own
// value; these tests pin the parts that can be measured without a browser: the recording's shape, the matching of a recorded
// draw to the series it belongs to, playback by draw ordinal, and every guard around it.

import { describe, expect, it } from 'vitest';
import { shaderKey, type UniformTrace } from '../src/debug/trace.ts';
import { motionChannels } from '../src/replay/channels.ts';
import { matrixAt } from '../src/replay/matrices.ts';
import { perDrawAt, perDrawMatricesFromTrace, perDrawRampsFromTrace, rampsFromTrace } from '../src/replay/ramps.ts';
import { REBUILD_RUNNER } from '../src/replay/runner.ts';

const VS = 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }';
const FS = 'precision mediump float; uniform vec4 uSelf; void main(){ gl_FragColor = uSelf; }';
const prog = (id: number) => ({ id, shaders: [{ src: VS }, { src: FS }] });
const key = shaderKey([VS, FS]);

/** a series for one object: `base` at t = 0 and `rate` per 500 ms along x, 41 samples (20 s) */
const series = (base: number[], rate = 0.1, n = 41): Array<[number, number[]]> =>
  Array.from({ length: n }, (_, i) => [i * 500, [base[0] + i * rate, ...base.slice(1)]] as [number, number[]]);

/** the trace's own shape: one measured series per object, followed by value (not by draw ordinal: lusion sorts its draws) */
const pd = (name: string, tracks: Array<Array<[number, number[]]>>, fn = 'uniform4f'): Partial<UniformTrace> => ({
  name,
  fn,
  tracks: tracks.map((s) => ({ s })),
  series: tracks[0].map(([ms, v]) => [ms, v[0]] as [number, number]),
  driver: { kind: 'animated', min: 0, max: 9 },
  programKey: key,
});

describe('Round 81: per-draw series (one value per object)', () => {
  it('matches every recorded draw to the object whose value it comes nearest, and anchors it on the recorded value', () => {
    // object A sits at x = 2 at the recorded moment, object B at x = 7
    const u = pd('uSelf', [series([0, 1, 2, 1]), series([5, 1, 2, 1])]);
    const rec = (program: number, uniform: string) =>
      program === 7 && uniform === 'uSelf'
        ? [
            { o: 0, v: [2, 1, 2, 1] },
            { o: 1, v: [7, 1, 2, 1] },
          ]
        : undefined;
    const r = perDrawRampsFromTrace([u] as UniformTrace[], [prog(7)], rec, 10_000);
    expect(r.perDraw).toHaveLength(1);
    expect(r.perDraw[0].k).toBe(4);
    expect(r.perDraw[0].draws.map((d) => d.o)).toEqual([0, 1]);
    expect(r.draws).toBe(2);
    // the scored frame is exactly the recorded value: nothing has moved yet
    expect(perDrawAt(r.perDraw[0], 0, 0)).toEqual([2, 1, 2, 1]);
    expect(perDrawAt(r.perDraw[0], 1, 0)).toEqual([7, 1, 2, 1]);
    // and five seconds later each object has drifted with its own measured rate
    expect(perDrawAt(r.perDraw[0], 0, 5000)).toEqual([3, 1, 2, 1]);
    expect(perDrawAt(r.perDraw[0], 1, 5000)).toEqual([8, 1, 2, 1]);
  });

  it('pairs by value, not by ordinal: a scene that reorders its objects still moves each one correctly', () => {
    // the trace drew B first and A second; the recording drew A first
    const u = pd('uSelf', [series([5, 1, 2, 1]), series([0, 1, 2, 1])]);
    const rec = () => [
      { o: 0, v: [2, 1, 2, 1] },
      { o: 1, v: [7, 1, 2, 1] },
    ];
    const r = perDrawRampsFromTrace([u] as UniformTrace[], [prog(7)], rec, 10_000);
    expect(perDrawAt(r.perDraw[0], 0, 0)).toEqual([2, 1, 2, 1]);
    expect(perDrawAt(r.perDraw[0], 1, 5000)).toEqual([8, 1, 2, 1]);
  });

  it('plays a scalar per-draw uniform too, one number per draw', () => {
    const u = pd('uAlpha', [series([0], 0.05), series([0.5], 0.05)], 'uniform1f');
    const r = perDrawRampsFromTrace(
      [u] as UniformTrace[],
      [prog(3)],
      () => [
        { o: 0, v: [1] },
        { o: 1, v: [1.5] },
      ],
      10_000,
    );
    expect(r.perDraw).toHaveLength(1);
    expect(r.perDraw[0].k).toBe(1);
    expect(perDrawAt(r.perDraw[0], 0, 0)).toEqual([1]);
    expect(perDrawAt(r.perDraw[0], 1, 1000)).toEqual([1.6]);
  });

  it('returns null for a draw ordinal the trace never saw, so it keeps the recorded value', () => {
    const u = pd('uSelf', [series([0, 1, 2, 1]), series([5, 1, 2, 1])]);
    const r = perDrawRampsFromTrace(
      [u] as UniformTrace[],
      [prog(7)],
      () => [
        { o: 0, v: [2, 1, 2, 1] },
        { o: 1, v: [7, 1, 2, 1] },
        // the kit draws a third object the trace did not see
        { o: 2, v: [9, 1, 2, 1] },
      ],
      10_000,
    );
    expect(r.perDraw[0].draws.map((d) => d.o)).toEqual([0, 1]);
    expect(perDrawAt(r.perDraw[0], 2, 0)).toBeNull();
  });

  it('leaves a uniform out when fewer than two draws match, and never invents a value', () => {
    const u = pd('uSelf', [series([0, 1, 2, 1]), series([5, 1, 2, 1])]);
    const r = perDrawRampsFromTrace(
      [u] as UniformTrace[],
      [prog(7)],
      // the recording holds values nowhere near either object (another scene, another moment)
      () => [
        { o: 0, v: [40, 40, 40, 1] },
        { o: 1, v: [50, 40, 40, 1] },
      ],
      10_000,
    );
    expect(r.perDraw).toHaveLength(0);
    expect(r.leftOut).toContain('uSelf');
  });

  it('drops a series that ends at the recorded moment: nothing after it to play', () => {
    const ends = series([0, 1, 2, 1]).map(([ms, v]) => [ms - 10_000, v] as [number, number[]]);
    const u = pd('uSelf', [ends, ends.map(([ms, v]) => [ms, [v[0] + 5, 1, 2, 1]] as [number, number[]])]);
    const r = perDrawRampsFromTrace(
      [u] as UniformTrace[],
      [prog(7)],
      () => [
        { o: 0, v: [0, 1, 2, 1] },
        { o: 1, v: [5, 1, 2, 1] },
      ],
      10_000,
    );
    expect(r.perDraw).toHaveLength(0);
  });

  it('estimates the recorded moment itself when no ramp supplied one', () => {
    const u = pd('uSelf', [series([0, 1, 2, 1]), series([5, 1, 2, 1])]);
    const r = perDrawRampsFromTrace(
      [u] as UniformTrace[],
      [prog(7)],
      () => [
        { o: 0, v: [2, 1, 2, 1] },
        { o: 1, v: [7, 1, 2, 1] },
      ],
      null,
    );
    expect(r.at).toBe(10_000);
    expect(perDrawAt(r.perDraw[0], 0, 0)).toEqual([2, 1, 2, 1]);
  });

  it('never turns a matrix into a per-draw float channel (the matrix tape carries those)', () => {
    const u = pd('modelMatrix', [series(Array(16).fill(0), 0.001), series(Array(16).fill(1), 0.001)], 'uniformMatrix4fv');
    const r = perDrawRampsFromTrace(
      [u] as UniformTrace[],
      [prog(7)],
      () => [
        { o: 0, v: Array(16).fill(10) },
        { o: 1, v: Array(16).fill(20) },
      ],
      10_000,
    );
    expect(r.perDraw).toHaveLength(0);
  });

  it('keeps a 92-float neighbour list inside its point budget, both ends and only measured samples', () => {
    const list = (base: number) => (i: number) => Array.from({ length: 92 }, (_, c) => base + i * 0.01 + c);
    const draws = Array.from({ length: 22 }, (_, o) => ({
      o,
      s: Array.from({ length: 41 }, (_, i) => [i * 500, list(o * 10)(i)] as [number, number[]]),
    }));
    const u = pd(
      'u_nearRotationList',
      draws.map((d) => d.s),
      'uniform4fv',
    );
    const rec = () => Array.from({ length: 22 }, (_, o) => ({ o, v: list(o * 10)(20) }));
    const r = perDrawRampsFromTrace([u] as UniformTrace[], [prog(7)], rec, 10_000);
    expect(r.perDraw).toHaveLength(1);
    expect(r.perDraw[0].draws).toHaveLength(22);
    for (const d of r.perDraw[0].draws) {
      expect(d.t[0]).toBe(0);
      expect(d.t[d.t.length - 1]).toBe(10_000);
      expect(d.t.length).toBeLessThanOrEqual(48);
      expect(d.vv.every((v) => v.length === 92)).toBe(true);
    }
    // the whole channel fits in the pipeline: about 20k numbers, not 22 x 41 x 92
    expect(JSON.stringify(r.perDraw).length).toBeLessThan(600_000);
  });

  it('a uniform set once per draw is not also played as one series over the program', () => {
    const u = pd('u_selfPositionRadius', [series([0, 1, 2, 1]), series([5, 1, 2, 1])]);
    const r = rampsFromTrace(
      [u as UniformTrace],
      [prog(7)],
      () => 2,
      () => [2, 1, 2, 1],
    );
    expect(r.ramps).toHaveLength(0);
  });
});

describe('Round 81: per-draw matrices (where the hero sits on screen)', () => {
  /** a model matrix for an object at (x, y, z), unrotated */
  const at = (x: number, y: number, z: number): number[] => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const matTrack = (x0: number, y: number, z: number, rate = 0.1, n = 41) =>
    Array.from({ length: n }, (_, i) => [i * 500, at(x0 + i * rate, y, z)] as [number, number[]]);

  it('gives every recorded draw its own matrix series, anchored so the scored frame is exact', () => {
    const u = {
      name: 'modelMatrix',
      fn: 'uniformMatrix4fv',
      tracks: [matTrack(0, 1, 1), matTrack(5, 2, 2)].map((s) => ({ s })),
      programKey: key,
    };
    const rec = (program: number, uniform: string) =>
      program === 7 && uniform === 'modelMatrix'
        ? [
            { o: 0, m: at(2, 1, 1) },
            { o: 1, m: at(7, 2, 2) },
          ]
        : undefined;
    const r = perDrawMatricesFromTrace([u] as UniformTrace[], [prog(7)], rec, 10_000);
    expect(r.channels).toHaveLength(2);
    expect(r.channels.map((c) => c.k).sort((a, b) => a - b)).toEqual([0, 1]);
    expect(r.channels.every((c) => c.pk === true && c.kind === 'model' && c.n === 16)).toBe(true);
    // at the recorded moment the tape is exactly the recorded matrix
    const c0 = r.channels.find((c) => c.k === 0) as NonNullable<ReturnType<typeof r.channels.find>>;
    expect(matrixAt(c0, 0)?.slice(12, 15)).toEqual([2, 1, 1]);
    // five seconds later the object has moved 1.0 along x: 0.01 per 500 ms
    expect(matrixAt(c0, 5000)?.slice(12, 15)).toEqual([3, 1, 1]);
  });

  it('pairs by position, not by ordinal, and leaves a draw with no match alone', () => {
    const u = {
      name: 'modelMatrix',
      fn: 'uniformMatrix4fv',
      tracks: [matTrack(5, 2, 2), matTrack(0, 1, 1)].map((s) => ({ s })),
      programKey: key,
    };
    const rec = () => [
      { o: 0, m: at(2, 1, 1) },
      { o: 1, m: at(7, 2, 2) },
      { o: 2, m: at(40, 40, 40) },
    ];
    const r = perDrawMatricesFromTrace([u] as UniformTrace[], [prog(7)], rec, 10_000);
    expect(r.channels.map((c) => c.k).sort((a, b) => a - b)).toEqual([0, 1]);
  });

  it('is a matrix channel only: a float per-draw tape never carries a matrix', () => {
    const u = pd('uSelf', [series([0, 1, 2, 1]), series([5, 1, 2, 1])]);
    const r = perDrawRampsFromTrace([{ ...u, fn: 'uniformMatrix4fv' }] as UniformTrace[], [prog(7)], () => undefined, 10_000);
    expect(r.perDraw).toHaveLength(0);
  });
});

describe('Round 81: the runner plays per-draw channels only where they belong', () => {
  it('installs no template expression and applies the tape inside the animate guard, never on a feedback pass', () => {
    expect(REBUILD_RUNNER).not.toMatch(/\$\{/);
    expect(REBUILD_RUNNER).toMatch(/if \(animate && perDraw\.length && step\._pord != null && !feedbackPasses\.has\(step\.pass\)\)/);
    expect(REBUILD_RUNNER).toMatch(/const perDrawAt = \(c, o, msIn\) => \{/);
    // the ordinal is per program, so another program's draws in between do not shift it
    expect(REBUILD_RUNNER).toMatch(/s\._pord = o;/);
    expect(REBUILD_RUNNER).toMatch(/if \(!d\) return null;/);
    // a per-draw matrix channel is numbered inside its program, so another program's draws in between do not shift it
    expect(REBUILD_RUNNER).toMatch(/ch\.pk \? ch\.k !== step\._pord : ch\.k !== step\._ord/);
  });
});

describe('Round 81: the motion report names the per-draw channels, so nothing covered is hidden', () => {
  const doc = (): Parameters<typeof motionChannels>[0] =>
    ({
      version: 1,
      glVersion: 2,
      url: 'https://example.test',
      at: '2026-12-02T00:00:00Z',
      data: 'data.bin',
      canvas: { w: 1440, h: 900, cssW: 1440, cssH: 900 },
      attrs: {},
      extensions: [],
      resources: { textures: [], renderbuffers: [], samplers: [], framebuffers: [], buffers: [] },
      materials: [{ id: 0, program: 7, name: 'program #7', vertex: 'v', fragment: 'f', state: {}, uniforms: {}, builtins: [] }],
      cameras: [],
      passes: [],
      inputs: [],
      // two frames whose draw 0 carries a different uSelf: a value nothing else moves
      frames: [
        {
          steps: [
            { op: 'draw', material: 0, target: 0, uniforms: { uSelf: [1, 1, 2, 1] } },
            { op: 'draw', material: 0, target: 0, uniforms: { uSelf: [5, 1, 2, 1] } },
          ],
        },
        {
          steps: [
            { op: 'draw', material: 0, target: 0, uniforms: { uSelf: [2, 1, 2, 1] } },
            { op: 'draw', material: 0, target: 0, uniforms: { uSelf: [7, 1, 2, 1] } },
          ],
        },
      ],
    }) as unknown as Parameters<typeof motionChannels>[0];

  it('lists the uniform as held until a per-draw channel covers it', () => {
    const before = motionChannels(doc());
    expect(before.held.some((h) => h.name === 'uSelf')).toBe(true);
    expect(before.perDraw).toHaveLength(0);

    const withTape = doc();
    withTape.perDraw = [
      {
        program: 7,
        uniform: 'uSelf',
        k: 4,
        draws: [
          {
            o: 0,
            t: [0, 1000],
            vv: [
              [2, 1, 2, 1],
              [3, 1, 2, 1],
            ],
          },
          {
            o: 1,
            t: [0, 1000],
            vv: [
              [7, 1, 2, 1],
              [8, 1, 2, 1],
            ],
          },
        ],
      },
    ];
    const after = motionChannels(withTape);
    expect(after.held.some((h) => h.name === 'uSelf')).toBe(false);
    expect(after.perDraw.map((c) => c.name)).toEqual(['uSelf']);
    expect(after.counts.perDraw).toBe(1);
  });
});
