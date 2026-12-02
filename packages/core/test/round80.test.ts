// Round 80: the kit keeps moving.
//
// Two measurements were wrong on lusion.co and neither was the site's fault:
//  - `idle` read 0% kit motion because the kit's only moving values were scalars: the hero's drift lives in vec4 uniforms
//    (a shape's position and its rotation, its neighbours' positions) and the trace recorded just their first component.
//  - `pointer` and `scroll` read 5% because the comparison re-applied the viewport at every mode start, which re-inits
//    lusion.co's renderer and blanks its canvas for the whole mode.
// These tests pin the parts that can be measured without a browser: the vector ramp (a measured series, played and
// written back), and the grid's refusal to read a pair as "held" when the two sides are not on the same part of the page.

import { describe, expect, it } from 'vitest';
import { shaderKey } from '../src/debug/trace.ts';
import { scoreGridSequence } from '../src/replay/grid.ts';
import { inputScript, scriptInputs } from '../src/replay/inputscript.ts';
import { rampAt, rampAtVec, rampsFromTrace, thinSeriesVec } from '../src/replay/ramps.ts';

const VS = 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }';
const FS = 'precision mediump float; uniform vec4 uSelf; void main(){ gl_FragColor = uSelf; }';
const prog = (id: number) => ({ id, shaders: [{ src: VS }, { src: FS }] });
const key = shaderKey([VS, FS]);

/** A vec4 that drifts along x, sampled every 500 ms from t = 0 to 20 s. */
const drift = (n = 41): Array<[number, number[]]> => Array.from({ length: n }, (_, i) => [i * 500, [i * 0.1, 1, 2, 1]] as [number, number[]]);

const vec = (seriesV: Array<[number, number[]]>, last: number[]) => ({
  name: 'uSelf',
  fn: 'uniform4f',
  series: seriesV.map(([ms, v]) => [ms, v[0]] as [number, number]),
  seriesV,
  driver: { kind: 'animated' as const, min: 0, max: 4 },
  programKey: key,
  last,
});

describe('Round 80: vector ramps (the site’s vec4 drift, played forward)', () => {
  it('thinSeriesVec keeps both ends and the corner of a drifting vec4', () => {
    const s = drift(21);
    const t = thinSeriesVec(s, 1e-3);
    expect(t[0]).toEqual(s[0]);
    expect(t[t.length - 1]).toEqual(s[s.length - 1]);
    expect(t.length).toBeLessThan(s.length);
  });

  it('rampAtVec interpolates component by component and holds both ends', () => {
    const r = {
      t: [-1000, 0, 1000],
      vv: [
        [0, 0, 0, 1],
        [1, 2, 3, 1],
        [2, 4, 6, 1],
      ],
    };
    expect(rampAtVec(r, -5000)).toEqual([0, 0, 0, 1]);
    expect(rampAtVec(r, 500)).toEqual([1.5, 3, 4.5, 1]);
    expect(rampAtVec(r, 9e9)).toEqual([2, 4, 6, 1]);
  });

  it('finds the recorded vector on the trace clock and plays the samples after it', () => {
    const u = vec(drift(), [2, 1, 2, 1]);
    const r = rampsFromTrace(
      [u],
      [prog(7)],
      () => undefined,
      (p, n) => (p === 7 && n === 'uSelf' ? [2, 1, 2, 1] : undefined),
    );
    expect(r.ramps).toHaveLength(1);
    expect(r.vectors).toBe(1);
    const ramp = r.ramps[0];
    expect(ramp.k).toBe(4);
    expect(ramp.v).toEqual([]);
    expect(r.at).toBe(10_000);
    // the recorded moment is exactly on the anchor, so nothing has moved yet
    expect(rampAtVec(ramp, 0)).toEqual([2, 1, 2, 1]);
    // and ten seconds later it is where the trace saw it: 0.1 per 500 ms
    expect(rampAtVec(ramp, 10_000)).toEqual([4, 1, 2, 1]);
    // a scalar ramp of the same series is not a number: its own reader gets the first component
    expect(rampAt(ramp, 10_000)).toBe(0);
  });

  it('leaves a vector out when the recording cannot be matched, or is a different length', () => {
    const u = vec(drift(), [99, 1, 2, 1]);
    // an anchor 1.0 away from the first sample and far from every other: the trace ended before the recorded moment
    expect(
      rampsFromTrace(
        [u],
        [prog(1)],
        () => undefined,
        () => [9, 1, 2, 1],
      ).ramps,
    ).toHaveLength(0);
    // an anchor that lands on a sample inside the series plays from it
    expect(
      rampsFromTrace(
        [u],
        [prog(1)],
        () => undefined,
        () => [1.02, 1, 2, 1],
      ).ramps,
    ).toHaveLength(1);
    // a vector of a different length is never written over the recorded one
    expect(
      rampsFromTrace(
        [vec(drift(), [0, 1, 2, 1])],
        [prog(1)],
        () => undefined,
        () => [0, 1],
      ).ramps,
    ).toHaveLength(0);
    // no whole-vector reader at all: a vector is never played from its first component
    expect(rampsFromTrace([vec(drift(), [2, 1, 2, 1])], [prog(1)], () => 2).ramps).toHaveLength(0);
  });

  it('needs something to play: a series that ends at the recorded moment is dropped, not pinned', () => {
    const ends = drift(21).map(([ms, v]) => [ms - 10_000, v] as [number, number[]]);
    const r = rampsFromTrace(
      [vec(ends, [2, 1, 2, 1])],
      [prog(1)],
      () => undefined,
      () => [2, 1, 2, 1],
    );
    expect(r.ramps).toHaveLength(0);
    expect(r.endedNames).toContain('uSelf');
  });

  it('a uniform4fv array is only played when the whole array was recorded', () => {
    const wide: Array<[number, number[]]> = Array.from({ length: 20 }, (_, i) => [i * 500, Array.from({ length: 16 }, (_, c) => i * 0.1 + c)]);
    const u = vec(wide, wide[10][1]);
    // the trace kept 16 of the site's 92 floats: writing it back would truncate the recorded array
    expect(
      rampsFromTrace(
        [u],
        [prog(1)],
        () => undefined,
        () => wide[10][1].slice(0, 4),
      ).ramps,
    ).toHaveLength(0);
    expect(
      rampsFromTrace(
        [u],
        [prog(1)],
        () => undefined,
        () => wide[10][1].slice(),
      ).ramps,
    ).toHaveLength(1);
  });
});

describe('Round 80: the grid does not read a pair that is not the same part of the page', () => {
  const frame = (v: number): { width: number; height: number; rgba: Uint8Array } => ({
    width: 8,
    height: 8,
    rgba: new Uint8Array(8 * 8 * 4).fill(v),
  });

  it('marks excluded frames and keeps them out of held/moved', () => {
    const site = [frame(10), frame(80), frame(160)];
    const kit = [frame(10), frame(10), frame(10)];
    const scored = scoreGridSequence(site, kit, { exclude: [false, true, false] });
    expect(scored.summary.outOfRange).toBe(1);
    expect(scored.score[1].outOfRange).toBe(true);
    expect(scored.score[1].comparable).toBe(false);
    // frame 2 is past the kit's page and frame 3 is too dark to be a picture of anything: nothing is read
    const read = scored.score.filter((f) => f.comparable).length;
    expect(read).toBe(0);
    expect(scored.summary.held).toBe(0);
  });
});

describe('Round 80: one input script, a resize that costs one frame', () => {
  it('lands the resize on the last step of the pointer mode, not the eighth', () => {
    const steps = inputScript('pointer', { shots: 4 });
    expect(steps.filter((s) => s.resize)).toHaveLength(1);
    expect(steps[steps.length - 1].resize).toEqual({ width: 1280, height: 800 });
    expect(scriptInputs(steps).resize).toBe(1);
  });

  it('a longer pointer mode resizes once, at its end', () => {
    const steps = inputScript('pointer', { shots: 10 });
    expect(steps.slice(0, 9).every((s) => !s.resize)).toBe(true);
    expect(steps[9].resize).toBeTruthy();
  });
});
