import { describe, expect, it } from 'vitest';
import { gridAdvice, rampsText, traceHint } from '../src/extract/index.ts';
import { TEXT_SHADER } from '../src/replay/graph.ts';

describe('Round 70: the --trace-ms hint is longer than the trace that ran', () => {
  it('suggests 180000 after a short trace, more after a long one', () => {
    expect(traceHint(23.5)).toBe('try --trace-ms 180000');
    expect(traceHint(190.3)).toBe('try --trace-ms 270000');
    expect(rampsText({ played: 21, programs: 13, fromS: 66.7, forS: 94.4, traceS: 190.3, leftOut: ['uAlpha'], leftOutPrograms: 5 })).toContain(
      '(try --trace-ms 270000)',
    );
  });
});

describe('Round 70: which stand-in grid pays on this site', () => {
  const lusion = [
    { what: "the 3 biggest keys' stand-ins (92 draws) on a 24-cell grid (1.5x finer); stand-in vertices 2292 -> 5602 (+3310), kit +227 KB", canvas: 0.975 },
    { what: "the 3 biggest keys' stand-ins (92 draws) on a 32-cell grid (2x finer); stand-in vertices 2292 -> 7088 (+4796), kit +288 KB", canvas: 0.973 },
    { what: "the site's real images, stand-in meshes", canvas: 0.97 },
  ];
  it('lusion.co: 24 cells (+1.5, 227 KB) beats 32 (+1.3, 288 KB)', () => {
    expect(gridAdvice(0.96, lusion, 16)).toBe(
      'stand-in grid: 24 cells +1.5 (+227 KB), 32 cells +1.3 (+288 KB); 24 cells pays on this site: --stand-in-grid 24 ships it (now 16)',
    );
  });
  it('under +0.5 keeps the current grid; no grid lines, no advice', () => {
    expect(gridAdvice(0.972, lusion, 16)).toMatch(/none gains 0\.5, keep 16 cells$/);
    expect(gridAdvice(0.96, lusion.slice(2), 16)).toBeNull();
    expect(gridAdvice(null, lusion, 16)).toBeNull();
  });
  it('a skipped line does not count', () => {
    expect(gridAdvice(0.96, [{ ...lusion[0], skipped: 'over the budget' }], 16)).toBeNull();
  });
});

describe('Round 70: text atlases are recognised by their sampler and varying names', () => {
  it('matches glyph, font, digit and MSDF names, not ordinary maps', () => {
    for (const n of ['uDigits', 'tGlyphs', 'fontAtlas', 'uMsdf', 'vCharUv', 'uAtlas']) expect(TEXT_SHADER.test(n)).toBe(true);
    for (const n of ['uMap', 'tDiffuse', 'uNoise', 'uLut', 'envMap']) expect(TEXT_SHADER.test(n)).toBe(false);
  });
});
