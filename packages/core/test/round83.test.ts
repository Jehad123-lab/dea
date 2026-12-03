import { describe, expect, it } from 'vitest';
import { fitInputs, holdsOnTheWayBack, type ProbeData, pointerLegs, probePointerPlan } from '../src/replay/inputs.ts';
import { openEdges } from '../src/replay/rebuild.ts';
import { simplifyMesh } from '../src/replay/simplify.ts';

/** a thin plate: two layers of vertices a tenth of a cell apart, joined at the rim — the shape a clustering stand-in loses */
function plate(nx: number, ny: number, gap: number) {
  const pos: number[][] = [];
  const tris: number[] = [];
  const at = (i: number, j: number, top: number) => (top ? (nx + 1) * (ny + 1) : 0) + j * (nx + 1) + i;
  for (const z of [0, gap]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pos.push([i / nx, j / ny, z]);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      for (const top of [1, 0]) {
        const a = at(i, j, top);
        const b = at(i + 1, j, top);
        const c = at(i + 1, j + 1, top);
        const d = at(i, j + 1, top);
        if (top) tris.push(a, b, c, a, c, d);
        else tris.push(a, c, b, a, d, c);
      }
    }
  // four sides: bottom/top pairs at the same grid corner
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < nx; i++) {
    pairs.push([at(i, 0, 0), at(i + 1, 0, 0)]);
    pairs.push([at(i, ny, 0), at(i + 1, ny, 0)]);
  }
  for (let j = 0; j < ny; j++) {
    pairs.push([at(0, j, 0), at(0, j + 1, 0)]);
    pairs.push([at(nx, j, 0), at(nx, j + 1, 0)]);
  }
  // the rim: the same grid corner on both layers is one edge of the plate's side, met by the two layers' borders
  const layerOf = (v: number) => (v >= (nx + 1) * (ny + 1) ? 1 : 0);
  for (const [a, b] of pairs) {
    const a2 = layerOf(a) ? a - (nx + 1) * (ny + 1) : a + (nx + 1) * (ny + 1);
    const b2 = layerOf(b) ? b - (nx + 1) * (ny + 1) : b + (nx + 1) * (ny + 1);
    tris.push(a, b, b2, a, b2, a2);
  }
  return { pos, tris };
}

const posOf = (pos: number[][]) => (v: number) => pos[v];

describe('Round 83: the stand-in is the site mesh simplified, not re-gridded', () => {
  it('a closed plate stays closed when simplified, and loses holes none', () => {
    const { pos, tris } = plate(12, 12, 1 / 40);
    const s = simplifyMesh({ tris, posOf: posOf(pos), target: 40 });
    expect(s).not.toBeNull();
    // the rim of the plate is where the clustering opens holes; the collapse never does
    expect(openEdges(tris)).toBe(0);
    expect(openEdges(s?.idx ?? [])).toBe(0);
    expect((s?.to ?? 0) > 8).toBe(true);
  });

  it('keeps a hard edge when the site gives normals, and still folds the flat faces', () => {
    const { pos, tris } = plate(10, 10, 1 / 8);
    // a normal per vertex: the top layer up, the bottom down, the rim out — every rim edge is a hard edge
    const normals = pos.map(([, , z]) => (z > 0.05 ? [0, 0, 1] : [0, 0, -1]));
    const extra = [{ name: 'normal', size: 3, read: (v: number) => normals[v] }];
    const s = simplifyMesh({ tris, posOf: posOf(pos), extra, target: 24 });
    expect(s).not.toBeNull();
    // the two faces cannot be welded to each other: the plate keeps both sides
    expect((s?.to ?? 0) >= 8).toBe(true);
    expect(openEdges(s?.idx ?? [])).toBe(0);
  });

  it('never returns more vertices than it was asked for', () => {
    const { pos, tris } = plate(20, 20, 1 / 5);
    const s = simplifyMesh({ tris, posOf: posOf(pos), target: 50 });
    expect(s?.pos.length ? s.pos.length / 3 : 0).toBeLessThanOrEqual(50);
  });

  it('carries the vertex inputs to the surviving vertices (a UV averaged, an id kept)', () => {
    const { pos, tris } = plate(6, 6, 1 / 5);
    const uv = pos.map(([x, y]) => [x, y]);
    const id = pos.map((_, i) => [i % 3]);
    const extra = [
      { name: 'uv', size: 2, read: (v: number) => uv[v] },
      { name: 'batchId', size: 1, read: (v: number) => id[v], pick: true },
    ];
    const s = simplifyMesh({ tris, posOf: posOf(pos), extra, target: 20 });
    expect(s?.attrs?.uv.size).toBe(2);
    expect(s?.attrs?.uv.data.length).toBe((s?.to ?? 0) * 2);
    expect(s?.attrs?.batchId.data.every((v) => v === 0 || v === 1 || v === 2)).toBe(true);
  });
});

/** the probe data of a run that was cut short: the plan's out-and-back legs and its still window, but no second sweep */
function truncatedProbe(): ProbeData {
  const plan = probePointerPlan();
  const env: ProbeData['env'] = [];
  const phases: Array<[string, number]> = [];
  let t = 0;
  for (let i = 0; i < 6; i++) env.push([(t += 1200), 0, -1, -1, 1440, 900]); // frame time and a resize before the sweep
  for (const s of plan) {
    if (!phases.length || phases[phases.length - 1][0] !== s.phase) phases.push([s.phase, env.length]);
    env.push([(t += 1200), 0, Math.round(s.x * 1440), Math.round(s.y * 900), 1440, 900]);
    if (env.length > 6 + 22) break; // the page stopped drawing after the still window, before the second sweep
  }
  const series: ProbeData['series'] = { '90|u_selfRotation': [], '85|modelViewMatrix#5': [] };
  env.forEach((e) => {
    const px = e[2] >= 0 ? e[2] / e[4] : 0.5;
    const py = e[3] >= 0 ? e[3] / e[5] : 0.5;
    series['90|u_selfRotation'].push([e[0], 0.4 * px]);
    series['85|modelViewMatrix#5'].push([e[0], 1, -0.5 * px, 0, 0, 0, 0.9, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });
  return { env, series, phases };
}

describe('Round 83: a sweep cut short is still a measurement, when its way back checks it', () => {
  it('the plan goes out and back on each axis, so the way back can validate the way out', () => {
    const plan = probePointerPlan();
    const xs = plan.map((s) => s.x);
    const ys = plan.map((s) => s.y);
    const up = xs.findIndex((x, i) => i > 0 && x > xs[i - 1]);
    const down = xs.findIndex((x, i) => i > up && x < xs[i - 1]);
    expect(up).toBeGreaterThan(0);
    expect(down).toBeGreaterThan(up);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.3);
    expect(plan.filter((s) => s.phase === 'control').length).toBeGreaterThanOrEqual(4);
    expect(plan.filter((s) => s.phase === 'sweep2').length).toBeGreaterThanOrEqual(6);
  });

  it('wires a value that follows the pointer through a probe with no second sweep (the still window checks it)', () => {
    const rep = fitInputs(truncatedProbe());
    expect(rep.exercised.pointer).toBe(true);
    const wired = rep.inputs.filter((m) => m.kind === 'pointer');
    expect(wired.length).toBeGreaterThan(0);
    expect(wired.every((m) => m.source === 'measured')).toBe(true);
    const s = wired.find((m) => m.uniform === 'u_selfRotation');
    expect(s?.axis === 'x' || s?.axis === 'y').toBe(true);
    expect(Math.abs(s?.scale ?? 0)).toBeGreaterThan(0.05);
  });

  it('still refuses a value that only drifts with time', () => {
    const probe = truncatedProbe();
    // a value that grows with the probe's own clock over the same frames
    probe.series['13|u_delta'] = probe.env.map((e) => [e[0], (e[0] / 1000) * 0.5]);
    const rep = fitInputs(probe);
    const drift = rep.inputs.find((m) => m.uniform === 'u_delta');
    expect(drift == null || drift.kind === 'clock').toBe(true);
  });

  it('labels the way back of the pointer path (the check itself)', () => {
    // x out and back, then y out and back: the way back is a leg of its own
    const xs: number[] = [];
    const ys: number[] = [];
    for (const x of [0.56, 0.62, 0.68, 0.74, 0.8, 0.74, 0.68, 0.62, 0.56, 0.5]) {
      xs.push(x);
      ys.push(0.5);
    }
    for (const y of [0.56, 0.62, 0.68, 0.74, 0.8, 0.74, 0.68, 0.62, 0.56, 0.5]) {
      xs.push(0.5);
      ys.push(y);
    }
    const legs = pointerLegs({ px: xs, py: ys });
    expect(legs.filter((l) => l === 'a').length).toBeGreaterThanOrEqual(6);
    expect(legs.filter((l) => l === 'b').length).toBeGreaterThanOrEqual(6);
    // a value that follows the pointer out and back is a pointer follower
    expect(
      holdsOnTheWayBack(
        legs,
        xs,
        ys,
        xs.map((x) => 2 * x),
      ),
    ).toBe(true);
    // a value that sits still while the pointer goes out and moves while it comes back is not following the pointer
    expect(
      holdsOnTheWayBack(
        legs,
        xs,
        ys,
        legs.map((l) => (l === 'a' ? 1 : l === 'b' ? 2 : 1)),
      ),
    ).toBe(false);
    // (a pure drift of the probe's own clock is caught by the phase check, which needs the second sweep: see the test above)
  });

  it('fits only the frames the page was still drawing', () => {
    const probe = truncatedProbe();
    // the page froze a third of the way in: the frames after it hold one value
    probe.dead = 12;
    const rep = fitInputs(probe);
    for (const m of rep.inputs) expect(m.axis === 'x' || m.axis === 'y' || m.kind === 'clock' || m.kind === 'viewport').toBe(true);
    // and a value that only moves in the frozen frames is not wired
    probe.series['11|u_frozen'] = probe.env.map((e, i) => [e[0], i >= 12 ? i : 0]);
    expect(fitInputs(probe).inputs.some((m) => m.uniform === 'u_frozen')).toBe(false);
  });
});
