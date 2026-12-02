import { describe, expect, it } from 'vitest';
import { shaderKey } from '../src/debug/trace.ts';
import { costDrawSplit, rampsText } from '../src/extract/index.ts';
import { rampPlays, rampsFromTrace } from '../src/replay/ramps.ts';
import { type StandInInfo, standInKey } from '../src/replay/rebuild.ts';

const VS = 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }';
const FS = 'precision mediump float; uniform float uIntro; void main(){ gl_FragColor = vec4(uIntro); }';
const prog = (id: number) => ({ id, shaders: [{ src: VS }, { src: FS }] });
const series = (f: (i: number) => number, n: number): Array<[number, number]> => Array.from({ length: n }, (_, i) => [i * 1000, f(i)]);
const uIntro = (s: Array<[number, number]>) => ({
  name: 'uIntro',
  fn: 'uniform1f',
  series: s,
  driver: { kind: 'animated' as const, min: 0, max: 1 },
  programKey: shaderKey([VS, FS]),
  last: [s[s.length - 1][1]],
});

describe('Round 68: a ramp must have something to play', () => {
  it('rampPlays: at least 1 s past the recorded moment, from at least one sample after it', () => {
    expect(rampPlays([-21551, -1000, 0])).toBe(false);
    expect(rampPlays([-1000, 0, 500, 900])).toBe(false);
    expect(rampPlays([-1000, 0, 1000])).toBe(true);
    expect(rampPlays([-1000, 0, 500, 1000])).toBe(true);
    // Round 80: a thinned straight series keeps only its two ends, and the line between them is the measured motion
    expect(rampPlays([-10_000, 10_000])).toBe(true);
  });
  it("igloo --quick's uIntro, which ended at the recorded moment, is dropped and named, not played", () => {
    // the trace rises to 0.9974 on its last sample; the recording holds 1 (within the 2% tolerance)
    const r = rampsFromTrace([uIntro(series((i) => Math.min(0.9974, i / 22), 23))], [prog(39)], () => 1);
    expect(r.ramps).toEqual([]);
    expect(r.at).toBeNull();
    expect(r.endedNames).toEqual(['uIntro']);
  });
  it('a ramp with time left after the recorded moment still plays', () => {
    const r = rampsFromTrace([uIntro(series((i) => Math.min(1, i / 30), 40))], [prog(39)], () => 0.5);
    expect(r.ramps.length).toBe(1);
    expect(r.endedNames).toEqual([]);
  });
  it('left-out uniforms count their programs', () => {
    const r = rampsFromTrace([uIntro(series((i) => i / 100, 10))], [prog(1), prog(2)], () => 0.9);
    expect(r.missedNames).toEqual(['uIntro']);
    expect(r.missedPrograms).toBe(2);
  });
});

describe('Round 68: the timeline line in extract.md', () => {
  it('names programs for left-out uniforms and the ended ones', () => {
    const s = rampsText({
      played: 0,
      programs: 0,
      fromS: null,
      forS: 0,
      traceS: 22.6,
      leftOut: ['uProgress', 'uAlpha'],
      leftOutPrograms: 12,
      ended: ['uIntro'],
    });
    expect(s).toBe(
      'timeline: none, the kit holds the recorded frame (trace 22.6 s); left out: uProgress, uAlpha on 12 programs (try --trace-ms 180000); the trace ended at the recorded moment for uIntro',
    );
    expect(rampsText({ played: 28, programs: 16, fromS: 83.5, forS: 108.3, traceS: 191.8, leftOut: [] })).toBe(
      'timeline: 28 uniform ramps on 16 programs play 108.3 s from the recorded moment (83.5 s on a 191.8 s trace), then hold',
    );
  });
});

describe('Round 68: equal vertex counts sort by draws, then material', () => {
  const si = (material: number, start: number): StandInInfo => ({
    material,
    program: 'MeshStandardMaterial',
    mode: 4,
    instances: 0,
    vertices: 4940,
    standInVertices: 300,
    kept: [],
    dropped: [],
    buf: 1,
    draw: standInKey(material, 1, start, 4940),
  });
  const times = (s: StandInInfo, n: number) => Array.from({ length: n }, () => ({ ...s }));
  it('lusion.co: 44, 44, 4 whatever the recording order', () => {
    const list = [...times(si(5, 0), 4), ...times(si(6, 0), 44), ...times(si(8, 9880), 4), ...times(si(4, 0), 44), ...times(si(7, 4940), 4)];
    const s = costDrawSplit(list);
    expect(s?.top.map((t) => [t.draws, t.material])).toEqual([
      [44, 4],
      [44, 6],
      [4, 5],
    ]);
  });
});
