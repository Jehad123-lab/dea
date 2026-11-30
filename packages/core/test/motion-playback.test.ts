import { describe, expect, it } from 'vitest';
import { type PlaybackFrame, playbackLine, renderPlaybackMd, scorePlayback } from '../src/extract/motion.ts';

const W = 160;
const H = 100;

/** a frame of a moving bar: `t` is where the bar's left edge is */
function barFrame(t: number, dim = 1): PlaybackFrame {
  const rgba = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const on = x >= t && x < t + 24;
      const i = (y * W + x) * 4;
      const v = on ? Math.round(235 * dim) : Math.round(40 * dim);
      rgba[i] = v;
      rgba[i + 1] = on ? Math.round(150 * dim) : Math.round(70 * dim);
      rgba[i + 2] = on ? 90 : Math.round(120 * dim);
      rgba[i + 3] = 255;
    }
  return { width: W, height: H, rgba };
}

const steps = [10, 40, 70, 100, 130];
const site = steps.map((t) => barFrame(t));

describe('the playback score', () => {
  it('says a kit that moves like the site matches it', () => {
    const r = scorePlayback(
      site,
      steps.map((t) => barFrame(t)),
    );
    expect(r.verdict).toBe('matches');
    expect(r.meanSimilarity).toBeCloseTo(1, 3);
    expect(r.motionRatio).toBeCloseTo(1, 1);
    expect(Math.abs(r.driftPerFrame)).toBeLessThan(0.001);
    expect(r.engine.wasmBytes).toBeGreaterThan(500);
  });

  it('catches a kit that is right at rest and frozen as the site moves', () => {
    const r = scorePlayback(
      site,
      steps.map(() => barFrame(10)),
    );
    expect(r.verdict).not.toBe('matches');
    expect(r.siteMotion).toBeGreaterThan(1);
    expect(r.kitMotion).toBeLessThan(0.01);
    expect(r.motionRatio).toBeLessThan(0.5);
    expect(r.notes.join(' ')).toMatch(/nearly still where the site moves/);
    expect(playbackLine(r)).toContain('movement kit/site');
  });

  it('says two still pictures are static, not broken', () => {
    const r = scorePlayback([barFrame(10), barFrame(10)], [barFrame(10), barFrame(10)]);
    expect(r.verdict).toBe('static');
    expect(r.notes[0]).toMatch(/both sides are still/);
  });

  it('reads a drift: the kit fades as it plays', () => {
    const r = scorePlayback(
      site,
      steps.map((t, i) => barFrame(t, 1 - i * 0.15)),
    );
    expect(r.driftPerFrame).toBeLessThan(0);
    expect(r.driftTotal).toBeLessThan(0);
    expect(r.notes.join(' ')).toMatch(/drifts away/);
  });

  it('refuses frames that do not line up', () => {
    const small: PlaybackFrame = { width: 80, height: 50, rgba: new Uint8Array(80 * 50 * 4) };
    const r = scorePlayback(site, [small, small]);
    expect(r.verdict).toBe('unreadable');
    expect(r.notes[0]).toMatch(/not the same size/);
    expect(scorePlayback([], []).verdict).toBe('unreadable');
  });

  it('renders the per-frame table and the totals', () => {
    const r = scorePlayback(
      site,
      steps.map((t) => barFrame(t)),
    );
    const md = renderPlaybackMd(r, { site: 'site (https://example.com)', kit: 'editable rebuild' });
    expect(md).toContain('| frame | similar | pixels differ |');
    expect(md).toContain('temporal drift');
    expect(md).toContain('site (https://example.com)');
    expect(md.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| frame')).length).toBe(steps.length);
  });
});
