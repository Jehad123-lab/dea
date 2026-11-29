import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ContentCache } from '../src/cache.ts';
import { readTuning, tuningKey, tuningRank } from '../src/extract/index.ts';
import { TEX_GRID } from '../src/replay/graph.ts';

describe('Round 63: 32x32 colour grids ship', () => {
  it("is the default (Jehad's call: +7.4 keyframes, +4.6 skinning, +1.6 lusion)", () => {
    expect(TEX_GRID).toBe(32);
  });
});

describe('Round 63: cost-only reuses the full run tuning', () => {
  it('one key per page, viewport and section', () => {
    const vp = { w: 1280, h: 800 };
    expect(tuningKey('https://lusion.co', vp, null)).toBe(tuningKey('https://lusion.co', { w: 1280, h: 800 }, null));
    expect(tuningKey('https://lusion.co', vp, null)).not.toBe(tuningKey('https://lusion.co', vp, '#hero'));
    expect(tuningKey('https://lusion.co', vp, null)).not.toBe(tuningKey('https://igloo.inc', vp, null));
  });
  it('reads back what a full run stored, and null when nothing is cached', async () => {
    const cache = new ContentCache({ dir: await mkdtemp(join(tmpdir(), 'dea-r63-')) });
    const key = tuningKey('https://lusion.co', { w: 1280, h: 800 }, null);
    expect(await readTuning(cache, key)).toBeNull();
    const params = { background: '#0b0b0f', text: '#ffffff', program: '__replay', opacity: 1 };
    const layout = { background: 'rgb(11, 11, 15)', boxes: [], shapes: [], graphics: [] };
    await cache.put('tuning', key, { made: '2026-11-29T15:00:00.000Z' }, { 'tuning.json': JSON.stringify({ params, layout }) });
    const t = await readTuning(cache, key);
    expect(t?.params).toEqual(params);
    expect(t?.layout).toEqual(layout);
    expect(t?.made).toBe('2026-11-29T15:00:00.000Z');
  });
  it('records whether a --quick run stored it (old entries read as a full sweep)', async () => {
    const lay = { background: 'rgb(255, 255, 255)', boxes: [], shapes: [], graphics: [] };
    const cache = new ContentCache({ dir: await mkdtemp(join(tmpdir(), 'dea-r63-')) });
    const key = tuningKey('https://lusion.co', { w: 1280, h: 800 }, null);
    await cache.put('tuning', key, { made: 'a' }, { 'tuning.json': JSON.stringify({ params: { opacity: 1 }, layout: lay, quick: true }) });
    expect((await readTuning(cache, key))?.quick).toBe(true);
    const key2 = tuningKey('https://igloo.inc', { w: 1280, h: 800 }, null);
    await cache.put('tuning', key2, { made: 'b' }, { 'tuning.json': JSON.stringify({ params: { opacity: 1 }, layout: lay }) });
    expect((await readTuning(cache, key2))?.quick).toBe(false);
  });
  it('an entry without a text layout still reads back (logged as plain heading); the rank keeps it from replacing one with a layout', async () => {
    const cache = new ContentCache({ dir: await mkdtemp(join(tmpdir(), 'dea-r63-')) });
    const key = tuningKey('https://lusion.co', { w: 1280, h: 800 }, null);
    await cache.put('tuning', key, { made: 'r' }, { 'tuning.json': JSON.stringify({ params: { background: '#717281' }, layout: null, quick: false }) });
    expect((await readTuning(cache, key))?.layout).toBeNull();
    expect(tuningRank(false, false)).toBeLessThan(tuningRank(true, true));
    expect(tuningRank(true, true)).toBeLessThan(tuningRank(true, false));
    expect(tuningRank(false, true)).toBeLessThan(tuningRank(false, false));
  });
  it('a broken entry reads as nothing cached', async () => {
    const cache = new ContentCache({ dir: await mkdtemp(join(tmpdir(), 'dea-r63-')) });
    const key = tuningKey('https://x.test', null, null);
    await cache.put('tuning', key, { made: 'x' }, { 'tuning.json': '{not json' });
    expect(await readTuning(cache, key)).toBeNull();
  });
});
