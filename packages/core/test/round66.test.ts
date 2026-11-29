import { describe, expect, it } from 'vitest';
import { shaderKey } from '../src/debug/trace.ts';
import { animatedKeys, rampAt, rampsFromTrace, thinSeries } from '../src/replay/ramps.ts';

const VS = 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }';
const FS = 'precision mediump float; uniform float uProgress; void main(){ gl_FragColor = vec4(uProgress); }';
const prog = (id: number, fs = FS) => ({ id, shaders: [{ src: VS }, { src: fs }] });
const series = (f: (s: number) => number, n = 40): Array<[number, number]> => Array.from({ length: n }, (_, i) => [i * 1000, f(i)]);

describe('Round 66: uniform ramps from the live trace', () => {
  it('shaderKey ignores attach order and whitespace', () => {
    expect(shaderKey([VS, FS])).toBe(shaderKey([FS, `  ${VS.replace(/ /g, '   ')} `]));
    expect(shaderKey([VS, FS])).not.toBe(shaderKey([VS, FS.replace('uProgress', 'uShow')]));
  });
  it('thinSeries keeps both ends and the corners, drops points on a straight line', () => {
    const s = series((i) => (i < 20 ? i / 20 : 1));
    const t = thinSeries(s, 1e-3);
    expect(t[0]).toEqual(s[0]);
    expect(t[t.length - 1]).toEqual(s[s.length - 1]);
    expect(t.length).toBeLessThanOrEqual(4);
    expect(t.some(([ms]) => ms === 20_000)).toBe(true);
  });
  it('rampAt interpolates and holds both ends', () => {
    const r = { t: [-1000, 0, 1000], v: [0, 0.5, 1] };
    expect(rampAt(r, -5000)).toBe(0);
    expect(rampAt(r, 500)).toBeCloseTo(0.75);
    expect(rampAt(r, 9e9)).toBe(1);
  });
  it('finds the recorded moment on the trace clock and plays from it to the final value', () => {
    const key = shaderKey([VS, FS]);
    const u = {
      name: 'uProgress',
      fn: 'uniform1f',
      series: series((i) => Math.min(1, i / 30)),
      driver: { kind: 'animated' as const, min: 0, max: 1 },
      programKey: key,
      last: [1],
    };
    const r = rampsFromTrace([u], [prog(7)], (p, n) => (p === 7 && n === 'uProgress' ? 0.5 : undefined));
    expect(r.at).toBe(15_000);
    expect(r.ramps).toHaveLength(1);
    expect(r.ramps[0].program).toBe(7);
    expect(rampAt(r.ramps[0], 0)).toBeCloseTo(0.5);
    expect(rampAt(r.ramps[0], 60_000)).toBe(1);
  });
  it('leaves out a uniform whose trace ended before the recorded value, and clocks, constants and unmatched programs', () => {
    const key = shaderKey([VS, FS]);
    const short = {
      name: 'uProgress',
      fn: 'uniform1f',
      series: series((i) => i / 100, 10),
      driver: { kind: 'animated' as const, min: 0, max: 0.09 },
      programKey: key,
      last: [0.09],
    };
    expect(rampsFromTrace([short], [prog(1)], () => 0.6)).toMatchObject({ ramps: [], missed: 1 });
    const clock = { ...short, driver: { kind: 'clock' as const, perSecond: 1, r2: 1 } };
    expect(rampsFromTrace([clock], [prog(1)], () => 0.05).ramps).toHaveLength(0);
    const other = { ...short, programKey: 'nope' };
    expect(rampsFromTrace([other], [prog(1)], () => 0.05)).toMatchObject({ ramps: [], unmatched: 1 });
  });
  it('animatedKeys names the recorded program and uniform of a tween (uScrollAlpha is not a scroll input)', () => {
    const fs = FS.replace('uProgress', 'uScrollAlpha');
    const k = animatedKeys([{ name: 'uScrollAlpha', driver: { kind: 'animated', min: 0, max: 2 }, programKey: shaderKey([VS, fs]) }], [prog(3, fs)]);
    expect([...k]).toEqual(['3|uScrollAlpha']);
  });
});
