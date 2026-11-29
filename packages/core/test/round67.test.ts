import { describe, expect, it } from 'vitest';
import { costDrawSplit, drawKeyName, gridCost } from '../src/extract/index.ts';
import { type StandInInfo, standInKey } from '../src/replay/rebuild.ts';

const si = (material: number, buf: number, start: number, vertices: number, standInVertices = Math.round(vertices / 4)): StandInInfo => ({
  material,
  program: 'MeshStandardMaterial',
  mode: 4,
  instances: 0,
  vertices,
  standInVertices,
  kept: [],
  dropped: [],
  buf,
  draw: standInKey(material, buf, start, vertices),
});

const times = (s: StandInInfo, n: number) => Array.from({ length: n }, () => ({ ...s }));

describe('Round 67: keys named by the draws they own', () => {
  // lusion.co's shape: 100 stand-ins in one buffer, 5 keys owning 44, 44, 4, 4, 4 draws
  const a = si(4, 1, 0, 4940);
  const b = si(5, 1, 0, 4940);
  const c = si(6, 1, 0, 4940);
  const d = si(7, 1, 4940, 4940);
  const e = si(8, 1, 9880, 4940);
  const list = [...times(a, 44), ...times(b, 44), ...times(c, 4), ...times(d, 4), ...times(e, 4)];

  it("counts each key's draws, and the rest's together", () => {
    const s = costDrawSplit(list);
    expect(s?.total).toBe(5);
    expect(s?.top.map((t) => t.draws)).toEqual([44, 44, 4]);
    expect(s?.restDraws).toBe(8);
    expect((s?.top ?? []).reduce((n, t) => n + t.draws, 0) + (s?.restDraws ?? 0)).toBe(100);
  });

  it('names a key by its draw count and material, not "object 1"', () => {
    expect(drawKeyName({ draws: 44, material: 4 })).toBe('the 44-draw key (material 4)');
  });
});

describe('Round 67: what a finer stand-in grid costs', () => {
  const keys = [standInKey(4, 1, 0, 4940), standInKey(6, 1, 0, 4940)];
  const shipped = [si(4, 1, 0, 4940, 300), { ...si(4, 1, 0, 4940, 300) }, si(6, 1, 0, 4940, 200), si(9, 2, 0, 800, 90)];
  const finer = [si(4, 1, 0, 4940, 650), { ...si(4, 1, 0, 4940, 650) }, si(6, 1, 0, 4940, 420), si(9, 2, 0, 800, 90)];

  it("sums each key's stand-in vertices once, only for the keys asked about", () => {
    const g = gridCost(keys, { standIns: shipped, bytes: 100_000 }, { standIns: finer, bytes: 130_720 });
    expect(g.before).toBe(500);
    expect(g.after).toBe(1070);
    expect(g.bytes).toBe(30_720);
    expect(g.line).toBe('stand-in vertices 500 -> 1070 (+570), kit +30 KB');
  });

  it('a smaller kit reads as minus', () => {
    expect(gridCost(keys, { standIns: shipped, bytes: 5000 }, { standIns: shipped, bytes: 2952 }).line).toBe('stand-in vertices 500 -> 500 (+0), kit -2 KB');
  });
});
