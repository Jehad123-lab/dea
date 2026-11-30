import { describe, expect, it } from 'vitest';
import { checkFrames, MODULE_PREVIEW } from '../src/extract/framecheck.ts';
import { gridAdvice, gridFlagLine, gridVariantOpts } from '../src/extract/index.ts';
import { shaderNames, TEXT_SHADER } from '../src/replay/graph.ts';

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

describe('Round 73: shaderNames reads whole sampler and varying names', () => {
  it('igloo.inc program 290: tNumbers, not "s"; TEXT_SHADER now sees it', () => {
    const fs =
      'precision highp float;\nuniform sampler2D tNumbers;\nuniform highp sampler2D uGlyphAtlas;\nvarying vec2 vUv;\nin highp vec3 vNormal;\nuniform sampler2D tMap;';
    expect(shaderNames(fs)).toEqual(['tNumbers', 'uGlyphAtlas', 'vUv', 'vNormal', 'tMap']);
    expect(TEXT_SHADER.test(shaderNames(fs).join(' '))).toBe(true);
    expect(TEXT_SHADER.test(shaderNames('uniform sampler2D tMap;\nvarying vec2 vUv;').join(' '))).toBe(false);
  });
});

describe('Round 73: a flat module preview is a warning, not a broken pass', () => {
  it('igloo.inc MousePosProgressProgress2Shader (luma spread 0.00) warns; a flat kit frame still fails', () => {
    const r = checkFrames([
      { name: 'kit', mean: 120, spread: 40, hash: '0123456789abcdef', bytes: 50000 },
      { name: `MousePosProgressProgress2Shader${MODULE_PREVIEW}`, mean: 90, spread: 0, hash: 'ffffffffffffffff', bytes: 50000 },
    ]);
    const f = r.findings.find((x) => x.name.startsWith('MousePos'));
    expect(f?.severity).toBe('warn');
    expect(f?.detail).toContain('not a graph pass');
    expect(r.blank).toBe(0);
    const bad = checkFrames([{ name: 'kit', mean: 90, spread: 0, hash: 'ffffffffffffffff', bytes: 50000 }]);
    expect(bad.findings.some((x) => x.code === 'flat' && x.severity === 'error')).toBe(true);
  });
});
