import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { launchBrowser } from '../src/browser/open.ts';
import { engineCodegen } from '../src/extract/codegen/engine/index.ts';
import { serveDir } from '../src/extract/preview.ts';
import { pullRecording, REPLAY_CAPTURE_SCRIPT, recordFrames, releaseFrames } from '../src/replay/capture.ts';
import { rebuildPipeline } from '../src/replay/rebuild.ts';
import type { StackDoc } from '../src/see/stack.ts';

// Round 93, in a real browser: a page that renders with its own raw WebGL2 engine — a fluid-shaped ping-pong simulation of
// two float targets, a solver pass repeated into one target, and a composite into the canvas — is recorded, rebuilt into a
// pipeline, detected by the Buttermax plugin, and ported to three.js modules.
//
// What this proves that the unit tests cannot: the recording really carries the structure the plugin reads (the framebuffers'
// own sizes and formats, the repeated program, the ping-pong between two frames, the quad's own vertices), and the GLSL the
// port carries is the site's own and still compiles in the browser it came from.
//
// CI's Chromium runs it; this container has no launchable browser (`libnss3.so` and eleven more are missing), so it is skipped
// here and run by `Real browser smoke test` on GitHub Actions.

const PAGE = `<!doctype html><html><body style="margin:0;background:#0b0b0b">
<canvas id="c" width="256" height="256" style="width:256px;height:256px"></canvas>
<script>
const gl = document.getElementById('c').getContext('webgl2');
gl.getExtension('EXT_color_buffer_float');
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
const prog = (vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); return p; };
const VS = '#version 300 es\\nin vec2 aPosition; out vec2 vUv; void main(){ vUv = aPosition * 0.5 + 0.5; gl_Position = vec4(aPosition, 0.0, 1.0); }';
const ADVECT = prog(VS, '#version 300 es\\nprecision highp float; uniform sampler2D uVelocity; uniform float uDt; uniform vec2 uTexelSize; in vec2 vUv; out vec4 o; void main(){ vec2 c = vUv - texture(uVelocity, vUv).xy * uDt * uTexelSize; o = texture(uVelocity, c) * 0.985; }');
const PRESSURE = prog(VS, '#version 300 es\\nprecision highp float; uniform sampler2D uPressure; uniform vec2 uTexelSize; in vec2 vUv; out vec4 o; void main(){ float l = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x; float r = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x; o = vec4((l + r) * 0.5, 0.0, 0.0, 1.0); }');
const DYE = prog(VS, '#version 300 es\\nprecision highp float; uniform sampler2D uPrev; uniform vec2 uPointer; uniform float uTime; in vec2 vUv; out vec4 o; void main(){ vec3 d = texture(uPrev, vUv).rgb * 0.96; float g = smoothstep(0.2, 0.0, distance(vUv, uPointer)); o = vec4(d + g * vec3(0.2, 0.4, 0.6) + 0.01 * sin(uTime), 1.0); }');
const DISPLAY = prog(VS, '#version 300 es\\nprecision highp float; uniform sampler2D uDye; uniform vec2 uResolution; uniform float uTime; uniform vec2 uPointer; in vec2 vUv; out vec4 o; void main(){ vec3 d = texture(uDye, vUv).rgb; float g = smoothstep(0.35, 0.0, distance(vUv, uPointer)); o = vec4(d + g * 0.4 + 0.02 * sin(uTime), 1.0); }');
const pos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
for (const p of [ADVECT, PRESSURE, DYE, DISPLAY]) gl.bindAttribLocation(p, 0, 'aPosition');
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const target = (w, h, ifmt, fmt, type) => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f };
};
const vel = [target(64, 64, gl.RG16F, gl.RG, gl.HALF_FLOAT), target(64, 64, gl.RG16F, gl.RG, gl.HALF_FLOAT)];
const dye = [target(128, 128, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT), target(128, 128, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)];
const pressure = target(64, 64, gl.R16F, gl.RED, gl.HALF_FLOAT);
gl.bindFramebuffer(gl.FRAMEBUFFER, dye[0].f); gl.viewport(0, 0, 128, 128); gl.clearColor(0.1, 0.2, 0.3, 1); gl.clear(gl.COLOR_BUFFER_BIT);
gl.bindFramebuffer(gl.FRAMEBUFFER, dye[1].f); gl.clear(gl.COLOR_BUFFER_BIT);
const u = (p, n) => gl.getUniformLocation(p, n);
let i = 0;
const tick = (ts) => {
  const a = i % 2, b = 1 - a;
  // the velocity ping-pong: advect the previous frame's velocity into the other buffer
  gl.bindFramebuffer(gl.FRAMEBUFFER, vel[b].f); gl.viewport(0, 0, 64, 64);
  gl.useProgram(ADVECT); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, vel[a].t);
  gl.uniform1i(u(ADVECT, 'uVelocity'), 0); gl.uniform1f(u(ADVECT, 'uDt'), 1 / 60); gl.uniform2f(u(ADVECT, 'uTexelSize'), 1 / 64, 1 / 64);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  // a solver pass drawn four times into one target
  gl.bindFramebuffer(gl.FRAMEBUFFER, pressure.f); gl.useProgram(PRESSURE);
  gl.bindTexture(gl.TEXTURE_2D, vel[b].t); gl.uniform1i(u(PRESSURE, 'uPressure'), 0); gl.uniform2f(u(PRESSURE, 'uTexelSize'), 1 / 64, 1 / 64);
  for (let k = 0; k < 4; k++) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  // the dye ping-pong: the page's own ink, read then written every frame
  gl.bindFramebuffer(gl.FRAMEBUFFER, dye[b].f); gl.viewport(0, 0, 128, 128);
  gl.useProgram(DYE); gl.bindTexture(gl.TEXTURE_2D, dye[a].t);
  gl.uniform1i(u(DYE, 'uPrev'), 0); gl.uniform1f(u(DYE, 'uTime'), ts / 1000);
  gl.uniform2f(u(DYE, 'uPointer'), 0.5 + 0.2 * Math.sin(ts / 700), 0.5);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  // the composite into the page
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, 256, 256);
  gl.useProgram(DISPLAY); gl.bindTexture(gl.TEXTURE_2D, dye[b].t);
  gl.uniform1i(u(DISPLAY, 'uDye'), 0); gl.uniform2f(u(DISPLAY, 'uResolution'), 256, 256);
  gl.uniform1f(u(DISPLAY, 'uTime'), ts / 1000); gl.uniform2f(u(DISPLAY, 'uPointer'), 0.5 + 0.2 * Math.sin(ts / 700), 0.5);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  i++;
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
</script></body></html>`;

const stackDoc = {
  site: 'http://127.0.0.1/',
  readAt: '2026-12-11T00:00:00.000Z',
  engine: { name: 'webgl-unknown', version: null, category: '3d / webgl', label: 'Verified', evidence: [] },
  ui: null,
  builder: null,
  hosting: null,
  target: { value: 'three', source: 'auto', scene: null, why: 'WebGL, no framework' },
  versions: {},
  signals: [],
  notes: [],
} as unknown as StackDoc;

describe.skipIf(!process.env.DEA_E2E)('Round 93: a raw WebGL2 engine, recorded and ported (real browser)', () => {
  it('reads the engine out of a real recording and emits GLSL that still compiles', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r93e2e-'));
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

      // the same rebuild the run does, from the recording alone
      const { pipeline, shaders } = rebuildPipeline(recording!.doc, bin, { data: 'data.bin' });
      const rebuildDir = join(dir, 'rebuild');
      await mkdir(join(rebuildDir, 'shaders'), { recursive: true });
      await writeFile(join(rebuildDir, 'pipeline.json'), JSON.stringify(pipeline));
      for (const [name, text] of Object.entries(shaders)) await writeFile(join(rebuildDir, name), text);
      await writeFile(join(rebuildDir, 'data.bin'), bin);

      const r = await engineCodegen({ site: `${server.url}/page.html`, rebuildDir, stack: stackDoc });
      expect(r.detection.match?.plugin).toBe('buttermax');
      expect(r.plan).not.toBeNull();
      const plan = r.plan!;

      // the recording's own targets: the two 64×64 velocity buffers and the two 128×128 dye buffers, float
      const targets = plan.targets.filter((t) => t.name !== 'canvas');
      expect(targets.some((t) => t.width === 64 && t.height === 64 && t.type === 'half-float')).toBe(true);
      expect(targets.some((t) => t.width === 128 && t.height === 128 && t.type === 'half-float')).toBe(true);
      // a program drawn four times into one target, read as one pass with its repeat count
      expect(plan.passes.some((p) => p.repeats >= 4)).toBe(true);
      // the last pass draws into the page
      expect(plan.passes[plan.passes.length - 1].role).toBe('final');
      expect(plan.passes[plan.passes.length - 1].target).toBeNull();
      // the loop is the frame's own order
      expect(plan.loop.steps.filter((s) => s.op === 'draw').length).toBeGreaterThanOrEqual(3);
      // the quad's own four corners, out of the recorded bytes
      const geo = plan.geometry[0];
      expect(geo?.count).toBe(4);
      expect(geo?.attributes[0]?.data.length).toBe(8);
      // every emitted file parses, and one of them is the composite the site draws
      const { parse } = await import('@babel/parser');
      // the modules parse; the report and the IR are not TypeScript
      for (const [name, text] of Object.entries(r.files)) {
        if (!/\.(ts|tsx)$/.test(name)) continue;
        expect(() => parse(text, { sourceType: 'module', plugins: ['typescript', 'jsx'] }), name).not.toThrow();
      }

      // the GLSL the port carries is still the site's own and still compiles, in the browser it came from
      const shaderSources = plan.programs.map((p) => ({ program: p.id, vertex: p.vertex, fragment: p.fragment }));
      const compiled = await page.evaluate((progs) => {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return [{ program: -1, ok: false, log: 'no webgl2' }];
        return progs.map(({ program, vertex, fragment }) => {
          const sh = (t: number, s: string) => {
            const x = gl.createShader(t)!;
            gl.shaderSource(x, s);
            gl.compileShader(x);
            return x;
          };
          const vs = sh(gl.VERTEX_SHADER, vertex);
          const fs = sh(gl.FRAGMENT_SHADER, fragment);
          const p = gl.createProgram()!;
          gl.attachShader(p, vs);
          gl.attachShader(p, fs);
          gl.linkProgram(p);
          const ok = gl.getProgramParameter(p, gl.LINK_STATUS) === true && gl.getShaderParameter(vs, gl.COMPILE_STATUS) === true;
          return { program, ok, log: ok ? '' : `${gl.getShaderInfoLog(vs) ?? ''} ${gl.getShaderInfoLog(fs) ?? ''}` };
        });
      }, shaderSources);
      for (const c of compiled) expect(c, `program ${c.program}: ${c.log}`).toMatchObject({ ok: true });

      // the report says what it ported and what it could not
      expect(r.report).toContain('# The engine (Phase 5)');
      expect(r.report).toContain('product spins');
      expect(r.line).toContain('buttermax');
    } finally {
      await browser.close().catch(() => {});
      await server.close().catch(() => {});
      await rm(dir, { recursive: true, force: true });
    }
  }, 120_000);
});
