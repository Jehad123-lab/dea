import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchBrowser } from '../src/browser/open.ts';
import { HERO_RUNTIME, singletonLayerModule } from '../src/extract/codegen/emit.ts';
import { buildSingletonLayer } from '../src/extract/codegen/singletons.ts';
import { type DecodedBundle, indexBundle } from '../src/extract/codegen/symbols.ts';
import { translateOwner } from '../src/extract/codegen/translate.ts';
import { serveDir } from '../src/extract/preview.ts';

// Round 90 (Phase D), in a real browser: the app's own singleton layer, running.
//
// The unit tests prove what the layer carries and why. This proves the thing the round is for: the layer module parses and runs
// in a browser, it builds the site's own instances, its `init()` runs the site's own init sequence with the kit's renderer glued
// in, it binds the measured page singletons from the host, and the pass's module really reads that one instance — the same
// object, updated by the site's own `update`, following a real pointer through the bus.

const SRC = `const browser$1=new Browser();
class Browser{isMobile=!1;dpr=1}
const math=new MathUtils();
class MathUtils{fit(e,t,r,n,a){return n+(a-n)*(e-t)/(r-t)}}
const helper=new Helper();
class Helper{renderer=null;steps=0;init(e){this.renderer=e,this.steps++}len(e){return e*2}}
const paint=new Paint();
class Paint{value=0;inited=!1;sharedUniforms={u_push:{value:0}};init(){this.inited=!0}update(e){this.sharedUniforms.u_push.value=math.fit(input.mouseXY.x,-1,1,0,2)+helper.len(e)}}
class App{initEngine(){properties.renderer=new WebGLRenderer({canvas:properties.canvas}),helper.init(properties.renderer),paint.init()}}`;

const bundleOf = (): DecodedBundle => ({
  site: 'https://example.test',
  threeRev: '158',
  source: SRC,
  modules: [{ name: '001_bundle.js', start: 0, length: SRC.length, code: SRC, kind: 'app' }],
  classes: ['Browser', 'MathUtils', 'Helper', 'Paint', 'App'].map((name) => ({
    name,
    extends: null,
    library: false,
    start: Math.max(0, SRC.indexOf(`class ${name}`)),
    bytes: 300,
    methods: [] as Array<{ name: string; kind: string }>,
  })),
  shaders: [],
  libraries: [],
});

const PAGE = `<!doctype html>
<html><head><meta charset="utf-8" />
<script type="importmap">{ "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.js" } }</script>
<style>html,body{margin:0;height:100%;background:#111;color:#fff}</style>
</head><body>
<canvas id="c" width="800" height="600"></canvas>
<script type="module">
  const THREE = await import('three');
  const layer = await import('./hero/singletons.js');
  const { createHost } = await import('./hero/runtime.js');
  const { create } = await import('./hero/Paint.js');
  const canvas = document.getElementById('c');
  const renderer = { isRenderer: true, domElement: canvas };
  const gl = { isContext: true };
  const host = createHost(THREE, layer);
  const failed = layer.init({ renderer, canvas, gl, input: host.input, scrollManager: host.scrollManager, properties: host.properties });
  const api = create();
  const state = { pointer: { x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0, vy: 0, inside: false }, scroll: { y: 0, delta: 0 }, viewport: { w: 800, h: 600, dpr: 1 }, ms: 0 };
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
    window.__r90 = {
      three: THREE.REVISION,
      failed,
      layerHasPaint: !!layer.paint,
      sameInstance: api.instance === layer.paint,
      inited: layer.paint.inited,
      helperSteps: layer.helper.steps,
      helperGotRenderer: layer.helper.renderer === renderer,
      busBound: layer.input === host.input && layer.properties === host.properties,
      value: layer.paint.sharedUniforms.u_push.value,
      mouseX: host.input.mouseXY.x,
      frames: (window.__r90 ? window.__r90.frames : 0) + 1,
    };
    requestAnimationFrame(tick);
  };
  tick();
  window.__r90Ready = true;
</script>
</body></html>`;

describe.skipIf(!process.env.DEA_E2E)('Round 90: the app’s own singleton layer on a real page (real browser)', () => {
  let dir = '';
  let server: { url: string; close: () => Promise<void> } | null = null;
  let browser: Awaited<ReturnType<typeof launchBrowser>>['browser'] | null = null;

  beforeAll(async () => {
    const bundle = bundleOf();
    const index = indexBundle(bundle);
    const layer = buildSingletonLayer({ bundle, index, need: ['paint'] });
    const r = translateOwner({ bundle, index, owner: 'Paint', pass: 1, program: 150, layer, candidates: layer.candidates });
    if (!r.ok) throw new Error(`the fixture did not translate: ${r.gap.reason}`);
    if (!layer.accepted.has('paint')) throw new Error(`the layer did not carry paint: ${layer.refused.get('paint')?.reason}`);
    dir = await mkdtemp(join(tmpdir(), 'dea-r90-'));
    await mkdir(join(dir, 'hero'), { recursive: true });
    await writeFile(join(dir, 'index.html'), PAGE);
    await writeFile(join(dir, 'hero', 'singletons.js'), singletonLayerModule(layer));
    await writeFile(join(dir, 'hero', 'runtime.js'), HERO_RUNTIME);
    await writeFile(join(dir, 'hero', 'Paint.js'), r.module.code);
    server = await serveDir(dir);
    browser = (await launchBrowser('chromium', true)).browser;
  }, 120_000);

  afterAll(async () => {
    await server?.close();
    await browser?.close();
    if (dir) await rm(dir, { recursive: true, force: true });
  });

  it('the layer builds the site’s own instances, initialises them with the kit’s renderer, and the pass reads that one instance', async () => {
    const page = await browser?.newPage();
    if (!page || !server) return;
    try {
      await page.setViewportSize({ width: 800, height: 600 });
      await page.goto(server.url, { waitUntil: 'load' });
      await page.waitForFunction('window.__r90Ready === true', null, { timeout: 30_000 });
      await page.waitForFunction('window.__r90 && window.__r90.frames > 3', null, { timeout: 30_000 });
      const s = (await page.evaluate('window.__r90')) as {
        three: string;
        failed: unknown[];
        layerHasPaint: boolean;
        sameInstance: boolean;
        inited: boolean;
        helperSteps: number;
        helperGotRenderer: boolean;
        busBound: boolean;
        value: number;
        mouseX: number;
      };
      // three.js came from the page's own import map, at the revision the bundle declared
      expect(s.three).toBe('158');
      // the site's own init sequence ran, and every statement of it succeeded
      expect(s.failed).toEqual([]);
      expect(s.layerHasPaint).toBe(true);
      expect(s.inited).toBe(true);
      // the kit's renderer is the one the site's own `helper.init(…, )` received — glued, and counted once
      expect(s.helperGotRenderer).toBe(true);
      expect(s.helperSteps).toBe(1);
      // the measured page singletons the layer's code reads are the host's own objects
      expect(s.busBound).toBe(true);
      // the pass's module reads the app's own instance, not a second one
      expect(s.sameInstance).toBe(true);
      // pointer at a quarter across: clip space -0.5, so fit(-0.5, -1, 1, 0, 2) = 0.5, plus the class's own len(dt) = dt * 2
      await page.mouse.move(200, 150);
      await page.waitForFunction('window.__r90.mouseX < -0.4', null, { timeout: 10_000 });
      const left = (await page.evaluate('window.__r90')) as { value: number };
      expect(left.value).toBeGreaterThan(0.4);
      expect(left.value).toBeLessThan(1.1);
      // pointer at three quarters: clip space 0.5, so fit(0.5, -1, 1, 0, 2) = 1.5
      await page.mouse.move(600, 450);
      await page.waitForFunction('window.__r90.mouseX > 0.4', null, { timeout: 10_000 });
      const right = (await page.evaluate('window.__r90')) as { value: number };
      expect(right.value).toBeGreaterThan(left.value + 0.6);
      expect(right.value).toBeLessThan(1.8);
    } finally {
      await page.close();
    }
  }, 120_000);
});
