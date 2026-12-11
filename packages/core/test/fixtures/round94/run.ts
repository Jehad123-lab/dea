import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// Round 94's fixture run: the folder one extraction leaves, written by hand so the Phase 6 tests and the CI gate read the
// same evidence without a browser. It holds the four things the codegen stages read — the design evidence Phase 4 was given,
// the recording Phase 5 reads, the kit's shader modules, and `kit/codegen-inputs.json` (the stage inputs this round saves) —
// and nothing else. Every value below is a fixture's, not a site's.

const VERT = `#version 300 es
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
uniform vec2 uTexelSize;
in vec2 vUv;
out vec4 fragColor;
void main() {
  fragColor = texture(uVelocity, vUv - texture(uVelocity, vUv).xy * uDt * uTexelSize);
}
`;

const FRAG_DISPLAY = `#version 300 es
precision highp float;
uniform sampler2D uDye;
uniform vec2 uResolution;
in vec2 vUv;
out vec4 fragColor;
void main() {
  fragColor = vec4(texture(uDye, vUv).rgb, 1.0);
}
`;

const SHEET = `:root {
  --space-2: 0.75rem;
  --ink: #111111;
  --goal-width: 64rem;
}
body { margin: 0; color: var(--ink); }
#home-goal { padding: var(--space-2); max-width: var(--goal-width); }
#home-goal h1 { font-size: 3rem; line-height: 1; }
.card { display: block; padding: var(--space-2); }
@media (max-width: 48rem) { #home-goal { padding: 0.5rem; } }
`;

const DOM = {
  schema: 'dea.dom/1',
  url: 'https://example.test/',
  viewport: { width: 1440, height: 900 },
  document: { width: 1440, height: 1800 },
  truncated: false,
  counts: { elements: 12, sections: 2, links: 2, images: 0 },
  elements: [
    { i: 0, p: -1, d: 1, tag: 'html', id: '', cls: [], role: '', label: '', rect: [0, 0, 1440, 1800], text: '', href: '', src: '', alt: '' },
    { i: 1, p: 0, d: 2, tag: 'body', id: '', cls: [], role: '', label: '', rect: [0, 0, 1440, 1800], text: '', href: '', src: '', alt: '' },
    { i: 2, p: 1, d: 3, tag: 'header', id: 'site-header', cls: ['header'], role: '', label: '', rect: [0, 0, 1440, 80], text: '', href: '', src: '', alt: '' },
    {
      i: 3,
      p: 2,
      d: 4,
      tag: 'a',
      id: '',
      cls: [],
      role: '',
      label: '',
      rect: [20, 20, 60, 20],
      text: 'Works',
      href: 'https://example.test/works',
      src: '',
      alt: '',
    },
    { i: 4, p: 1, d: 3, tag: 'main', id: '', cls: [], role: '', label: '', rect: [0, 80, 1440, 1600], text: '', href: '', src: '', alt: '' },
    {
      i: 5,
      p: 4,
      d: 4,
      tag: 'section',
      id: 'home-goal',
      cls: ['goal', 'hero'],
      role: '',
      label: '',
      rect: [0, 100, 1440, 800],
      text: '',
      href: '',
      src: '',
      alt: '',
    },
    { i: 6, p: 5, d: 5, tag: 'h1', id: '', cls: [], role: '', label: '', rect: [100, 160, 800, 120], text: 'Build what moves', href: '', src: '', alt: '' },
    {
      i: 7,
      p: 5,
      d: 5,
      tag: 'p',
      id: '',
      cls: [],
      role: '',
      label: '',
      rect: [100, 300, 600, 40],
      text: 'A studio for the web that moves.',
      href: '',
      src: '',
      alt: '',
    },
    { i: 8, p: 5, d: 5, tag: 'div', id: '', cls: ['card'], role: '', label: '', rect: [100, 400, 300, 200], text: '', href: '', src: '', alt: '' },
    { i: 9, p: 8, d: 6, tag: 'p', id: '', cls: [], role: '', label: '', rect: [120, 420, 260, 30], text: 'First card', href: '', src: '', alt: '' },
    { i: 10, p: 8, d: 6, tag: 'div', id: '', cls: ['card'], role: '', label: '', rect: [420, 400, 300, 200], text: '', href: '', src: '', alt: '' },
    { i: 11, p: 10, d: 7, tag: 'p', id: '', cls: [], role: '', label: '', rect: [440, 420, 260, 30], text: 'Second card', href: '', src: '', alt: '' },
  ],
};

const ROUTES = {
  schema: 'dea.routes/1',
  url: 'https://example.test/',
  home: '/',
  links: 1,
  captured: 2,
  limits: [],
  routes: [
    {
      path: '/',
      url: 'https://example.test/',
      source: 'home',
      text: '',
      content: {
        path: '/',
        url: 'https://example.test/',
        status: 200,
        title: 'Example Studio',
        description: 'A studio for the web that moves.',
        lang: 'en',
        headings: [{ level: 1, text: 'Build what moves' }],
        paragraphs: ['A studio for the web that moves.'],
        images: [],
        links: [{ href: 'https://example.test/works', text: 'Works' }],
        captured: true,
        error: null,
        framework: null,
      },
    },
    {
      path: '/works',
      url: 'https://example.test/works',
      source: 'link',
      text: 'Works',
      content: {
        path: '/works',
        url: 'https://example.test/works',
        status: 200,
        title: 'Works — Example Studio',
        description: '',
        lang: 'en',
        headings: [{ level: 1, text: 'Works' }],
        paragraphs: ['Selected work from the studio.'],
        images: [{ src: 'https://example.test/works/atlas.png', alt: 'Atlas' }],
        links: [{ href: 'https://example.test/works/atlas', text: 'Atlas' }],
        captured: true,
        error: null,
        framework: null,
      },
    },
  ],
};

const STACK = {
  site: 'https://example.test/',
  readAt: '2026-12-11T00:00:00.000Z',
  engine: { name: 'webgl-unknown', version: null, category: '3d / webgl', label: 'Verified', evidence: [] },
  ui: null,
  builder: null,
  hosting: null,
  target: { value: 'three', source: 'auto', scene: null, why: 'WebGL, no framework' },
  versions: {},
  signals: [],
  notes: [],
};

const STATE = {
  blend: null,
  depth: { test: false, write: false, func: 515 },
  cull: { face: 1029, front: 2305 },
  colorMask: [true, true, true, true],
  stencil: null,
  polygonOffset: null,
  alphaToCoverage: false,
};

const texture = (id: number, w: number, h: number, ifmt: number) => ({
  id,
  target: 3553,
  params: { '10240': 9728, '10241': 9728 },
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

const draw = (o: { pass: number; material: number; target: number; uniforms?: Record<string, unknown> }) => ({
  op: 'draw' as const,
  pass: o.pass,
  frame: 1,
  cmd: 0,
  material: o.material,
  mode: 5,
  first: 0,
  count: 4,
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

const clear = (target: number) => ({
  op: 'clear' as const,
  pass: -1,
  frame: 0,
  target,
  bits: 17664,
  color: [0, 0, 0, 0],
  depth: 1,
  stencil: 0,
  colorMask: [true, true, true, true],
  depthMask: true,
  stencilMask: 0,
  scissor: null,
});

function pipeline(): unknown {
  return {
    version: 1,
    glVersion: 2,
    url: 'https://example.test/',
    at: '2026-12-11T00:00:00.000Z',
    data: 'data.bin',
    canvas: { w: 1440, h: 900, cssW: 1440, cssH: 900, x: 0, y: 0, style: {} },
    attrs: { alpha: false, antialias: false },
    extensions: ['EXT_color_buffer_float'],
    resources: {
      textures: [texture(201, 128, 128, 33327), texture(202, 128, 128, 33327), texture(211, 512, 512, 34842)],
      renderbuffers: [],
      samplers: [],
      framebuffers: [framebuffer(301, 201), framebuffer(302, 202), framebuffer(311, 211)],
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
        uniforms: { uVelocity: { tex: 202, kind: '2d' }, uDt: 0.0166, uTexelSize: [1 / 128, 1 / 128] },
        builtins: [],
      },
      {
        id: 1,
        program: 502,
        name: 'program #502',
        vertex: 'shaders/program-502.vert',
        fragment: 'shaders/program-502.frag',
        state: STATE,
        uniforms: { uDye: { tex: 211, kind: '2d' }, uResolution: [1440, 900] },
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
        programs: ['program #501 (uVelocity, uDt)'],
      },
      {
        index: 1,
        frame: 1,
        role: 'composite (the final picture)',
        why: 'the last draw into the default framebuffer',
        target: 'canvas',
        programs: ['program #502 (uDye, uResolution)'],
      },
    ],
    frames: [
      { steps: [clear(301), draw({ pass: 0, material: 0, target: 301 }), draw({ pass: 1, material: 1, target: 0 })] },
      {
        steps: [
          clear(302),
          draw({ pass: 0, material: 0, target: 302, uniforms: { uVelocity: { tex: 201, kind: '2d' } } }),
          draw({ pass: 1, material: 1, target: 0 }),
        ],
      },
    ],
    feedback: [{ pass: 0, material: 0, program: 501, target: 301, pair: 302, reads: [202], mode: 'pingpong', moving: ['uDt'] }],
  };
}

/** The kit's own shader module (Phase 4 reads these to write `site/gl/passes/`). One module is enough to be read. */
const KIT_MODULE = `// @evidence measured: the site's own GLSL for program #501 and the uniforms this run measured for it.
export const name = 'AdvectVelocity';
export const fullscreen = true;
export const points = false;

export function update(material, state) {
  material.uniforms.uDt.value = state.time;
}

export function createMaterial(THREE) {
  return new THREE.RawShaderMaterial({
    uniforms: { uDt: { value: 0.0166 }, uTexelSize: { value: [0.0078125, 0.0078125] } },
    vertexShader: \`${'#version 300 es\\nin vec2 aPosition;\\nout vec2 vUv;\\nvoid main() { vUv = aPosition * 0.5 + 0.5; gl_Position = vec4(aPosition, 0.0, 1.0); }'}\`,
    fragmentShader: \`${'#version 300 es\\nprecision highp float;\\nuniform sampler2D uVelocity;\\nin vec2 vUv;\\nout vec4 fragColor;\\nvoid main() { fragColor = texture(uVelocity, vUv); }'}\`,
  });
}
`;

async function put(base: string, rel: string, body: string | Uint8Array): Promise<void> {
  const p = join(base, rel);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, body);
}

/**
 * Write the fixture run at `dir`: a run folder as `dea extract` leaves one, plus `kit/codegen-inputs.json`.
 * `mutate` lets a test change one piece of evidence to prove which stage's cache key it moves.
 */
export async function writeFixtureRun(dir: string, mutate: { sheet?: string; url?: string; target?: string } = {}): Promise<string> {
  const url = mutate.url ?? 'https://example.test/';
  await put(
    dir,
    'run.json',
    `${JSON.stringify({ meta: { id: '20261211-120000-example-test-aaaa1111', kind: 'extract', url, title: 'Example Studio' }, facts: [] }, null, 2)}\n`,
  );
  await put(
    dir,
    'design/design.json',
    `${JSON.stringify({ schema: 'dea.design/1', url, styles: { files: [{ file: 'sheets/001-site.css', url: 'https://example.test/app.css', inline: false }] }, typography: { fontFaceRules: [] } }, null, 2)}\n`,
  );
  await put(
    dir,
    'design/sheets/001-site.css',
    `/* @evidence measured: https://example.test/app.css, 412 bytes, re-emitted by lightningcss */\n${mutate.sheet ?? SHEET}`,
  );
  await put(dir, 'design/dom.json', `${JSON.stringify(DOM, null, 2)}\n`);
  await put(dir, 'design/routes.json', `${JSON.stringify(ROUTES, null, 2)}\n`);
  await put(dir, 'public/rebuild/pipeline.json', `${JSON.stringify(pipeline(), null, 2)}\n`);
  await put(dir, 'public/rebuild/shaders/program-501.vert', VERT);
  await put(dir, 'public/rebuild/shaders/program-501.frag', FRAG_ADVECT);
  await put(dir, 'public/rebuild/shaders/program-502.vert', VERT);
  await put(dir, 'public/rebuild/shaders/program-502.frag', FRAG_DISPLAY);
  await put(dir, 'public/rebuild/data.bin', new Uint8Array(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]).buffer));
  await put(dir, 'kit/stack.json', `${JSON.stringify(STACK, null, 2)}\n`);
  await put(
    dir,
    'kit/codegen-inputs.json',
    `${JSON.stringify(
      {
        schema: 'dea.codegen-inputs/1',
        site: url,
        target: mutate.target ?? 'next',
        design: 'design',
        rebuild: 'public/rebuild',
        stack: 'kit/stack.json',
        fonts: [],
        swapFont: null,
        shaderModules: [{ file: 'shaders/AdvectVelocity.js', name: 'AdvectVelocity', fullscreen: true, points: false, code: KIT_MODULE }],
        hero: { manifest: null, layer: null },
      },
      null,
      2,
    )}\n`,
  );
  return dir;
}
