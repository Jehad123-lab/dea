import { describe, expect, it } from 'vitest';
import { PRELOADER_READ } from '../src/browser/open.ts';
import {
  injectPreloader,
  PRELOADER_BOOT_JS,
  preloaderOverlay,
  projectFiles,
  type PreloaderKitInfo,
} from '../src/extract/generate.ts';
import { INTRO_CAP_FULL_MS, keepWatching, MOVE_STEP, pictureMoved, SCENE_HANDOFF_MS, type WatchState } from '../src/extract/refwait.ts';
import { virtualStopAllowed } from '../src/replay/capture.ts';

// Round 86: two things the engine was missing.
//   1. A page that is still building its picture (igloo.inc's ~165 s intro) is not settled because nothing more detailed came
//      along: the watch holds while the picture moves, through one scene handoff, and keeps the frame it settled on.
//   2. A site that has its own preloader gets the same layer in the rebuilt kit, holding the reveal until the kit's assets,
//      textures, programs and first warm frame are ready — and a site without one gets none.
// Also: a fixed stage the wheel moves (no document height) is captured across wheel stops while the scene keeps changing.

const base: WatchState = {
  elapsed: 0,
  ms: 45_000,
  hardCap: 112_500,
  longCap: 420_000,
  loader: false,
  pctAge: 60_000,
  bestFlat: false,
  changedAge: 0,
  quick: false,
};

describe('Round 86: an intro still building holds the watch', () => {
  it('keeps watching while the picture moves, up to the intro cap', () => {
    expect(keepWatching({ ...base, elapsed: 60_000, moving: true, movedEver: true, stillAge: 0, introCap: INTRO_CAP_FULL_MS })).toBe(true);
    expect(keepWatching({ ...base, elapsed: INTRO_CAP_FULL_MS - 1, moving: true, movedEver: true, stillAge: 0, introCap: INTRO_CAP_FULL_MS })).toBe(true);
    expect(keepWatching({ ...base, elapsed: INTRO_CAP_FULL_MS + 1, moving: true, movedEver: true, stillAge: 0, introCap: INTRO_CAP_FULL_MS })).toBe(false);
  });
  it('after the picture stops, waits one scene handoff, then lets the watch end', () => {
    const s = { ...base, movedEver: true, moving: false, introCap: INTRO_CAP_FULL_MS };
    expect(keepWatching({ ...s, elapsed: 100_000, stillAge: SCENE_HANDOFF_MS - 1 })).toBe(true);
    expect(keepWatching({ ...s, elapsed: 100_000, stillAge: SCENE_HANDOFF_MS })).toBe(false);
  });
  it('a picture that never moved behaves exactly as before (no intro rule)', () => {
    expect(keepWatching({ ...base, elapsed: 60_000 })).toBe(false);
    expect(keepWatching({ ...base, elapsed: 60_000, introCap: INTRO_CAP_FULL_MS })).toBe(false);
    // and a quick watch keeps its short cap
    expect(keepWatching({ ...base, quick: true, elapsed: 40_000 })).toBe(true);
  });
  it('pictureMoved reads a real move and ignores grain', () => {
    const flat = new Array(96 * 60).fill(120);
    const grain = flat.map((v, i) => v + (i % 3));
    const moved = flat.map((v, i) => (i < 2000 ? v + 40 : v));
    expect(pictureMoved(flat, flat)).toBe(false);
    expect(pictureMoved(flat, grain)).toBe(false);
    expect(pictureMoved(flat, moved)).toBe(true);
    expect(pictureMoved(null, flat)).toBe(true);
    expect(MOVE_STEP).toBeGreaterThan(2);
  });
});

const info: PreloaderKitInfo = {
  kind: 'counter',
  text: '0%',
  background: 'rgb(160, 165, 177)',
  html: '<div data-dea-preloader-num style="font:500 12px/1 monospace">0</div>',
  counter: true,
};

describe('Round 86: the site’s own preloader in the kit', () => {
  const mods = [] as never[];
  const kit = (pre?: PreloaderKitInfo | null, target: 'react' | 'vanilla' | 'next' | 'framer' = 'react') =>
    projectFiles(target, {
      mods,
      title: 'Igloo Inc.',
      site: 'https://www.igloo.inc/',
      threeVersion: 'r158',
      hasMotion: false,
      heading: 'Igloo',
      rebuild: true,
      ...(pre ? { preloader: pre } : {}),
    });

  it('puts the captured layer and the gate into the kit page, before </body>', () => {
    const html = kit(info)['index.html'];
    expect(html).toContain('data-dea-preloader');
    expect(html).toContain('data-dea-preloader-num');
    expect(html.indexOf('data-dea-preloader')).toBeLessThan(html.indexOf('</body>'));
    expect(html).toContain('__deaKit');
  });
  it('adds no preloader to a site that has none', () => {
    for (const t of ['react', 'vanilla', 'next'] as const) {
      const files = kit(null, t);
      expect(Object.values(files).join('```')).not.toContain('data-dea-preloader');
    }
  });
  it('the gate holds until the rebuild has drawn, then counts the site’s own number to 100 and fades', () => {
    expect(PRELOADER_BOOT_JS).toContain("window.__deaKit");
    expect(PRELOADER_BOOT_JS).toContain('render.frame');
    expect(PRELOADER_BOOT_JS).toContain('gl.finish()');
    expect(PRELOADER_BOOT_JS).toContain('data-dea-preloader-num');
    expect(PRELOADER_BOOT_JS).toContain('data-dea-booted');
    // a kit whose scene never mounts must still reveal (a trap is worse than a late page)
    expect(PRELOADER_BOOT_JS).toMatch(/HOLD/);
  });
  it('does not touch DEA’s scoring preview: the overlay is not in preview/index.html', () => {
    // previewHtml is written separately; the injected markup only goes into the project's index.html
    expect(kit(info)['preview/index.html']).toBeUndefined();
  });
  it('the next kit gets a client component wired into its layout, and Framer a snippet', () => {
    const next = kit(info, 'next');
    expect(next['components/Preloader.tsx']).toContain("'use client'");
    expect(next['app/layout.tsx']).toContain('<Preloader />');
    const framer = kit(info, 'framer');
    expect(framer['preloader.html']).toContain('data-dea-preloader');
  });
  it('overlay markup and injection are idempotent enough to rebuild a page', () => {
    const overlay = preloaderOverlay(info);
    expect(overlay.startsWith('<div data-dea-preloader')).toBe(true);
    const page = injectPreloader('<html><body><div id="root"></div></body></html>', info);
    expect(page.split('data-dea-preloader style=').length - 1).toBe(1);
    expect(page).toContain('<div id="root"></div>');
  });
  it('the page-side reader is installed as an expression that names the gate’s marks', () => {
    expect(PRELOADER_READ).toContain('data-dea-preloader-num');
    expect(PRELOADER_READ).toContain('getComputedStyle');
    expect(PRELOADER_READ.startsWith('(() =>')).toBe(true);
  });
});

describe('Round 86: a wheel-driven world is captured across stops', () => {
  it('a virtual page continues while its stops change something, within its budget', () => {
    expect(virtualStopAllowed({ stopsLeft: 5, changed: true, allowed: 3 })).toBe(true);
    expect(virtualStopAllowed({ stopsLeft: 0, changed: true, allowed: 3 })).toBe(false);
    expect(virtualStopAllowed({ stopsLeft: 5, changed: true, allowed: 0 })).toBe(false);
    expect(virtualStopAllowed({ stopsLeft: 5, changed: false, allowed: 3 })).toBe(false);
  });
});
