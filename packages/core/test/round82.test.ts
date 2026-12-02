// Round 82: the same scene in two spaces.
//
// lusion.co draws its 22 crosses twice per frame into one depth-tested pass: a far copy (program #85, camera 0) and a near copy
// (program #87, camera 1), and the two copies are one constant pure-z translation apart (objects +22.576, camera −22.576; the
// site's camera-relative trick). Round 81's time tape moved the near copy's camera and draws and left the far copy at the
// recorded frame, so the far copy's stale depth rejected the moved colour and the model tore into flat shards at any t > 0 —
// the report even noticed the shards without naming them.
//
// These tests pin the carry step that makes both copies move together: identity by measurement (equal 3x3 blocks, one common
// translation), the copied anchor (the far copy's own recorded matrix at the recorded moment), and every case that must be left
// alone rather than guessed at.

import { describe, expect, it } from 'vitest';
import { fitInputs, holdsOutOfSample, type ProbeData } from '../src/replay/inputs.ts';
import { carryAcrossShiftedPasses, type MatrixChannel, matrixAt, pureShiftOf, translationMatrix } from '../src/replay/matrices.ts';
import { REBUILD_RUNNER } from '../src/replay/runner.ts';

/** an affine matrix: a rotation about z by `turn` radians, at (x, y, z) */
const at = (x: number, y: number, z: number, turn = 0): number[] => {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1];
};

const progs = (...ids: number[]) => ids.map((id) => ({ program: id }));

/** a frame that draws program 7 (near) at +shift and program 9 (far) at 0, the same two objects in the same order */
const twoSpaces = (shiftZ = 10): { steps: Array<{ op: string; material: number; camera: number | null; model: number[] }> } => {
  const steps: Array<{ op: string; material: number; camera: number | null; model: number[] }> = [];
  // program 9 (far): the objects as the site keeps them
  steps.push({ op: 'draw', material: 2, camera: 0, model: at(1, 2, 0, 0.4) });
  steps.push({ op: 'draw', material: 2, camera: 0, model: at(-3, 1, -1, 1.1) });
  // program 7 (near): the same objects, moved one constant translation closer
  steps.push({ op: 'draw', material: 1, camera: 1, model: at(1, 2, shiftZ, 0.4) });
  steps.push({ op: 'draw', material: 1, camera: 1, model: at(-3, 1, shiftZ - 1, 1.1) });
  return { steps };
};

const materials = [{ program: 9 }, { program: 7 }, { program: 9 }];

const viewChannel = (cam: number, over: Partial<MatrixChannel> = {}): MatrixChannel => ({
  program: 7,
  uniform: 'viewMatrix',
  kind: 'view',
  k: 0,
  cam,
  n: 16,
  t: [0, 5000],
  m: [translationMatrix([0, 0, -10]), translationMatrix([0.2, 0, -10.4])],
  corr: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  src: 'measured',
  fit: 1,
  ...over,
});

const drawChannel = (program: number, k: number, recorded: number[], over: Partial<MatrixChannel> = {}): MatrixChannel => ({
  program,
  uniform: 'modelMatrix',
  kind: 'model',
  k,
  pk: true,
  n: 16,
  t: [0, 5000],
  m: [recorded, at(recorded[12] + 1, recorded[13], recorded[14])],
  corr: translationMatrix([0, 0, 0]),
  src: 'measured',
  fit: 1,
  ...over,
});

describe('Round 82: a measured matrix carried to the pass that draws the same object in a shifted space', () => {
  it('finds the translation that takes one space to the other, and nothing else', () => {
    expect(pureShiftOf(at(1, 2, 10), at(1, 2, 0))).toEqual([0, 0, 10]);
    // a turn or a scale is not a shift of the same scene
    expect(pureShiftOf(at(1, 2, 10, 0.3), at(1, 2, 0))).toBeNull();
    expect(pureShiftOf([2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], translationMatrix([0, 0, 0]))).toBeNull();
    // a projection (not affine) is refused rather than inverted wrongly
    expect(pureShiftOf([1, 0, 0, 0, 0, 1, 0, 0, 0, 0.1, -1.001, -1, 0, 0, -0.2, 0], translationMatrix([0, 0, 0]))).toBeNull();
  });

  it('carries a draw channel to the draw of the other program that holds the same object, anchored on that draw', () => {
    const frames = [twoSpaces(10)];
    const cameras = [
      { view: translationMatrix([0, 0, 0]), projection: [5, 0, 0, 0, 0, 7, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
      { view: translationMatrix([0, 0, -10]), projection: [5, 0, 0, 0, 0, 7, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
    ];
    // the near copy's first object (program 7, its ordinal 0) was measured
    const near = at(1, 2, 10, 0.4);
    const ch = drawChannel(7, 0, near);
    const r = carryAcrossShiftedPasses({ channels: [ch], frames, materials, cameras });
    const far = r.channels.filter((c) => c.pk && c.program === 9);
    expect(far).toHaveLength(1);
    // the far copy's ordinal 0 is the same object: the far frame draws its two objects first, then the near frame's
    expect(far[0].k).toBe(0);
    expect(far[0].carriedFrom).toBe(7);
    // the recorded moment is exactly the far copy's own recorded matrix, so nothing moves there
    const farPos = (matrixAt(far[0], 0) as number[]).slice(12, 15).map((x) => Math.round(x * 1e6) / 1e6);
    expect(farPos).toEqual([1, 2, 0]);
    // and after it both copies have moved by the same motion: far(t) = shift × near(t)
    const nearAt = matrixAt(ch, 5000) as number[];
    const farAt = matrixAt(far[0], 5000) as number[];
    expect(farAt.slice(12, 15).map((x) => Math.round(x * 1e6) / 1e6)).toEqual([2, 2, 0]);
    expect(farAt[12] - nearAt[12]).toBeCloseTo(0, 6);
    expect(farAt[14] - nearAt[14]).toBeCloseTo(-10, 6);
    // a turn is carried, not flattened: both keep a unit 3x3
    for (const m of [nearAt, farAt]) expect(Math.hypot(m[0], m[1], m[2])).toBeCloseTo(1, 6);
  });

  it('numbers the copy by the draw ordinal inside its program, not by the frame ordinal', () => {
    // another program draws in between, so the near copy's draw is the 4th draw of the frame but its own program's 0th
    const frame = twoSpaces(10);
    const interleaved = { steps: [frame.steps[0], frame.steps[1], { op: 'draw', material: 3, camera: 0, model: at(7, 7, 7, 2) }, ...frame.steps.slice(2)] };
    const ch = drawChannel(7, 0, at(1, 2, 10, 0.4));
    const r = carryAcrossShiftedPasses({
      channels: [ch],
      frames: [interleaved],
      materials: [...materials, { program: 11 }],
      cameras: [
        { view: translationMatrix([0, 0, 0]), projection: [5, 0, 0, 0, 0, 7, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
        { view: translationMatrix([0, 0, -10]), projection: [5, 0, 0, 0, 0, 7, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
      ],
    });
    const far = r.channels.filter((c) => c.pk && c.program === 9);
    expect(far).toHaveLength(1);
    // program 9's own first object is still ordinal 0, whatever the frame's count says
    expect(far[0].k).toBe(0);
    expect((matrixAt(far[0], 0) as number[]).slice(12, 15).map((x) => Math.round(x * 1e6) / 1e6)).toEqual([1, 2, 0]);
  });

  it('carries a view channel under every program that draws with the sibling camera', () => {
    const frames = [twoSpaces(10)];
    const cameras = [
      { view: translationMatrix([0, 0, 0]), projection: [5, 0, 0, 0, 0, 7, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
      { view: translationMatrix([0, 0, -10]), projection: [5, 0, 0, 0, 0, 7, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
    ];
    const ch = viewChannel(1);
    const r = carryAcrossShiftedPasses({ channels: [ch], frames, materials, cameras });
    expect(r.cameras).toEqual([{ from: 0, to: 1, shift: [0, 0, -10] }]);
    const copies = r.channels.filter((c) => c.kind === 'view');
    // program 9 is the only program drawing with camera 0
    expect(copies).toHaveLength(1);
    expect(copies[0].program).toBe(9);
    expect(copies[0].cam).toBe(0);
    // the far camera stays the far camera at the recorded moment, and moves with the near one after it: the near camera
    // moved 0.2 in x and -0.4 in z, and the far camera (which started at 0) moves by exactly that
    expect(matrixAt(copies[0], 0)?.slice(12, 15)).toEqual([0, 0, 0]);
    const moved = matrixAt(copies[0], 5000) as number[];
    expect(moved[12]).toBeCloseTo(0.2, 6);
    expect(moved[14]).toBeCloseTo(-0.4, 6);
    // without a channel of its own, the near camera is asked for the copy the other way round as well
    const back = carryAcrossShiftedPasses({
      channels: [viewChannel(0, { m: [translationMatrix([0, 0, 0]), translationMatrix([0.2, 0, -0.4])] })],
      frames,
      materials,
      cameras,
    });
    const toNear = back.channels.filter((c) => c.kind === 'view' && c.cam === 1);
    expect(toNear.map((c) => c.program)).toContain(7);
    expect(matrixAt(toNear[0], 0)?.slice(12, 15)).toEqual([0, 0, -10]);
  });

  it('leaves two objects that cannot be told apart alone, and a pass whose offsets differ', () => {
    const same = at(1, 2, 0, 0.4);
    const ambiguous = {
      steps: [
        { op: 'draw', material: 2, camera: 0, model: same },
        { op: 'draw', material: 2, camera: 0, model: at(5, 5, 0, 0.9) },
        { op: 'draw', material: 1, camera: 1, model: at(1, 2, 10, 0.4) },
        { op: 'draw', material: 1, camera: 1, model: at(5, 5, 10, 0.4) }, // same turn as the object above
      ],
    };
    const cameras = [{ view: translationMatrix([0, 0, 0]), projection: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }];
    const r = carryAcrossShiftedPasses({ channels: [drawChannel(7, 0, at(1, 2, 10, 0.4))], frames: [ambiguous], materials, cameras });
    expect(r.channels).toHaveLength(0);
    expect(r.passes).toHaveLength(0);

    // two objects, but the far copy is not one constant offset away: a different scene, not the same one twice
    const ragged = {
      steps: [
        { op: 'draw', material: 2, camera: 0, model: at(1, 2, 0, 0.4) },
        { op: 'draw', material: 2, camera: 0, model: at(-3, 1, 5, 1.1) },
        { op: 'draw', material: 1, camera: 1, model: at(1, 2, 10, 0.4) },
        { op: 'draw', material: 1, camera: 1, model: at(-3, 1, 10, 1.1) },
      ],
    };
    const r2 = carryAcrossShiftedPasses({ channels: [drawChannel(7, 0, at(1, 2, 10, 0.4))], frames: [ragged], materials, cameras });
    expect(r2.channels).toHaveLength(0);
  });

  it('keeps an owner that has its own measured channel, and copies nothing twice', () => {
    const cameras = [{ view: translationMatrix([0, 0, 0]), projection: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }];
    const frames = [twoSpaces(10)];
    const mine = drawChannel(9, 0, at(1, 2, 0, 0.4), { t: [0, 9000] });
    const r = carryAcrossShiftedPasses({ channels: [drawChannel(7, 0, at(1, 2, 10, 0.4)), mine], frames, materials, cameras });
    expect(r.channels.filter((c) => c.program === 9 && c.pk)).toHaveLength(0);
  });

  it('plays a carried channel only on the draw it was carried for, and the runner asks by program', () => {
    expect(REBUILD_RUNNER).toMatch(/if \(ch\.k !== -1 && \(ch\.pk \? ch\.k !== step\._pord : ch\.k !== step\._ord\)\) continue;/);
    // a carried channel is a normal channel to the kit: same kind, same per-draw matching, one more program in its name
    const r = carryAcrossShiftedPasses({
      channels: [drawChannel(7, 0, at(1, 2, 10, 0.4))],
      frames: [twoSpaces(10)],
      materials,
      cameras: [
        { view: translationMatrix([0, 0, 0]), projection: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
        { view: translationMatrix([0, 0, -10]), projection: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
      ],
    });
    const carried = r.channels[0];
    expect(carried.src).toBe('measured');
    expect(carried.pk).toBe(true);
    expect(carried.n).toBe(16);
    expect(carried.t).toEqual([0, 5000]);
  });
});

describe('Round 82: a probe that stopped early wires nothing (the lusion.co run)', () => {
  // lusion.co on a CPU-only box: the probe spent its 45 s budget waiting for animation frames inside its first sweep — rest and
  // sweep1 of six phases, 14 frames, the pointer never swept on y, no still window, no second sweep, no scroll, no resize. The
  // report then listed 18 uniform components as **measured** pointer followers at |r| ≥ 0.9, and the kit drove them from the
  // pointer: a time drift fitted to a monotone sweep, never checked out of sample.
  const truncated = (): ProbeData => {
    const env: ProbeData['env'] = [];
    const series: ProbeData['series'] = { '90|u_selfPositionRadius': [] };
    for (let i = 0; i < 14; i++) {
      const t = i * 3700;
      const tri = (k: number, n: number) => 1 - Math.abs(1 - (2 * k) / n);
      const x = i < 6 ? 0.5 : 0.2 + 0.6 * tri(i - 6, 8);
      env.push([t, 0, x * 1440, 0.5 * 900, 1440, 900]);
      // a value that drifts with time along the same smooth arc as the sweep
      series['90|u_selfPositionRadius'].push([t, Math.sin((Math.PI * Math.max(0, i - 6)) / 8) * 0.123]);
    }
    return {
      env,
      series,
      phases: [
        ['rest', 0],
        ['sweep1', 6],
      ],
    };
  };

  it('takes no pointer fit from a probe with no second sweep to check it against', () => {
    const rep = fitInputs(truncated(), { minR: 0.9 });
    expect(rep.exercised).toEqual({ pointer: false, scroll: false, resize: false });
    expect(rep.inputs.filter((m) => m.kind === 'pointer' || m.kind === 'pointer-velocity')).toEqual([]);
    expect(rep.reached).toEqual(['rest', 'sweep1']);
  });

  it('does not call a fit that cannot be checked out of sample a measurement', () => {
    const X = Array.from({ length: 8 }, (_, i) => i / 7);
    const y = X.map((v) => 0.2 + 0.8 * v); // a value that really follows the input
    // a training sweep but no second sweep and no still window: the fit has nothing to predict, so it does not hold
    expect(
      holdsOutOfSample(
        new Array(8).fill('sweep1'),
        X,
        X.map(() => 0),
        y,
      ),
    ).toBe(false);
    // with both windows it is checked, and a value that follows the input passes
    const phase = [...new Array(8).fill('sweep1'), ...new Array(6).fill('control'), ...new Array(8).fill('sweep2')];
    const XX = [...X, ...X, ...X];
    const yy = [...y, ...y, ...y];
    expect(
      holdsOutOfSample(
        phase,
        XX,
        XX.map(() => 0),
        yy,
      ),
    ).toBe(true);
  });

  it('still wires an input the probe did exercise and check (no regression)', () => {
    // x sweeps, y sweeps, a still window, a second sweep: a value that follows x is wired
    const env: ProbeData['env'] = [];
    const series: ProbeData['series'] = { '5|uMouse': [] };
    for (let i = 0; i < 40; i++) {
      const tri = (k: number, n: number) => 1 - Math.abs(1 - (2 * k) / n);
      const x = i < 8 ? 0.5 : i < 16 ? 0.2 + 0.6 * tri(i - 8, 7) : i < 24 ? 0.5 : 0.2 + 0.6 * tri(i - 24, 7);
      const y = i >= 16 && i < 24 ? 0.2 + 0.6 * tri(i - 16, 7) : 0.5;
      env.push([i * 33, 0, x * 1440, y * 900, 1440, 900]);
      series['5|uMouse'].push([i * 33, x]);
    }
    const phases: Array<[string, number]> = [
      ['rest', 0],
      ['sweep1', 8],
      ['control', 16],
      ['sweep2', 24],
    ];
    const rep = fitInputs({ env, series, phases }, { minR: 0.9 });
    const m = rep.inputs.find((i) => i.uniform === 'uMouse');
    expect(m?.kind).toBe('pointer');
    expect(m?.axis).toBe('x');
    expect(m?.source).toBe('measured');
  });
});
