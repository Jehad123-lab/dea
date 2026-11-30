import { describe, expect, it } from 'vitest';
import { checkFrames, MODULE_PREVIEW } from '../src/extract/framecheck.ts';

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
