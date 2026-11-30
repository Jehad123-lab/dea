import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gridKey, gridPick, readGrid } from '../src/extract/index.ts';

const lusion = [
  { what: "the 3 biggest keys' stand-ins (92 draws) on a 24-cell grid (1.5x finer); stand-in vertices 2292 -> 5602 (+3310), kit +227 KB", canvas: 0.975 },
  { what: "the 3 biggest keys' stand-ins (92 draws) on a 32-cell grid (2x finer); stand-in vertices 2292 -> 7088 (+4796), kit +288 KB", canvas: 0.973 },
];

describe('Round 71: the advised stand-in grid, as data and from the cache', () => {
  it('gridPick: lusion.co picks 24 cells; under +0.5 picks nothing', () => {
    expect(gridPick(0.96, lusion)?.grid).toBe(24);
    expect(gridPick(0.96, lusion)?.kb).toBe(227);
    expect(gridPick(0.972, lusion)).toBeNull();
    expect(gridPick(null, lusion)).toBeNull();
  });
  it('gridKey: one per page, viewport and section', () => {
    const vp = { width: 1440, height: 900 };
    expect(gridKey('https://lusion.co/', vp, null)).toBe(gridKey('https://lusion.co/', vp, null));
    expect(gridKey('https://lusion.co/', vp, null)).not.toBe(gridKey('https://lusion.co/', vp, 'hero'));
  });
  it('readGrid reads a stored pick and rejects a broken one', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-grid-'));
    const cache = { get: async () => dir };
    await writeFile(join(dir, 'grid.json'), JSON.stringify({ grid: 24, gain: 1.5, kb: 227, made: '2026-11-30' }));
    expect(await readGrid(cache, 'k')).toEqual({ grid: 24, gain: 1.5, kb: 227, made: '2026-11-30' });
    await writeFile(join(dir, 'grid.json'), JSON.stringify({ grid: 1 }));
    expect(await readGrid(cache, 'k')).toBeNull();
    expect(await readGrid({ get: async () => null }, 'k')).toBeNull();
  });
});
