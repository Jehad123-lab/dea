import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { detectEngine, scoreSignals } from '../src/extract/codegen/engine/detect.ts';
import { filterOf, formatOf, glslUniforms, glslVersionOf, programName, targetsOf, threeMarkersOf } from '../src/extract/codegen/engine/evidence.ts';
import { engineCodegen } from '../src/extract/codegen/engine/index.ts';
import type { EngineEvidence, EngineStack } from '../src/extract/codegen/engine/types.ts';
import type { PipelineDoc } from '../src/replay/rebuild.ts';
import type { StackDoc } from '../src/see/stack.ts';

// Round 93 (DEA v5 phase 5): the custom-engine plugin architecture, and the Buttermax plugin — a private WebGL2 engine detected
// from its own calls and ported to three.js.
//
// Every test here is one of the phase's promises: a detection rests on measured structure and says which; a site that renders
// with three.js is *not* ported (its own raw GLSL does not make it a custom engine); the site's shaders, targets, pass order,
// repeats and ping-pong pairs are carried exactly; the measured clocks and input links are the only drivers; and what the
// recording does not hold (a product sprite sheet, a route transition, a mesh) is a named gap, never a stand-in.

// ---- the fixture: a Buttermax-shaped fluid engine, as a run would have recorded it -----------------------------------------

const VERT = `#version 300 es
precision highp float;
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAG_ADVECT = `#version 300 es
precision highp float;
uniform sampler2D uVelocity;
uniform float uDt;
uniform float uDissipation;
uniform vec2 uTexelSize;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 coord = vUv - texture(uVelocity, vUv).xy * uDt * uTexelSize * 128.0;
  fragColor = texture(uVelocity, coord) * uDissipation;
}
`;

const FRAG_PRESSURE = `#version 300 es
precision highp float;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexelSize;
in vec2 vUv;
out vec4 fragColor;
void main() {
  float l = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
  float r = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
  fragColor = vec4((l + r - texture(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}
`;

// the site's own apostrophe and backtick, kept: the emitted module must carry them and still be valid TypeScript
const FRAG_DISPLAY = `#version 300 es
precision highp float;
// the site's \`display\` pass — it inks the dye into the page
uniform sampler2D uDye;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uPointer;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 dye = texture(uDye, vUv).rgb;
  fragColor = vec4(dye * smoothstep(1.0, 0.0, distance(vUv, uPointer)), 1.0);
}
`;

const STATE = {
  blend: null,
  depth: { test: false, write: false, func: 515 },
  cull: { face: 1029, front: 2305 },
  colorMask: [true, true, true, true],
  stencil: null,
  polygonOffset: null,
  alphaToCoverage: false,
};

/** A texture as the recording writes one: its own level-0 size and internal format. */
const texture = (id: number, w: number, h: number, ifmt: number, linear = true) => ({
  id,
  target: 3553,
  params: { '10240': linear ? 9729 : 9728, '10241': linear ? 9729 : 9728 },
  levels: [{ level: 0, face: 0, ifmt, w, h, d: 1 }],
  comp: [],
});

const framebuffer = (id: number, tex: number) => ({
  id,
  atts: [{ a: 36064, type: 5890, tex, level: 0, face: 0, layer: 0, texTarget: 3553 }],
  draw: [36064, 0, 0, 0, 0, 0, 0, 0],
  read: 36064,
});

const ATTR = { name: 'aPosition', buf: 401, size: 2, type: 5126, norm: false, stride: 8, off: 0, div: 1, int: false };

const draw = (o: {
  pass: number;
  material: number;
  target: number;
  uniforms?: Record<string, import('../src/replay/rebuild.ts').UniformValue>;
  count?: number;
  mode?: number;
}) => ({
  op: 'draw' as const,
  pass: o.pass,
  frame: 1,
  cmd: 0,
  material: o.material,
  mode: mode(),
  first: 0,
  count: o.count ?? 4,
  instances: 1,
  index: null,
  attrs: [ATTR],
  target: o.target,
  viewport: [0, 0, 128, 128],
  scissor: null,
  camera: null,
  model: null,
  uniforms: o.uniforms ?? {},
});

function mode(): number {
  return 5;
}

/** The recording a Buttermax-shaped page would leave: a velocity/dye fluid, a pressure solver, a display pass. */
function fluidPipeline(): PipelineDoc {
  return {
    version: 1,
    glVersion: 2,
    url: 'https://buttermax.net/',
    at: '2026-12-11T00:00:00.000Z',
    data: 'data.bin',
    canvas: { w: 1440, h: 900, cssW: 1440, cssH: 900, x: 0, y: 0, style: {} },
    attrs: { alpha: false, antialias: false },
    extensions: ['EXT_color_buffer_float'],
    resources: {
      textures: [
        texture(201, 128, 128, 33327, false),
        texture(202, 128, 128, 33327, false),
        texture(203, 128, 128, 33325, false),
        texture(211, 512, 512, 34842),
        texture(212, 512, 512, 34842),
        texture(220, 1024, 1024, 32856),
      ],
      renderbuffers: [],
      samplers: [],
      framebuffers: [framebuffer(301, 201), framebuffer(302, 202), framebuffer(303, 203), framebuffer(311, 211), framebuffer(312, 212)],
      buffers: [{ id: 401, kind: 'array', usage: 35044, o: 0, l: 32 }],
    },
    materials: [
      {
        id: 0,
        program: 501,
        name: 'program #501',
        vertex: 'shaders/program-501.vert',
        fragment: 'shaders/program-501.frag',
        state: STATE,
        uniforms: { uVelocity: { tex: 202, kind: '2d' }, uDt: 0.0166, uDissipation: 0.985, uTexelSize: [1 / 128, 1 / 128] },
        builtins: [],
      },
      {
        id: 1,
        program: 502,
        name: 'program #502',
        vertex: 'shaders/program-502.vert',
        fragment: 'shaders/program-502.frag',
        state: STATE,
        uniforms: { uPressure: { tex: 201, kind: '2d' }, uDivergence: { tex: 203, kind: '2d' }, uTexelSize: [1 / 128, 1 / 128] },
        builtins: [],
      },
      {
        id: 2,
        program: 503,
        name: 'program #503',
        vertex: 'shaders/program-503.vert',
        fragment: 'shaders/program-503.frag',
        state: STATE,
        uniforms: { uDye: { tex: 211, kind: '2d' }, uResolution: [1440, 900], uTime: 0, uPointer: [0.5, 0.5] },
        builtins: [],
      },
    ],
    cameras: [],
    passes: [
      {
        index: 0,
        frame: 1,
        role: 'simulation step (feedback: reads its previous result)',
        why: 'a full-screen draw into a render target that reads its pair',
        target: 'render target 128×128 RG16F (tex#201)',
        programs: ['program #501 (uVelocity, uDt, …)'],
      },
      {
        index: 1,
        frame: 1,
        role: 'solver iteration',
        why: 'the same program is drawn into one target repeatedly',
        target: 'render target 128×128 R16F (tex#203)',
        programs: ['program #502 (uPressure, uDivergence)'],
      },
      {
        index: 2,
        frame: 1,
        role: 'composite (the final picture)',
        why: 'the last draw into the default framebuffer',
        target: 'canvas',
        programs: ['program #503 (uDye, uResolution)'],
      },
    ],
    frames: [
      {
        steps: [
          {
            op: 'clear',
            pass: -1,
            frame: 0,
            target: 301,
            bits: 17664,
            color: [0, 0, 0, 0],
            depth: 1,
            stencil: 0,
            colorMask: [true, true, true, true],
            depthMask: true,
            stencilMask: 0,
            scissor: null,
          },
          draw({ pass: 0, material: 0, target: 301 }),
          draw({ pass: 2, material: 2, target: 0 }),
        ],
      },
      {
        steps: [
          {
            op: 'clear',
            pass: -1,
            frame: 1,
            target: 301,
            bits: 17664,
            color: [0, 0, 0, 0],
            depth: 1,
            stencil: 0,
            colorMask: [true, true, true, true],
            depthMask: true,
            stencilMask: 0,
            scissor: null,
          },
          draw({ pass: 0, material: 0, target: 301 }),
          ...Array.from({ length: 10 }, () => draw({ pass: 1, material: 1, target: 303 })),
          draw({ pass: 2, material: 2, target: 0 }),
        ],
      },
    ],
    clocks: [{ program: 503, uniform: 'uTime', base: 0, rate: 0.001 }],
    feedback: [{ pass: 0, material: 0, program: 501, target: 301, pair: 302, reads: [202], mode: 'pingpong', moved: 2 }],
    inputs: [
      { program: 503, uniform: 'uPointer', component: 0, kind: 'pointer', axis: 'x', scale: 1, offset: 0, k: 0.15, r: 0.94, source: 'measured' },
      { program: 503, uniform: 'uPointer', component: 1, kind: 'pointer', axis: 'y', scale: 1, offset: 0, k: 0.15, r: 0.91, source: 'measured' },
      { program: 501, uniform: 'uDt', component: 0, kind: 'viewport', axis: 'height', scale: 1, offset: 0, k: 1, r: 0, source: 'name' },
    ],
    viewport: { w: 1440, h: 900 },
    toneMappingExposure: null,
    labels: {},
  } as unknown as PipelineDoc;
}

/** The site's own quad: four corners in a triangle strip, in one float buffer. */
function quadBin(): Uint8Array {
  return new Uint8Array(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]).buffer);
}

const SHADERS: Record<string, string> = {
  'shaders/program-501.vert': VERT,
  'shaders/program-501.frag': FRAG_ADVECT,
  'shaders/program-502.vert': VERT,
  'shaders/program-502.frag': FRAG_PRESSURE,
  'shaders/program-503.vert': VERT,
  'shaders/program-503.frag': FRAG_DISPLAY,
};

/** A run's `public/rebuild` folder on disk: pipeline.json, the shaders and the recorded vertex bytes. */
async function writeRun(pipeline: PipelineDoc, shaders: Record<string, string> = SHADERS, bin: Uint8Array = quadBin()): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'dea-r93-'));
  await writeFile(join(dir, 'pipeline.json'), JSON.stringify(pipeline));
  for (const [rel, text] of Object.entries(shaders)) {
    await mkdir(join(dir, rel, '..'), { recursive: true });
    await writeFile(join(dir, rel), text);
  }
  await writeFile(join(dir, 'data.bin'), bin);
  return dir;
}

/** The stack reader's answer: a custom-engine page identifies no 3D library. */
const stackOf = (engine: { name: string; version: string | null } | null): StackDoc =>
  ({
    site: 'https://buttermax.net/',
    readAt: '2026-12-11T00:00:00.000Z',
    engine: engine ? { name: engine.name, version: engine.version, category: '3d / webgl', label: 'Verified', evidence: [] } : null,
    ui: { name: 'react', version: '18.2.0', category: 'ui framework', label: 'Verified', evidence: [] },
    builder: { name: 'next', version: '13.4.5', category: 'builder', label: 'Verified', evidence: [] },
    hosting: null,
    target: { value: 'next', source: 'auto', scene: null, why: 'Next.js is on the page' },
    versions: {},
    signals: [],
    notes: [],
  }) as unknown as StackDoc;

const UNKNOWN_STACK: EngineStack = { engine: { name: 'webgl-unknown', version: null }, framework: 'next', libraries: [] };
const THREE_STACK: EngineStack = { engine: { name: 'three', version: '0.155.0' }, framework: 'next', libraries: [] };

const evidenceOf = (pipeline: PipelineDoc | null, stack: EngineStack | null = UNKNOWN_STACK): EngineEvidence => ({
  site: 'https://buttermax.net/',
  pipeline,
  stack,
  data: quadBin(),
  shaders: [
    { program: 501, vertex: VERT, fragment: FRAG_ADVECT },
    { program: 502, vertex: VERT, fragment: FRAG_PRESSURE },
    { program: 503, vertex: VERT, fragment: FRAG_DISPLAY },
  ],
});

describe('Round 93: engine detection rests on measured structure', () => {
  it('chooses the Buttermax plugin for a raw WebGL2 fluid recording, and says which signals carried it', () => {
    const d = detectEngine(evidenceOf(fluidPipeline()));
    expect(d.match?.plugin).toBe('buttermax');
    expect(d.match?.family).toBe('hydra-like raw WebGL2');
    expect(d.match?.confidence).toBe('likely');
    const ids = d.signals.map((s) => s.id);
    expect(ids).toContain('no-three');
    expect(ids).toContain('stateful-loop');
    expect(ids).toContain('iterated-program');
    expect(ids).toContain('half-float-targets');
    // a name is recorded and never counted
    expect(d.signals.find((s) => s.id === 'fluid-names')?.strength).toBe('weak');
    const { score, strong } = scoreSignals(d.signals);
    expect(strong).toBeGreaterThanOrEqual(2);
    expect(score).toBeGreaterThanOrEqual(7);
  });

  it('does not port a site whose renderer is three.js, even when its shaders are raw GLSL with no three.js chunk', () => {
    // lusion.co's recording is exactly this shape: its own shaders, its own ping-pong, but the bundle identifies three.js
    const d = detectEngine(evidenceOf(fluidPipeline(), THREE_STACK));
    expect(d.match).toBeNull();
    expect(d.rejected[0].reason).toContain('ruled out');
    expect(d.signals.find((s) => s.id === 'stack-three')?.strength).toBe('strong');
    expect(d.signals.some((s) => s.id === 'no-three')).toBe(false);
  });

  it('reads three.js’s own markers in the programs when the stack reader said nothing', () => {
    const pipeline = fluidPipeline();
    pipeline.materials[0].builtins = ['projectionMatrix', 'modelViewMatrix'];
    const frag = `#version 300 es\n#include <common>\nvoid main() {}\n`;
    const ev = evidenceOf(pipeline, null);
    ev.shaders = ev.shaders.map((s) => (s.program === 501 ? { ...s, fragment: frag } : s));
    const marks = threeMarkersOf(ev);
    expect(marks.includes).toBe(1);
    expect(marks.materialsWithBuiltins).toBe(1);
    expect(marks.builtins).toEqual(expect.arrayContaining(['projectionMatrix', 'modelViewMatrix']));
    expect(detectEngine(ev).match).toBeNull();
  });

  it('does not claim an engine when the stateful loop is missing: the bar is reported, not lowered', () => {
    const pipeline = fluidPipeline();
    pipeline.feedback = [];
    const d = detectEngine(evidenceOf(pipeline));
    expect(d.match).toBeNull();
    expect(d.rejected[0].reason).toContain('stateful-loop');
    // the signals it did see are still reported, so a reader can look at them
    expect(d.signals.map((s) => s.id)).toContain('webgl2');
  });

  it('says what a signal read, not just that it fired', () => {
    const d = detectEngine(evidenceOf(fluidPipeline()));
    const stateful = d.signals.find((s) => s.id === 'stateful-loop');
    expect(stateful?.detail).toContain('state lives in a render target');
    expect(stateful?.ev).toBe('pipeline.json feedback[] (program-501: target-201↔target-202)');
  });
});

describe('Round 93: the plugin extracts the engine’s own concepts', () => {
  it('maps the recording’s render targets: size, internal format, type and filtering', () => {
    const t = targetsOf(fluidPipeline());
    const velocity = t.find((x) => x.name === 'target-201');
    const dye = t.find((x) => x.name === 'target-211');
    expect(velocity).toMatchObject({ width: 128, height: 128, format: 'RG16F', type: 'half-float', filter: 'nearest' });
    expect(dye).toMatchObject({ width: 512, height: 512, format: 'RGBA16F', type: 'half-float', filter: 'linear' });
    expect(t[0]).toMatchObject({ name: 'canvas', width: 1440, height: 900 });
    expect(formatOf(34842)).toEqual({ format: 'RGBA16F', type: 'half-float' });
    expect(filterOf(9729, 9729)).toBe('linear');
    expect(filterOf(9728, 9728)).toBe('nearest');
  });

  it('keeps the site’s GLSL byte for byte, and its GLSL3 version', async () => {
    const dir = await writeRun(fluidPipeline(), SHADERS);
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    expect(r.plan?.programs.find((p) => p.id === 503)?.fragment).toBe(FRAG_DISPLAY);
    expect(r.plan?.programs.every((p) => p.glslVersion === 3)).toBe(true);
    expect(glslVersionOf('#version 300 es\nvoid main(){}', '')).toBe(3);
    expect(glslVersionOf('void main(){}', '')).toBe(1);
    const emitted = r.files['site/engine/buttermax/programs/Program503.ts'];
    expect(emitted).toContain('uniform sampler2D uDye;');
    expect(emitted).toContain('display');
    expect(emitted).toContain('glslVersion: 1 | 3 = 3');
  });

  it('reads each uniform’s GLSL type from the site’s own source', () => {
    const u = glslUniforms(VERT, FRAG_ADVECT);
    expect(u.get('uVelocity')).toEqual({ type: 'sampler2D', array: null });
    expect(u.get('uTexelSize')).toEqual({ type: 'vec2', array: null });
    expect(u.get('uDissipation')).toEqual({ type: 'float', array: null });
  });

  it('classifies a sampler, a clock, a measured input, a name-based reading and a size uniform — each by its evidence', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    const byName = (id: number, name: string) => r.plan?.programs.find((p) => p.id === id)?.uniforms.find((u) => u.name === name);
    expect(byName(501, 'uVelocity')).toMatchObject({ role: 'sampler', target: 'target-202' });
    expect(byName(503, 'uTime')).toMatchObject({ role: 'clock', clock: { base: 0, rate: 0.001 } });
    expect(byName(503, 'uPointer')?.role).toBe('input');
    expect(byName(503, 'uPointer')?.inputs?.map((i) => i.axis)).toEqual(['x', 'y']);
    // a name-based reading is not a measurement: the uniform keeps its value and is never driven
    expect(byName(501, 'uDt')?.role).toBe('unknown');
    expect(byName(501, 'uDissipation')?.role).toBe('constant');
    // the texel size equals one texel of a 128×128 target: arithmetic on two measured numbers
    expect(byName(501, 'uTexelSize')).toMatchObject({ role: 'viewport', sizeOf: 'target-201', sizeKind: 'texel' });
  });

  it('keeps the frame’s own passes: the simulation, the repeated solver, the final composite', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    const passes = r.plan?.passes ?? [];
    expect(passes.map((p) => [p.program, p.target, p.repeats, p.role])).toEqual([
      [501, 'target-201', 1, 'simulation'],
      [502, 'target-203', 10, 'layer'],
      [503, null, 1, 'final'],
    ]);
    // the recording’s own words for why
    expect(passes[0].roleWhy).toContain('reads its pair');
    // the ping-pong the feedback reader measured
    expect(passes[0].swaps).toEqual([['target-201', 'target-202']]);
    expect(passes[0].samplers).toEqual({ uVelocity: 'target-202' });
  });

  it('writes the loop in the frame’s order: the clear first, the composite last, the solver’s ten repeats as one step', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    const steps = r.plan?.loop.steps ?? [];
    expect(steps[0]).toMatchObject({ op: 'clear', target: 'target-201', bits: 17664 });
    expect(steps).toHaveLength(4);
    expect(steps[2]).toMatchObject({ op: 'draw', program: 502, target: 'target-203', repeats: 10 });
    expect(steps[3]).toMatchObject({ op: 'draw', program: 503, target: null });
    expect(steps[1]).toMatchObject({ op: 'draw', program: 501, swaps: [['target-201', 'target-202']] });
  });

  it('carries the site’s own quad vertices out of the recorded bytes', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    const geo = r.plan?.geometry.find((g) => g.program === 501);
    expect(geo?.attributes[0]).toMatchObject({ name: 'aPosition', itemSize: 2, data: [-1, -1, 1, -1, -1, 1, 1, 1] });
    expect(geo?.mode).toBe('triangle-strip');
    expect(geo?.kind).toBe('triangles');
    expect(geo?.count).toBe(4);
  });

  it('refuses a real mesh with its size, instead of drawing a stand-in quad', async () => {
    const pipeline = fluidPipeline();
    pipeline.frames[1].steps[1] = draw({ pass: 0, material: 0, target: 301, count: 1024 });
    const dir = await writeRun(pipeline);
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    expect(r.plan?.geometry.some((g) => g.program === 501)).toBe(false);
    expect(r.plan?.gaps.some((g) => g.what.includes('draws a mesh of 1024 vertices'))).toBe(true);
  });

  it('names what the recording does not hold: the product spins and the route transition', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    const gaps = (r.plan?.gaps ?? []).map((g) => g.what).join('\n');
    expect(gaps).toContain('product spins');
    expect(gaps).toContain('dot transition');
    // and the honest reason, not a promise
    expect(r.plan?.gaps.find((g) => g.what.includes('product spins'))?.next).toContain('a capture per canvas');
  });
});

describe('Round 93: the port is three.js modules the site can keep', () => {
  it('writes every file with its evidence header, and every file parses', async () => {
    const { parse } = await import('@babel/parser');
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    const files = Object.entries(r.files).filter(([f]) => f.startsWith('site/engine/'));
    expect(files.length).toBeGreaterThanOrEqual(10);
    for (const [name, text] of files) {
      if (name.endsWith('.json')) {
        expect(JSON.parse(text).note, name).toContain('every field is measured');
        continue;
      }
      expect(text.slice(0, 200), name).toMatch(/@evidence (measured|port|glue|decoded|choice):/);
      expect(() => parse(text, { sourceType: 'module', plugins: ['typescript', 'jsx'] }), name).not.toThrow();
    }
    const targets = r.files['site/engine/buttermax/targets.ts'];
    expect(targets).toContain("name: 'target-201', width: 128, height: 128");
    expect(targets).toContain('THREE.RGFormat, type: THREE.HalfFloatType');
    expect(targets).toContain('THREE.NearestFilter');
    expect(targets).toContain("pair: 'target-202'");
    const loop = r.files['site/engine/buttermax/loop.ts'];
    expect(loop).toContain('repeats: 10');
    expect(loop).toContain("swaps: [['target-201', 'target-202']]");
    const program = r.files['site/engine/buttermax/programs/Program501.ts'];
    expect(program).toContain('uDissipation');
    expect(program).toContain('uVelocity: { value: null as THREE.Texture | null }');
    expect(program).toContain('samplers');
    expect(program).not.toContain("kind: 'viewport', component: 0, base"); // no invented clock on uDt
  });

  it('drives only the uniform the run proved, and leaves the rest at the page’s own value', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    const display = r.files['site/engine/buttermax/programs/Program503.ts'];
    expect(display).toContain("kind: 'clock', component: 0, base: 0, rate: 0.001");
    expect(display).toContain("kind: 'pointer', component: 0, axis: 'x', scale: 1, offset: 0, k: 0.15");
    const advect = r.files['site/engine/buttermax/programs/Program501.ts'];
    expect(advect).not.toContain("kind: 'viewport', component: 0, sizeOf: 'target-201'"); // uTexelSize is a size uniform, so…
    expect(advect).toContain("kind: 'size', component: 0, sizeOf: 'target-201', sizeKind: 'texel'");
  });

  it('writes the IR beside the modules, so a later round can read what this one decided', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    const ir = JSON.parse(r.files['site/engine/buttermax/engine.json']);
    expect(ir.schema).toBe('dea.engine/1');
    expect(ir.engine.id).toBe('buttermax');
    expect(ir.programs).toHaveLength(3);
    expect(ir.loop.steps).toHaveLength(4);
    expect(r.line).toContain('3 program(s), 5 target(s), 3 pass(es)');
  });

  it('reports the port in dea/engine.md: the concept table, the passes, and the gaps by name', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    expect(r.report).toContain('# The engine (Phase 5)');
    expect(r.report).toContain('| uniformBlock |');
    expect(r.report).toContain('| program |');
    expect(r.report).toContain('product spins');
    expect(r.report).toContain('the site’s own engine (that engine is not on npm and is not copied)');
    expect(r.files['site/dea/engine.md']).toBe(r.report);
  });
});

describe('Round 93: the stage’s own edges', () => {
  it('writes the report and no files when the run has no recording', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r93-'));
    const r = await engineCodegen({ site: 'https://example.com/', rebuildDir: dir, stack: null });
    await rm(dir, { recursive: true, force: true });
    expect(r.plan).toBeNull();
    expect(Object.keys(r.files)).toHaveLength(0);
    expect(r.report).toContain('no pipeline.json was read');
    expect(r.line).toBe('engine: none in the recording');
  });

  it('writes nothing and says so when the stage is turned off', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }), only: 'off' });
    await rm(dir, { recursive: true, force: true });
    expect(r.plan).toBeNull();
    expect(Object.keys(r.files)).toHaveLength(0);
    expect(r.report).toContain('turned off');
    expect(r.line).toContain('turned off');
  });

  it('names the plugins this build has when the one asked for does not exist', async () => {
    const dir = await writeRun(fluidPipeline());
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }), only: 'unity' });
    await rm(dir, { recursive: true, force: true });
    expect(r.plan).toBeNull();
    expect(r.detection.rejected[0].reason).toContain('no engine plugin is called unity');
    expect(r.detection.rejected[0].reason).toContain('buttermax');
  });

  it('reports a missing shader as a gap and leaves the program out', async () => {
    const shaders = { ...SHADERS };
    delete shaders['shaders/program-502.frag'];
    const dir = await writeRun(fluidPipeline(), shaders);
    const r = await engineCodegen({ site: 'https://buttermax.net/', rebuildDir: dir, stack: stackOf({ name: 'webgl-unknown', version: null }) });
    await rm(dir, { recursive: true, force: true });
    expect(r.plan?.programs.map((p) => p.id)).toEqual([501, 503]);
    expect(r.plan?.gaps.some((g) => g.what.includes('program #502 has no readable GLSL'))).toBe(true);
  });

  it('declines the real lusion.co recording, whose own shaders are raw but whose renderer is three.js', async () => {
    const r = await engineCodegen({
      site: 'https://lusion.co/',
      rebuildDir: join(process.cwd(), 'demo', 'kits', 'lusion', 'public', 'rebuild'),
      stack: stackOf({ name: 'three', version: '0.155.0' }),
    });
    expect(r.plan).toBeNull();
    expect(Object.keys(r.files)).toHaveLength(0);
    expect(r.report).toContain('renders with **three 0.155.0**');
    expect(r.detection.rejected[0].reason).toContain('ruled out');
  });

  it('names each program `program-<id>` and its module `Program<id>`, an org: choice on the recording’s own id', () => {
    expect(programName(120)).toBe('program-120');
  });
});
