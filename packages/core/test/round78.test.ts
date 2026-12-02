import { describe, expect, it } from 'vitest';
import { shaderKey } from '../src/debug/trace.ts';
import { motionChannels, renderMotionChannelsMd } from '../src/replay/channels.ts';
import { detectFeedback } from '../src/replay/feedback.ts';
import { blendMatrix, isAffine, matrixAt, matrixChannelsFromFrames, matrixChannelsFromTrace, matrixKindOf } from '../src/replay/matrices.ts';
import { detectLoop, rampAt, rampsFromTrace } from '../src/replay/ramps.ts';
import type { PipelineDoc } from '../src/replay/rebuild.ts';
import { REBUILD_RUNNER } from '../src/replay/runner.ts';

// ---- matrices -----------------------------------------------------------------------------------------------------------

/** a rotation about Y, column-major, as GL stores it */
const rotY = (a: number): number[] => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
};
const trans = (x: number, y = 0, z = 0): number[] => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const proj = (f: number): number[] => [f, 0, 0, 0, 0, f, 0, 0, 0, 0, 1.01, 1, 0, 0, -0.1, 0];
const cols = (m: number[]): number[][] => [
  [m[0], m[1], m[2]],
  [m[4], m[5], m[6]],
  [m[8], m[9], m[10]],
];

const VS = 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }';
const FS = 'precision mediump float; uniform mat4 viewMatrix; void main(){ gl_FragColor = vec4(1.0); }';
const prog = (id: number) => ({ id, shaders: [{ src: VS }, { src: FS }] });

describe('Round 78: the matrix time tape', () => {
  it('names a matrix uniform by what it is', () => {
    expect(matrixKindOf('viewMatrix')).toBe('view');
    expect(matrixKindOf('projectionMatrix')).toBe('projection');
    expect(matrixKindOf('modelMatrix')).toBe('model');
    expect(matrixKindOf('normalMatrix')).toBe('normal');
    expect(matrixKindOf('u_viewProjection')).toBe('other');
  });
  it('blends two affine matrices as a rotation: no shear, columns stay length 1', () => {
    const m = blendMatrix(rotY(0), rotY(Math.PI / 2), 0.5, 16);
    const c = cols(m);
    expect(Math.hypot(...c[0])).toBeCloseTo(1, 6);
    expect(Math.hypot(...c[2])).toBeCloseTo(1, 6);
    expect(c[0][0] * c[2][0] + c[0][1] * c[2][1] + c[0][2] * c[2][2]).toBeCloseTo(0, 6);
    expect(isAffine(m)).toBe(true);
    // half of 90 degrees about Y is 45
    expect(m[0]).toBeCloseTo(Math.cos(Math.PI / 4), 6);
    expect(m[2]).toBeCloseTo(-Math.sin(Math.PI / 4), 6);
  });
  it('plays the recorded matrix at the recorded moment, and moves after it', () => {
    const rec = rotY(0.5);
    const ch = { t: [0, 750], m: [rotY(0.5), rotY(1.0)], corr: rotY(0), n: 16 as const };
    expect(matrixAt(ch, 0)).toEqual(rec);
    expect(matrixAt(ch, 750)).toEqual(rotY(1.0));
    const mid = matrixAt(ch, 375) as number[];
    expect(mid[0]).toBeCloseTo(Math.cos(0.75), 6);
    // the correction keeps the scored frame fixed even when the nearest trace sample is a little off
    const corr = blendMatrix(rotY(0), rec, 0, 16);
    expect(matrixAt({ ...ch, corr }, 0)).toEqual(rec);
  });
  it('reads a matrix series from the trace, anchored at the recorded matrix', () => {
    const key = shaderKey([VS, FS]);
    const seriesM: Array<[number, number[]]> = Array.from({ length: 21 }, (_, i) => [i * 150, rotY(i * 0.1)]);
    const u = { name: 'viewMatrix', fn: 'uniformMatrix4fv', programKey: key, seriesM };
    const r = matrixChannelsFromTrace([u], [prog(7)], (p, n) => (p === 7 && n === 'viewMatrix' ? [{ m: rotY(0.5), cam: 2 }] : []));
    expect(r.at).toBe(750);
    expect(r.channels).toHaveLength(1);
    const ch = r.channels[0];
    expect(ch).toMatchObject({ program: 7, uniform: 'viewMatrix', kind: 'view', n: 16, src: 'measured', k: 0, cam: 2 });
    expect(ch.t[0]).toBe(0);
    expect(ch.t[ch.t.length - 1]).toBe(2250);
    expect(ch.fit).toBeGreaterThan(0.99);
    // the scored frame is exactly the recorded matrix, and the camera keeps turning
    expect(matrixAt(ch, 0)?.map((x) => Math.round(x * 1e6) / 1e6)).toEqual(rotY(0.5).map((x) => Math.round(x * 1e6) / 1e6));
    expect(ch.t.some((x) => x > 1000)).toBe(true);
  });
  it('leaves out a uniform whose matrices the trace cannot tell apart, and one that stops at the recorded moment', () => {
    const key = shaderKey([VS, FS]);
    const jumpy: Array<[number, number[]]> = Array.from({ length: 10 }, (_, i) => [i * 150, i % 2 ? trans(1) : trans(-3)]);
    const ambiguous = matrixChannelsFromTrace([{ name: 'modelMatrix', fn: 'uniformMatrix4fv', programKey: key, seriesM: jumpy }], [prog(3)], () => [
      { m: trans(1), k: 0 },
      { m: trans(-3), k: 1 },
    ]);
    expect(ambiguous.channels).toHaveLength(0);
    expect(ambiguous.ambiguous).toEqual(['modelMatrix']);
    // the series reaches the recorded value and stops there: nothing after the recorded moment to play
    const ended = matrixChannelsFromTrace(
      [
        {
          name: 'viewMatrix',
          fn: 'uniformMatrix4fv',
          programKey: key,
          seriesM: [
            [0, rotY(0)],
            [150, rotY(0.5)],
            [300, rotY(1)],
          ],
        },
      ],
      [prog(3)],
      () => [{ m: rotY(1), cam: 0 }],
    );
    expect(ended.channels).toHaveLength(0);
    expect(ended.ended).toEqual(['viewMatrix']);
  });
  it('records the recording’s own timed frames as a matrix tape (a motion loop)', () => {
    const frames = [{ steps: [{ op: 'draw', material: 0, camera: 0, model: trans(0) }] }, { steps: [{ op: 'draw', material: 0, camera: 1, model: trans(1) }] }];
    const cameras = [
      { view: rotY(0), projection: proj(1) },
      { view: rotY(0.2), projection: proj(1) },
    ];
    const ch = matrixChannelsFromFrames(frames, cameras, [48, 48], (mi) => (mi === 0 ? 5 : undefined));
    const view = ch.find((c) => c.uniform === 'viewMatrix');
    const model = ch.find((c) => c.uniform === 'modelMatrix');
    expect(view).toBeTruthy();
    expect(view?.program).toBe(5);
    expect(view?.src).toBe('captured');
    expect(view?.t).toEqual([-48, 0]);
    expect(model?.k).toBe(0);
    expect(ch.some((c) => c.uniform === 'projectionMatrix')).toBe(false); // it never moved
  });
});

// ---- ramps that loop ----------------------------------------------------------------------------------------------------

const sine = (period: number, ms: number, n: number): { t: number[]; v: number[] } => ({
  t: Array.from({ length: n }, (_, i) => i * ms),
  v: Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * (i * ms)) / period)),
});

describe('Round 78: ramp loop detection', () => {
  it('measures the period of a repeating series', () => {
    const s = sine(2000, 150, 41); // 6 s, three cycles
    const l = detectLoop(s.t, s.v);
    expect(l).toBeTruthy();
    expect(l?.period).toBeGreaterThan(1800);
    expect(l?.period).toBeLessThan(2200);
    expect(l?.r).toBeGreaterThan(0.95);
  });
  it('does not call a one-way ramp a loop', () => {
    const t = Array.from({ length: 30 }, (_, i) => i * 150);
    const v = t.map((x) => Math.min(1, x / 3000));
    expect(detectLoop(t, v)).toBeNull();
  });
  it('plays a looping ramp round and round instead of holding its last value', () => {
    const s = sine(2000, 150, 41);
    const last = s.t[s.t.length - 1];
    const held = rampAt({ t: s.t, v: s.v }, last + 500);
    const looped = rampAt({ t: s.t, v: s.v, lp: 1950 }, last + 500);
    expect(Math.abs(looped - held)).toBeGreaterThan(0.5);
    // one measured period later wraps onto the same samples the series had a period earlier
    expect(rampAt({ t: s.t, v: s.v, lp: 2000 }, last + 2000)).toBeCloseTo(rampAt({ t: s.t, v: s.v }, last - 2000), 6);
  });
  it('marks the ramps it measured as looping, with the period', () => {
    const key = shaderKey([VS, FS]);
    const s = sine(2000, 150, 41).t.map((ms) => [ms, Math.sin((2 * Math.PI * ms) / 2000) + 1] as [number, number]);
    const u = {
      name: 'uPulse',
      fn: 'uniform1f',
      series: s,
      driver: { kind: 'animated' as const, min: 0, max: 2 },
      programKey: key,
      last: [1],
    };
    const r = rampsFromTrace([u], [prog(9)], (p, n) => (p === 9 && n === 'uPulse' ? Math.sin(0) + 1 : undefined));
    expect(r.ramps).toHaveLength(1);
    expect(r.loops?.[0]?.uniform).toBe('uPulse');
    expect(r.ramps[0].lp).toBeGreaterThan(1500);
  });
});

// ---- feedback loops -----------------------------------------------------------------------------------------------------

const fbPipeline = (frames: Array<{ target: number; tex: number }>) => ({
  frames: frames.map((f) => ({
    steps: [
      {
        op: 'draw',
        material: 0,
        pass: 12,
        target: f.target,
        uniforms: { u_paint: { tex: f.tex, kind: '2d' }, u_amount: f.target },
      },
    ],
  })),
  materials: [{ program: 31, uniforms: { u_paint: { tex: frames[frames.length - 1].tex, kind: '2d' } } }],
  resources: {
    framebuffers: [
      { id: 1, atts: [{ a: 0x8ce0, tex: 11 }] },
      { id: 2, atts: [{ a: 0x8ce0, tex: 12 }] },
    ],
  },
});

describe('Round 78: feedback loops read from the recording', () => {
  it('finds a pass that reads the image it writes (a paint in one framebuffer)', () => {
    const r = detectFeedback(fbPipeline([{ target: 1, tex: 11 }]));
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ pass: 12, material: 0, program: 31, target: 1, mode: 'self', pair: null });
    expect(r[0].reads).toEqual([11]);
  });
  it('finds a ping-pong pair from the two frames the recording keeps for it', () => {
    const r = detectFeedback(
      fbPipeline([
        { target: 2, tex: 11 },
        { target: 1, tex: 12 },
      ]),
    );
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ pass: 12, mode: 'pingpong', target: 1, pair: 2 });
    expect(r[0].reads.sort()).toEqual([11, 12]);
    expect(r[0].moved).toBeGreaterThan(0);
  });
  it('leaves a pass that only reads another image alone', () => {
    const r = detectFeedback({
      frames: [
        { steps: [{ op: 'draw', material: 0, pass: 3, target: 1, uniforms: { u_image: { tex: 12, kind: '2d' } } }] },
        { steps: [{ op: 'draw', material: 0, pass: 3, target: 1, uniforms: { u_image: { tex: 12, kind: '2d' } } }] },
      ],
      materials: [{ program: 4, uniforms: { u_image: { tex: 12, kind: '2d' } } }],
      resources: { framebuffers: [{ id: 1, atts: [{ a: 0x8ce0, tex: 11 }] }] },
    });
    expect(r).toEqual([]);
  });
});

// ---- report/motion.md ---------------------------------------------------------------------------------------------------

const doc = (over: Partial<PipelineDoc> = {}): PipelineDoc =>
  ({
    version: 1,
    glVersion: 2,
    url: 'https://example.test',
    at: '2026-12-02T00:00:00Z',
    data: 'data.bin',
    canvas: { x: 0, y: 0, w: 1440, h: 900, cssW: 1440, cssH: 900 },
    attrs: {},
    extensions: [],
    resources: { textures: [], renderbuffers: [], samplers: [], framebuffers: [], buffers: [] },
    materials: [
      {
        id: 0,
        program: 5,
        name: 'program #5',
        vertex: 'v.vert',
        fragment: 'f.frag',
        state: {} as never,
        uniforms: { uAlpha: 1, uGlow: 0.5 },
        builtins: [],
      },
    ],
    cameras: [{ id: 0, view: rotY(0), projection: proj(1), orthographic: false, draws: 1 }],
    passes: [],
    frames: [
      { steps: [{ op: 'draw', material: 0, camera: 0, uniforms: { uAlpha: 0.25, uGlow: 0.5 }, pass: 0 } as never] },
      { steps: [{ op: 'draw', material: 0, camera: 0, uniforms: { uAlpha: 1, uGlow: 0.5 }, pass: 0 } as never] },
    ],
    clocks: [{ program: 5, uniform: 'uTime', base: 0, rate: 0.001 }],
    ramps: [{ program: 5, uniform: 'uGlow', t: [0, 1000], v: [0.5, 1], lp: 800 }],
    inputs: [],
    viewport: { w: 1440, h: 900 },
    toneMappingExposure: null,
    labels: {},
    ...over,
  }) as unknown as PipelineDoc;

describe('Round 78: report/motion.md', () => {
  it('lists every held value by name with its source, and does not call a covered value held', () => {
    const ch = motionChannels(doc(), { site: 'https://example.test', target: 'next' });
    const names = ch.held.map((h) => h.name);
    expect(names).toContain('uAlpha');
    expect(names).not.toContain('uGlow'); // a ramp moves it
    expect(names).not.toContain('uTime'); // a clock moves it
    expect(ch.held.find((h) => h.name === 'uAlpha')?.source).toBe('captured');
    expect(ch.counts.held).toBe(1);
    const md = renderMotionChannelsMd(ch);
    expect(md).toContain('# Motion: what the kit moves and what it holds');
    expect(md).toContain('Held at the scored frame (1)');
    expect(md).toContain('`uAlpha`');
    expect(md).toContain('captured');
    expect(md).toContain('## Looping ramps (1)');
    expect(md).toContain('800 ms');
    expect(md).toContain('## Live feedback (0)');
    expect(md).toContain('## Matrix time tape (0)');
  });
  it('names the matrix channels, the feedback passes and the held camera', () => {
    const ch = motionChannels(
      doc({
        matrixTape: [
          { program: 5, uniform: 'viewMatrix', kind: 'view', k: 0, n: 16, t: [0, 1000], m: [rotY(0), rotY(0.1)], corr: rotY(0), src: 'measured', fit: 1 },
        ],
        feedback: [{ pass: 0, material: 0, program: 5, target: 1, pair: 2, reads: [11, 12], mode: 'pingpong', moved: 3 }],
      }),
    );
    expect(ch.matrices).toHaveLength(1);
    expect(ch.feedback[0].detail).toContain('ping-pong between framebuffers 2 and 1');
    const md = renderMotionChannelsMd(ch);
    expect(md).toContain('## Matrix time tape (1)');
    expect(md).toContain('`viewMatrix`');
    expect(md).toContain('## Live feedback (1)');
  });
  it('reports a loop mode as playing its frames, not as holding them', () => {
    const ch = motionChannels(doc({ loop: { n: 2, ms: [16, 16], closed: true } }));
    expect(ch.held).toHaveLength(0);
  });
});

// ---- the runner ---------------------------------------------------------------------------------------------------------

describe('Round 78: the runner plays the tape and the loop', () => {
  it('carries the matrix runtime and applies the tape to cameras and draws', () => {
    expect(REBUILD_RUNNER).toContain('function mtMul(');
    expect(REBUILD_RUNNER).toContain('function mtAt(');
    expect(REBUILD_RUNNER).toContain('const applyMatrixTape = (step, obj, U, dirtySet)');
    expect(REBUILD_RUNNER).toContain('if (animate) applyMatrixTape(step, obj, U, dirty[mi]);');
    expect(REBUILD_RUNNER).toContain('cam.matrixWorldInverse.fromArray(v)');
  });
  it('wraps a looping ramp at its period', () => {
    // Round 80: the wrap lives in rampPose, shared by the scalar and the vector ramp
    expect(REBUILD_RUNNER).toContain('const rampPose = (t, msIn, lp)');
    expect(REBUILD_RUNNER).toContain('if (lp && lp > 0 && ms > t[t.length - 1])');
    expect(REBUILD_RUNNER).toContain('const rampAtVec = (r, msIn)');
  });
  it('drives a feedback pass from the live pointer, and keeps the recorded values until it moves', () => {
    expect(REBUILD_RUNNER).toContain('const feedbackPasses = new Set((p.feedback || []).map((f) => f.pass));');
    expect(REBUILD_RUNNER).toContain('let pointerMoved = false;');
    expect(REBUILD_RUNNER).toContain('feedbackPasses.has(step.pass) && pointerMoved && tape');
    // the tape is not replayed for a live feedback pass
    expect(REBUILD_RUNNER).toContain('if (tape && !feedbackPasses.has(step.pass) && step.frame >= RF');
  });
  it('leaves a matrix the tape carries to the tape', () => {
    expect(REBUILD_RUNNER).toContain('const covered = tapeCover.get(L.program);');
    expect(REBUILD_RUNNER).toContain('const mv = (name) => (covered && covered.has(name) ? [] : L.items.filter((x) => x.name === name));');
  });
});
