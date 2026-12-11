import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchBrowser } from '../src/browser/open.ts';
import { serveDir } from '../src/extract/preview.ts';
import { probeScroll, summarizeScrollProbe } from '../src/extract/scrollprobe.ts';
import { READ_CSS } from '../src/motion/read.ts';
import { cssMotionChannels, unmeasuredLine } from '../src/replay/clock.ts';
import { scrollVerdict } from '../src/replay/modes.ts';

// Round 88 (Phase B), in a real browser: the two readings the round is built on.
//   1. The design run's CSS read, on a page written for this test: an animation and a transition with a known timing come
//      back with that timing, and become channels the report names as unmeasured.
//   2. The scroll probe, on a page that hides its overflow and moves its content on the wheel (a virtual scroll) and on a page
//      that scrolls its window: the probe tells them apart, and the verdict scores the first only when the kit answers the
//      wheel too.
const ANIM = `<!doctype html><html><head><meta charset="utf-8"><style>
  @keyframes slide-in { 0% { transform: translateY(40px); opacity: 0 } 100% { transform: translateY(0); opacity: 1 } }
  body { margin: 0; background: #0d0f0e; color: #fffce1; font: 16px/1.4 sans-serif; }
  .title { margin: 60px; animation: slide-in 1200ms ease-out 200ms 1; }
  .btn { display: inline-block; margin: 60px; padding: 8px 14px; background: #1b1e1c; transition: color 300ms ease, opacity 300ms ease; }
  .btn:hover { color: #fff }
</style></head><body>
  <h1 class="title">We create</h1>
  <a class="btn" href="#x">LET'S TALK</a>
</body></html>`;

const VIRTUAL = `<!doctype html><html><head><meta charset="utf-8"><style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #0d0f0e; }
  #stage { position: fixed; inset: 0; will-change: transform; }
  .section { height: 900px; display: grid; place-items: center; color: #fffce1; font: 40px/1 sans-serif; }
</style></head><body>
  <div id="stage">
    <div class="section">one</div><div class="section">two</div><div class="section">three</div>
    <div class="section">four</div><div class="section">five</div><div class="section">six</div>
  </div>
  <script>
    // the site's own wheel handling: the content moves, the window does not
    let y = 0;
    const stage = document.getElementById('stage');
    addEventListener('wheel', (e) => {
      y = Math.max(0, Math.min(4500, y - e.deltaY));
      stage.style.transform = 'translate3d(0,' + (-y) + 'px,0)';
    }, { passive: true });
  </script>
</body></html>`;

const NATIVE = `<!doctype html><html><head><meta charset="utf-8"><style>
  html, body { margin: 0; background: #0d0f0e; color: #fffce1; font: 40px/1 sans-serif; }
  .section { height: 900px; display: grid; place-items: center; }
</style></head><body>
  <div class="section">one</div><div class="section">two</div><div class="section">three</div>
  <div class="section">four</div><div class="section">five</div><div class="section">six</div>
</body></html>`;

describe.skipIf(!process.env.DEA_E2E)('Round 88: the CSS reading and the scroll probe (real browser)', () => {
  let dir = '';
  let server: { url: string; close: () => Promise<void> } | null = null;
  let browser: Awaited<ReturnType<typeof launchBrowser>>['browser'] | null = null;
  const viewport = { width: 1280, height: 800 };

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'dea-r88-'));
    await writeFile(join(dir, 'anim.html'), ANIM);
    await writeFile(join(dir, 'virtual.html'), VIRTUAL);
    await writeFile(join(dir, 'native.html'), NATIVE);
    server = await serveDir(dir);
    browser = (await launchBrowser('chromium', true)).browser;
  });

  afterAll(async () => {
    await server?.close();
    await browser?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('reads the page’s animation and transition with their real timing, and names them as unmeasured', async () => {
    const page = await browser?.newPage();
    try {
      await page?.setViewportSize(viewport);
      await page?.goto(`${server?.url}/anim.html`, { waitUntil: 'load' });
      await page?.waitForTimeout(600);
      const css = (await page?.evaluate(READ_CSS)) as Parameters<typeof cssMotionChannels>[0];
      const channels = cssMotionChannels(css);
      const anim = channels.find((c) => c.kind === 'animation' && c.name === 'slide-in');
      expect(anim).toBeTruthy();
      // the design run's timing, not DEA's arithmetic: the page declares 1200 ms with a 200 ms delay
      expect(anim?.timing).toContain('1200');
      expect(anim?.timing).toContain('200 ms delay');
      // Chromium answers the effect's easing as 'linear' and keeps the page's `ease-out` on the keyframes: the channel says
      // the easing the page really ran, not the effect's default
      expect(anim?.timing).toContain('ease-out');
      expect(anim?.target).toContain('h1');
      expect(channels.find((c) => c.kind === 'transition')?.timing).toContain('0.3s');
      expect(channels.find((c) => c.kind === 'keyframes')?.name).toBe('slide-in');
      expect(unmeasuredLine(channels)).toContain('the fixed clock does not step');
    } finally {
      await page?.close();
    }
  });

  it('tells a virtual scroll from a native one, and scores the virtual one only for a kit that answers the wheel', async () => {
    const virtualPage = await browser?.newPage();
    const nativePage = await browser?.newPage();
    try {
      await virtualPage?.setViewportSize(viewport);
      await virtualPage?.goto(`${server?.url}/virtual.html`, { waitUntil: 'load' });
      await virtualPage?.waitForTimeout(400);
      const virtualProbe = summarizeScrollProbe(await probeScroll(virtualPage as never, viewport, { settleMs: 400 }));
      expect(virtualProbe.mechanism).toBe('wheel');
      expect(await virtualPage?.evaluate('Math.round(window.scrollY)')).toBe(0);

      await nativePage?.setViewportSize(viewport);
      await nativePage?.goto(`${server?.url}/native.html`, { waitUntil: 'load' });
      await nativePage?.waitForTimeout(400);
      const nativeProbe = summarizeScrollProbe(await probeScroll(nativePage as never, viewport, { settleMs: 400 }));
      expect(nativeProbe.mechanism).toBe('native');

      // the kit scrolls its window: the wheel cannot move the site's content, so the mode is not a comparison
      const asNativeKit = scrollVerdict({
        mechanism: virtualProbe.mechanism,
        wheelRatio: virtualProbe.wheelRatio,
        kitVirtual: false,
        site: { max: 0, scrollY: 0, motion: 9 },
        kit: { max: 0, scrollY: 0, motion: 0.1 },
      });
      expect(asNativeKit.comparable).toBe(false);
      expect(asNativeKit.reason).toContain('--virtual-scroll');
      // the kit's pane answers the wheel: the two sides were given the same scroll
      const asVirtualKit = scrollVerdict({
        mechanism: virtualProbe.mechanism,
        wheelRatio: virtualProbe.wheelRatio,
        kitVirtual: true,
        site: { max: 0, scrollY: 0, motion: 9 },
        kit: { max: 0, scrollY: 0, motion: 8 },
      });
      expect(asVirtualKit.comparable).toBe(true);
      // a native scroll is a comparison either way
      expect(
        scrollVerdict({
          mechanism: nativeProbe.mechanism,
          wheelRatio: nativeProbe.wheelRatio,
          kitVirtual: false,
          site: { max: 4500, scrollY: 1600, motion: 6 },
          kit: { max: 4500, scrollY: 1600, motion: 6 },
        }).comparable,
      ).toBe(true);
    } finally {
      await virtualPage?.close();
      await nativePage?.close();
    }
  });
});
