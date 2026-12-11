import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { launchBrowser } from '../src/browser/open.ts';
import { ContentCache } from '../src/cache.ts';
import { runL4Tools } from '../src/extract/codegen/l4tools.ts';
import { regenerate, verifySiteFolder } from '../src/extract/codegen/regen.ts';
import { serveDir } from '../src/extract/preview.ts';
import { pullRecording, REPLAY_CAPTURE_SCRIPT, recordFrames, releaseFrames } from '../src/replay/capture.ts';
import { rebuildPipeline } from '../src/replay/rebuild.ts';
import { writeFixtureRun } from './fixtures/round94/run.ts';

// Round 94, in a real browser: a page's own WebGL2 frame is recorded, rebuilt into a pipeline, written into a run folder as
// the run would leave it, and then the codebase is generated from that folder alone — no browser for the codegen — and
// checked by v5's L4 rules, `tsc --noEmit` and `biome lint` included.
//
// What this proves that the unit tests cannot: the run folder a real recording produces is enough for `regenerate()`, the
// recording's own numbers reach the engine port (sizes, repeats, the quad), and the code the port writes typechecks and lints
// in a project that has the tools installed.
//
// CI's Chromium runs it; this container has no launchable browser (`libnss3.so` and eleven more are missing), so it is
// skipped here and run by `Real browser smoke test` on GitHub Actions.

const PAGE = `<!doctype html><html><body style="margin:0;background:#0b0b0b">
<canvas id="c" width="256" height="256" style="width:256px;height:256px"></canvas>
<script>
const gl = document.getElementById('c').getContext('webgl2');
gl.getExtension('EXT_color_buffer_float');
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); return p; };
const VS = '#version 300 es\\\\nin vec2 aPosition; out vec2 vUv; void main(){ vUv = aPosition * 0.5 + 0.5; gl_Position = vec4(aPosition, 0.0, 1.0); }';
const SIM = prog(VS, '#version 300 es\\\\nprecision highp float; uniform sampler2D uPrev; uniform float uTime; in vec2 vUv; out vec4 o; void main(){ vec4 p = texture(uPrev, vUv); o = vec4(p.r * 0.97 + 0.01 * sin(uTime), p.g * 0.97, p.b, 1.0); }');
const OUT = prog(VS, '#version 300 es\\\\nprecision highp float; uniform sampler2D uDye; uniform vec2 uResolution; in vec2 vUv; out vec4 o; void main(){ o = vec4(texture(uDye, vUv).rgb, 1.0); }');
const pos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pos);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
for (const p of [SIM, OUT]) gl.bindAttribLocation(p, 0, 'aPosition');
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const target = (w, h) => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f };
};
const dye = [target(128, 128), target(128, 128)];
let i = 0;
const tick = (ts) => {
  const a = i % 2, b = 1 - a;
  gl.bindFramebuffer(gl.FRAMEBUFFER, dye[b].f); gl.viewport(0, 0, 128, 128);
  gl.useProgram(SIM); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dye[a].t);
  gl.uniform1i(gl.getUniformLocation(SIM, 'uPrev'), 0); gl.uniform1f(gl.getUniformLocation(SIM, 'uTime'), ts / 1000);
  for (let k = 0; k < 4; k++) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 256, 256);
  gl.useProgram(OUT); gl.bindTexture(gl.TEXTURE_2D, dye[b].t);
  gl.uniform1i(gl.getUniformLocation(OUT, 'uDye'), 0); gl.uniform2f(gl.getUniformLocation(OUT, 'uResolution'), 256, 256);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  i++;
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
</script></body></html>`;

describe.skipIf(!process.env.DEA_E2E)('Round 94: a recording regenerates and lints, with no browser for the codegen (real browser)', () => {
  it('writes a run from a real recording, generates its codebase, and passes L4 with tsc and biome', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r94e2e-'));
    const { browser } = await launchBrowser('chromium', true);
    const server = await serveDir(dir);
    try {
      await writeFile(join(dir, 'page.html'), PAGE);
      const ctx = await browser.newContext({ viewport: { width: 320, height: 320 } });
      await ctx.addInitScript({ content: REPLAY_CAPTURE_SCRIPT });
      const page = await ctx.newPage();
      await page.goto(`${server.url}/page.html`);
      await page.waitForTimeout(1200);
      const rec = await recordFrames(page, { frames: 2, timeoutMs: 40_000 });
      expect(rec.ok).toBe(true);
      const recording = await pullRecording(page);
      await releaseFrames(page);
      expect(recording).not.toBeNull();
      const bin = new Uint8Array(recording!.bin.buffer, recording!.bin.byteOffset, recording!.bin.byteLength);
      const { pipeline, shaders } = rebuildPipeline(recording!.doc, bin, { data: 'data.bin' });

      // the run folder the extraction would leave: the fixture's design evidence, and the recording's own rebuild
      const runDir = join(dir, '20261211-120000-example-test-dddd4444');
      await writeFixtureRun(runDir);
      await rm(join(runDir, 'public', 'rebuild'), { recursive: true, force: true });
      await mkdir(join(runDir, 'public', 'rebuild', 'shaders'), { recursive: true });
      await writeFile(join(runDir, 'public', 'rebuild', 'pipeline.json'), JSON.stringify(pipeline));
      for (const [name, text] of Object.entries(shaders)) await writeFile(join(runDir, 'public', 'rebuild', name), text);
      await writeFile(join(runDir, 'public', 'rebuild', 'data.bin'), bin);
      await browser.close();

      // from here on nothing opens a browser: the run folder is the evidence, and the stage cache is a folder beside it
      const cache = new ContentCache({ dir: join(dir, 'cache') });
      const r = await regenerate({ runDir, cache });
      expect(Object.keys(r.files).length).toBeGreaterThan(5);
      expect(r.l4?.pass).toBe(true);
      // Whether this page reads as a private engine is the detector's call, not this test's: the plugin's own structure is
      // proven in the unit tests against a recording-shaped pipeline. Here the test asserts that the engine stage ran and
      // said which it was — and, when it matched, that the recording's own numbers reached the port.
      const engine = r.stages.find((s) => s.stage === 'engine');
      expect(engine).toBeDefined();
      if ((engine?.files ?? 0) > 0) {
        expect(r.files['site/engine/buttermax/targets.ts'] ?? '').toContain('width: 128');
        expect(r.files['site/engine/buttermax/loop.ts'] ?? '').toContain('repeats: 4');
      } else {
        // the stage's own line says why: no engine in the recording, or the bar it did not reach
        expect(engine?.line).toMatch(/engine: (none|not identified)/);
      }

      // every module parses, and the generated project typechecks and lints where the tools are installed
      const { parse } = await import('@babel/parser');
      for (const [name, text] of Object.entries(r.files)) {
        if (!/\.(ts|tsx)$/.test(name)) continue;
        expect(() => parse(text, { sourceType: 'module', plugins: ['typescript', 'jsx'] }), name).not.toThrow();
      }
      const tools = await runL4Tools({ dir: join(runDir, 'site') });
      expect(tools.typecheck?.log ?? '').not.toContain('error TS');
      expect(tools.typecheck?.ok).toBe(true);
      expect(tools.lint?.ok).toBe(true);
      const verified = await verifySiteFolder(runDir, tools);
      expect(verified.l4.pass).toBe(true);
      expect(verified.l4.rules.filter((x) => x.status === 'skipped')).toEqual([]);

      // a second regeneration is served from the content-hash cache
      const again = await regenerate({ runDir, cache });
      expect(again.stages.every((s) => s.reused)).toBe(true);
    } finally {
      await browser.close().catch(() => {});
      await server.close().catch(() => {});
      await rm(dir, { recursive: true, force: true });
    }
  }, 180_000);
});
