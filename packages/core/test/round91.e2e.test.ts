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

// Round 91, in a real browser: the three names that kept lusion.co's tunnels on the tape, running.
//
// The unit tests prove each rule against the decoded bundle. This proves the thing the round is for: emitted code that reads a
// library declaration the bundle carries inside a `splittype`-like span, a helper whose `var` is hoisted out of a `for` head, and
// a name the site's own code tests for before using it — all three run in a page, and the pass's own arithmetic follows them.

const LIB = 'var _defaults=extend(base,{}),LineSplitter=function(e){return e.split(/\\s+/)}';
const SRC = `const helper=new Helper();
class Helper{words(e){return LineSplitter(e).length}len(e){return fill(e)}}
function fill(o){for(var t=0,r=0;t<o;t++)r=t+1;return r}
${LIB}
function extend(a,b){return Object.assign(a,b)}
var base={}
const paint=new Paint();
class Paint{sharedUniforms={u_ok:{value:0}};inited=!1;probe(){return typeof OptionalApi!=="undefined"}init(){this.inited=!0}update(){this.sharedUniforms.u_ok.value=helper.words("a b c  d")+helper.len(3)+(OptionalApi===undefined?0:100)}}
class App{initEngine(){helper.words("x"),paint.init()}}`;

const bundleOf = (): DecodedBundle => {
  const classes = ['Helper', 'Paint', 'App'].map((name) => ({
    name,
    extends: null,
    library: false,
    start: Math.max(0, SRC.indexOf(`class ${name}`)),
    bytes: 400,
    methods: [] as Array<{ name: string; kind: string }>,
  }));
  const start = SRC.indexOf(LIB);
  return {
    site: 'https://example.test',
    threeRev: '158',
    source: SRC,
    modules: [{ name: '001_bundle.js', start: 0, length: SRC.length, code: SRC, kind: 'app' }],
    classes,
    shaders: [],
    // the teardown's own record of where the library sits: the declaration the bundle carries, in a `splittype` span
    libraries: start >= 0 ? [{ name: 'splittype', start, bytes: LIB.length }] : [],
  };
};

const PAGE = `<!doctype html>
<html><head><meta charset="utf-8" />
<script type="importmap">{ "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.js" } }</script>
<style>html,body{margin:0;height:100%;background:#111;color:#fff}</style>
</head><body>
<script type="module">
  const THREE = await import('three');
  const layer = await import('./hero/singletons.js');
  const { createHost } = await import('./hero/runtime.js');
  const { create } = await import('./hero/Paint.js');
  const host = createHost(THREE, layer);
  const failed = layer.init({ input: host.input, scrollManager: host.scrollManager, properties: host.properties });
  const api = create();
  const frame = { dt: 1 / 60, time: 0 };
  host.update({ pointer: { x: 0.5, y: 0.5, vx: 0, vy: 0, inside: true }, scroll: { y: 0, delta: 0 }, viewport: { w: 800, h: 600, dpr: 1 } });
  api.update(frame);
  window.__r91 = {
    three: THREE.REVISION,
    failed,
    sameInstance: api.instance === layer.paint,
    inited: layer.paint.inited,
    probe: layer.paint.probe(),
    value: layer.paint.sharedUniforms.u_ok.value,
  };
  window.__r91Ready = true;
</script>
</body></html>`;

describe.skipIf(!process.env.DEA_E2E)('Round 91: a library span, a hoisted `var` and a presence-tested name on a real page', () => {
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
    if (layer.probes.size !== 1) throw new Error(`the layer bound ${layer.probes.size} presence-tested name(s), expected OptionalApi`);
    dir = await mkdtemp(join(tmpdir(), 'dea-r91-'));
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

  it('runs the bundle’s own library declaration, its hoisted `var` and its `undefined`-bound probe, and the pass reads their result', async () => {
    const page = await browser?.newPage();
    if (!page || !server) return;
    try {
      await page.setViewportSize({ width: 800, height: 600 });
      await page.goto(server.url, { waitUntil: 'load' });
      await page.waitForFunction('window.__r91Ready === true', null, { timeout: 30_000 });
      const s = (await page.evaluate('window.__r91')) as {
        three: string;
        failed: unknown[];
        sameInstance: boolean;
        inited: boolean;
        probe: boolean;
        value: number;
      };
      expect(s.three).toBe('158');
      // every statement of the site's own init ran, including the glue
      expect(s.failed).toEqual([]);
      // the pass is the app's own instance, initialised by the site's own `paint.init()`
      expect(s.sameInstance).toBe(true);
      expect(s.inited).toBe(true);
      // the presence test reads `false`: the name the browser does not have is `undefined`, exactly as on the site
      expect(s.probe).toBe(false);
      // "a b c  d" split on whitespace by the bundle's own LineSplitter = 4, the hoisted-`var` helper's fill(3) = 3, and the
      // probe branch adds 0 because the binding is `undefined` — 7, computed by the site's own code in this page
      expect(s.value).toBe(7);
    } finally {
      await page.close();
    }
  }, 120_000);
});
