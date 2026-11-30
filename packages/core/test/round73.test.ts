import { describe, expect, it } from 'vitest';
import { gridAdvice, gridFlagLine, gridVariantOpts } from '../src/extract/index.ts';

describe('Round 73: grid lines build the whole kit at the finer grid', () => {
  it('16 x 1.5 = 24 and 16 x 2 = 32, for every stand-in (proxyGrid), no per-key gridScale', () => {
    expect(gridVariantOpts(16, 1.5)).toEqual({ proxyGrid: 24 });
    expect(gridVariantOpts(16, 2)).toEqual({ proxyGrid: 32 });
    expect(gridVariantOpts(24, 1.5)).toEqual({ proxyGrid: 36 });
    expect('gridScale' in gridVariantOpts(16, 1.5)).toBe(false);
  });
  it('the advice reads the whole-kit KB (lusion.co shipped kit: +139.4 KB)', () => {
    const a = gridAdvice(
      0.963,
      [
        { what: "the 3 biggest keys' stand-ins (92 draws) on a 24-cell grid (1.5x finer): stand-in vertices 2292 -> 5602 (+3310), kit +139 KB", canvas: 0.977 },
        { what: "the 3 biggest keys' stand-ins (92 draws) on a 32-cell grid (2x finer): stand-in vertices 2292 -> 7088 (+4796), kit +190 KB", canvas: 0.975 },
      ],
      16,
    );
    expect(a).toContain('24 cells +1.4 (+139 KB)');
  });
});

describe('Round 73: the --stand-in-grid override is logged', () => {
  it('names the flag and the advised grid', () => {
    expect(gridFlagLine(16, { grid: 24, made: '2026-11-30' })).toBe("stand-in grid: 16 cells (--stand-in-grid); this page's cost run of 2026-11-30 advised 24");
    expect(gridFlagLine(24, { grid: 24, made: '2026-11-30' })).toContain('advised the same');
    expect(gridFlagLine(32, null)).toBe('stand-in grid: 32 cells (--stand-in-grid)');
  });
});
