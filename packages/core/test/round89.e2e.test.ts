import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchBrowser } from '../src/browser/open.ts';
import { HERO_RUNTIME } from '../src/extract/codegen/emit.ts';
import { type DecodedBundle, indexBundle } from '../src/extract/codegen/symbols.ts';
import { translateOwner } from '../src/extract/codegen/translate.ts';
import { serveDir } from '../src/extract/preview.ts';

// Round 89 (Phase C), in a real browser: the module the codegen writes for a pass owner, running on real three.js.
//
// The unit tests prove the translation and the arithmetic; this proves the emitted JavaScript parses and runs in a browser,
// that it reads three.js through the page's own import map, and that the class's own update follows a real pointer through
// the host runtime the kit ships (bus pointer -> the site's `input.mouseXY`, in the clip space its own code expects).
const HERO_SOURCE = `const scale={fit:function(e,t,r){return (e-t)/(r-t)}};
class HeroPaint{range=2;sharedUniforms={u_mouse:{value:new Vector2},u_pushStrength:{value:0}};update(e){const t=input.mouseXY;this.sharedUniforms.u_mouse.value.copy(t),this.sharedUniforms.u_pushStrength.value=this.range*scale.fit(t.x,-1,1)+e}}`;

const bundleOf = (): DecodedBundle => ({
  site: 'https://example.test',
  threeRev: '158',
  source: HERO_SOURCE,
  modules: [{ name: '001_HeroPaint.js', start: 0, length: HERO_SOURCE.length, code: HERO_SOURCE, kind: 'app' }],
  classes: [
    {
      name: 'HeroPaint',
      extends: null,
      library: false,
      start: HERO_SOURCE.indexOf('class HeroPaint'),
      bytes: 300,
      methods: [{ name: 'update', kind: 'method' }],
    },
  ],
  shaders: [],
  libraries: [],
});

const PAGE = `<!doctype html>
<html><head><meta charset="utf-8" />
<script type="importmap">{ "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.js" } }</script>
<style>html,body{margin:0;height:100%;background:#111;color:#fff}</style>
</head><body>
<script type="module">
  const { createHost } = await import('./hero/runtime.js');
  const { create } = await import('./hero/HeroPaint.js');
  const THREE = await import('three');
  const host = createHost(THREE);
  const api = create(host.ctx());
  const state = { pointer: { x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0, vy: 0, inside: false }, scroll: { y: 0, delta: 0 }, viewport: { w: innerWidth, h: innerHeight, dpr: 1 }, ms: 0 };
  addEventListener('pointermove', (e) => {
    const x = e.clientX / innerWidth, y = e.clientY / innerHeight;
    state.pointer.px = state.pointer.x; state.pointer.py = state.pointer.y;
    state.pointer.vx = x - state.pointer.x; state.pointer.vy = y - state.pointer.y;
    state.pointer.x = x; state.pointer.y = y; state.pointer.inside = true;
  });
  let t = 0;
  const tick = () => {
    const dt = 1 / 60;
    t += dt;
    host.update(state);
    api.update({ dt, time: t });
    window.__hero = {
      push: api.instance.sharedUniforms.u_pushStrength.value,
      mouse: { x: api.instance.sharedUniforms.u_mouse.value.x, y: api.instance.sharedUniforms.u_mouse.value.y },
      three: THREE.REVISION,
      frames: (window.__hero ? window.__hero.frames : 0) + 1,
    };
    requestAnimationFrame(tick);
  };
  tick();
  window.__heroReady = true;
</script>
</body></html>`;

describe.skipIf(!process.env.DEA_E2E)('Round 89: a generated hero module on real three.js (real browser)', () => {
  let dir = '';
  let server: { url: string; close: () => Promise<void> } | null = null;
  let browser: Awaited<ReturnType<typeof launchBrowser>>['browser'] | null = null;

  beforeAll(async () => {
    const bundle = bundleOf();
    const r = translateOwner({ bundle, index: indexBundle(bundle), owner: 'HeroPaint', pass: 1, program: 150 });
    if (!r.ok) throw new Error(`the fixture did not translate: ${r.gap.reason}`);
    dir = await mkdtemp(join(tmpdir(), 'dea-r89-'));
    await mkdir(join(dir, 'hero'), { recursive: true });
    await writeFile(join(dir, 'index.html'), PAGE);
    await writeFile(join(dir, 'hero', 'HeroPaint.js'), r.module.code);
    await writeFile(join(dir, 'hero', 'runtime.js'), HERO_RUNTIME);
    server = await serveDir(dir);
    browser = (await launchBrowser('chromium', true)).browser;
  }, 120_000);

  afterAll(async () => {
    await server?.close();
    await browser?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('runs on the page’s three.js and follows a real pointer through the host runtime', async () => {
    const page = await browser?.newPage();
    if (!page || !server) return;
    try {
      await page.setViewportSize({ width: 800, height: 600 });
      await page.goto(server.url, { waitUntil: 'load' });
      await page.waitForFunction('window.__heroReady === true', null, { timeout: 30_000 });
      await page.waitForFunction('window.__hero && window.__hero.frames > 3', null, { timeout: 30_000 });
      // the module imported three.js from the page's own import map: 158, the revision the bundle declared
      expect(await page.evaluate('window.__hero.three')).toBe('158');
      // pointer at a quarter across and a quarter down: clip space (-0.5, 0.5)
      await page.mouse.move(200, 150);
      await page.waitForFunction('window.__hero.mouse.x < -0.4', null, { timeout: 10_000 });
      const left = (await page.evaluate('window.__hero')) as { mouse: { x: number; y: number }; push: number };
      expect(left.mouse.x).toBeCloseTo(-0.5, 1);
      expect(left.mouse.y).toBeCloseTo(0.5, 1);
      // pointer at three quarters: clip space (0.5, -0.5)
      await page.mouse.move(600, 450);
      await page.waitForFunction('window.__hero.mouse.x > 0.4', null, { timeout: 10_000 });
      const right = (await page.evaluate('window.__hero')) as { mouse: { x: number; y: number }; push: number };
      expect(right.mouse.x).toBeCloseTo(0.5, 1);
      // range 2 x fit(x, -1, 1) is 0.5 on the left and 1.5 on the right: the site's own arithmetic, moved by the pointer
      expect(left.push).toBeLessThan(right.push - 0.6);
    } finally {
      await page.close();
    }
  }, 120_000);
});
