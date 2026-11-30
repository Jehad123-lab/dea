import { describe, expect, it } from 'vitest';
import { checkFrames, MODULE_PREVIEW } from '../src/extract/framecheck.ts';
import { shaderNames } from '../src/replay/graph.ts';
import { frameName } from '../src/extract/index.ts';

describe('Round 74: every blank look of a module preview is a warning', () => {
  it("lusion.co's white ShaderMaterial preview (mean 252.9) warns, does not count as blank, and the check stays ok", () => {
    const r = checkFrames([
      { name: 'kit', mean: 120, spread: 40, hash: '0123456789abcdef', bytes: 50000 },
      { name: `ShaderMaterial${MODULE_PREVIEW}`, mean: 252.9, spread: 0.3, hash: 'ffffffffffffffff', bytes: 50000 },
      { name: `Dark${MODULE_PREVIEW}`, mean: 1, spread: 0.1, hash: '0000000000000000', bytes: 50000 },
    ]);
    const w = r.findings.find((x) => x.name.startsWith('ShaderMaterial'));
    expect(w?.code).toBe('white');
    expect(w?.severity).toBe('warn');
    expect(r.findings.find((x) => x.name.startsWith('Dark'))?.severity).toBe('warn');
    expect(r.blank).toBe(0);
    expect(r.findings.some((x) => x.severity === 'error')).toBe(false);
  });
  it('a white kit frame is still an error', () => {
    const r = checkFrames([{ name: 'kit', mean: 252.9, spread: 0.3, hash: 'ffffffffffffffff', bytes: 50000 }]);
    expect(r.findings.some((x) => x.code === 'white' && x.severity === 'error')).toBe(true);
    expect(r.blank).toBe(1);
  });
});

describe('Round 74: shaderNames reads every sampler type and array declarations', () => {
  it('2D, 2DArray, Cube, usampler2D and tGlyphs[4]; not plain uniforms', () => {
    const fs =
      'uniform sampler2D tNumbers;\nuniform highp sampler2DArray tGlyphArr;\nuniform samplerCube uFontCube;\nuniform sampler2D tGlyphs[4];\nuniform mediump usampler2D uDigits;\nvarying vec2 vUv;\nuniform float uTime;';
    expect(shaderNames(fs)).toEqual(['tNumbers', 'tGlyphArr', 'uFontCube', 'tGlyphs', 'uDigits', 'vUv']);
  });
});

describe("Round 74: the kit's own views are not module previews", () => {
  it('__replay and __rebuild keep their errors; a cost variant names its folder; a shader module is a preview', () => {
    expect(frameName({ program: '__replay' })).toBe('replay');
    expect(frameName({ program: '__rebuild' })).toBe('rebuild');
    expect(frameName({ program: '__rebuild', rebuildBase: '../cost-3/' })).toBe('rebuild (cost-3)');
    expect(frameName({})).toBe('kit');
    expect(frameName({ program: 'MousePosProgressProgress2Shader' })).toBe(`MousePosProgressProgress2Shader${MODULE_PREVIEW}`);
    const r = checkFrames([{ name: frameName({ program: '__rebuild' }), mean: 252.9, spread: 0.3, hash: 'ffffffffffffffff', bytes: 50000 }]);
    expect(r.findings.some((x) => x.code === 'white' && x.severity === 'error')).toBe(true);
  });
});
