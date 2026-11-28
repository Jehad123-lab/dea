import { describe, expect, it } from 'vitest';
import { cellUnevenness, proxyMesh, proxyMeshAdaptive } from '../src/replay/rebuild.ts';

// a flat floor (1 x 1) with a small, finely tessellated bump in one corner: the floor needs few corners, the bump many
const N = 48;
const P: number[][] = [];
for (let j = 0; j < N; j++)
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1);
    const y = j / (N - 1);
    const r = Math.hypot(x - 0.8, y - 0.8);
    P.push([x, y, r < 0.15 ? 0.15 * Math.cos((r / 0.15) * Math.PI * 3) : 0]);
  }
const tris: number[] = [];
for (let j = 0; j < N - 1; j++)
  for (let i = 0; i < N - 1; i++) {
    const a = j * N + i;
    tris.push(a, a + 1, a + N, a + 1, a + N + 1, a + N);
  }
const posOf = (v: number) => P[v];
const min = [0, 0, -0.15];
const max = [1, 1, 0.15];
// how far the site's bump vertices are from the nearest stand-in corner, on average
const err = (pos: number[]) => {
  let s = 0;
  let n = 0;
  P.forEach((p) => {
    if (Math.hypot(p[0] - 0.8, p[1] - 0.8) >= 0.15) return;
    let best = Number.POSITIVE_INFINITY;
    for (let k = 0; k < pos.length; k += 3) best = Math.min(best, Math.hypot(pos[k] - p[0], pos[k + 1] - p[1], pos[k + 2] - p[2]));
    s += best;
    n++;
  });
  return s / n;
};

describe('Round 62: adaptive stand-in cells', () => {
  it('ranks the uneven cells of the bump first, and finds flat blocks on the floor', () => {
    const u = cellUnevenness(tris, posOf, min, max, 8);
    expect(u.split.length).toBeGreaterThan(0);
    expect(u.flatBlocks.length).toBeGreaterThan(0);
  });
  it('never ships more corners than the plain grid, and records what it did', () => {
    const plain = proxyMesh(tris, posOf, min, max, 8);
    const ad = proxyMeshAdaptive(tris, posOf, min, max, 8);
    expect((ad?.pos.length ?? 0) / 3).toBeLessThanOrEqual((plain?.pos.length ?? 0) / 3);
    expect(ad?.cells?.split ?? 0).toBeGreaterThan(0);
    expect(ad?.cells?.budget).toBe((plain?.pos.length ?? 0) / 3);
  });
  it('keeps the bump closer to the site than the plain grid', () => {
    const plain = proxyMesh(tris, posOf, min, max, 8);
    const ad = proxyMeshAdaptive(tris, posOf, min, max, 8);
    expect(err(ad?.pos ?? [])).toBeLessThan(err(plain?.pos ?? []));
  });
  it('a perfectly flat mesh is left as the plain grid', () => {
    const flat = P.map((p) => [p[0], p[1], 0]);
    const a = proxyMesh(tris, (v) => flat[v], [0, 0, 0], [1, 1, 0], 8);
    const b = proxyMeshAdaptive(tris, (v) => flat[v], [0, 0, 0], [1, 1, 0], 8);
    expect(b?.pos).toEqual(a?.pos);
    expect(b?.cells).toBeUndefined();
  });
});
