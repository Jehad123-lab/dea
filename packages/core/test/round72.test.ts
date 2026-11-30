import { describe, expect, it } from 'vitest';
import { atlasText, gridAdvice } from '../src/extract/index.ts';
import { TEXT_SHADER } from '../src/replay/graph.ts';

describe('Round 72: grid advice names a grid the budget dropped', () => {
  it('lusion.co at budget 100: 24 measured, 32 skipped', () => {
    const cost = [
      { what: "the 3 biggest keys' stand-ins (92 draws) on a 24-cell grid (1.5x finer); stand-in vertices 2292 -> 5602 (+3310), kit +139 KB", canvas: 0.972 },
      { what: "the 3 biggest keys' stand-ins (92 draws) on a 32-cell grid (2x finer)", canvas: null, skipped: 'over the 100 s budget' },
    ];
    expect(gridAdvice(0.956, cost, 16)).toBe(
      'stand-in grid: 24 cells +1.6 (+139 KB), 32 cells: not measured (budget); 24 cells pays on this site: --stand-in-grid 24 ships it (now 16)',
    );
  });
});

describe('Round 72: the text-atlas line for extract.md', () => {
  it('igloo.inc: 5 kept, tNumbers on 403 skipped with its reason', () => {
    const s = atlasText({
      textures: [38, 39, 40, 47, 183],
      programs: [88, 92, 97, 392, 394, 397, 404],
      skipped: [{ program: 403, uniform: 'tNumbers', tex: 61, why: 'no uploaded bytes (a cleared or rendered data texture)' }],
    });
    expect(s).toBe(
      'text atlases kept as recorded: 5 images (38, 39, 40, 47, 183) sampled by 7 text programs (88, 92, 97, 392, 394, 397, 404); skipped tNumbers on program 403 (image 61): no uploaded bytes (a cleared or rendered data texture)',
    );
    expect(atlasText({ textures: [], programs: [], skipped: [] })).toBe('text atlases kept as recorded: none');
  });
  it('num and score names count as text', () => {
    for (const n of ['tNumbers', 'tNums', 'uScore']) expect(TEXT_SHADER.test(n)).toBe(true);
  });
});
