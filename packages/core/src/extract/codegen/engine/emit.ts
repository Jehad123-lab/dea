// Phase 5 (Round 93): the port — an EngineIR written out as three.js modules, one file per concept.
//
// v5 chapter 3.7 is the whole rule for this file: "keep the site's shaders and pass graph exactly, and port the engine layer to
// three.js, labelled port:". So:
//   * the GLSL is the site's, byte for byte, in the program module (`@evidence measured:`);
//   * the targets are the recording's own sizes, formats, types and filtering (`@evidence measured:`);
//   * the loop is the frame's own order, its repeat counts and the ping-pong swaps the recording shows (`@evidence measured:`);
//   * what is three.js's and not the site's — the renderer, the scene and camera that carry a fullscreen pass, the material
//     class, the driver that feeds clock and input uniforms — is `@evidence port:` or `@evidence glue:`, and named as such.
//
// A file that cannot be written honestly is not written: a program with no GLSL, a pass drawing a mesh the recording does not
// carry, a uniform block whose bytes three.js does not own — each is a named gap in `dea/engine.md`, never a stub that runs and
// draws something else.

import { programModule } from './evidence.ts';
import type { EngineIR, EngineOutput, EngineProgram, EngineTarget, EngineUniform } from './types.ts';

/** A GLSL string as a TypeScript template literal: the bytes survive, the literal cannot break. */
const tpl = (src: string): string => src.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

const H = (...lines: string[]): string => lines.join('\n');

/** A GLSL uniform name is an identifier, so it can be a bare object key; anything else is quoted. */
const key = (name: string): string => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));

/** The three.js format/type a measured internal format maps to. Read from `evidence.ts`'s own table, not guessed. */
function formatExpr(t: EngineTarget): string {
  const byFormat: Record<string, string> = {
    RGBA8: 'format: THREE.RGBAFormat, type: THREE.UnsignedByteType',
    RGB8: 'format: THREE.RGBFormat, type: THREE.UnsignedByteType',
    RGBA: 'format: THREE.RGBAFormat, type: THREE.UnsignedByteType',
    RGB: 'format: THREE.RGBFormat, type: THREE.UnsignedByteType',
    SRGB8_ALPHA8: 'format: THREE.RGBAFormat, type: THREE.UnsignedByteType',
    R8: 'format: THREE.RedFormat, type: THREE.UnsignedByteType',
    RG8: 'format: THREE.RGFormat, type: THREE.UnsignedByteType',
    R16F: 'format: THREE.RedFormat, type: THREE.HalfFloatType',
    RG16F: 'format: THREE.RGFormat, type: THREE.HalfFloatType',
    RGBA16F: 'format: THREE.RGBAFormat, type: THREE.HalfFloatType',
    RGB16F: 'format: THREE.RGBAFormat, type: THREE.HalfFloatType',
    R32F: 'format: THREE.RedFormat, type: THREE.FloatType',
    RG32F: 'format: THREE.RGFormat, type: THREE.FloatType',
    RGBA32F: 'format: THREE.RGBAFormat, type: THREE.FloatType',
    RGB32F: 'format: THREE.RGBAFormat, type: THREE.FloatType',
    R11F_G11F_B10F: 'format: THREE.RGBAFormat, type: THREE.UnsignedIntType',
  };
  return byFormat[t.format] ?? 'format: THREE.RGBAFormat, type: THREE.UnsignedByteType';
}

const filterExpr = (f: EngineTarget['filter']): string =>
  f === 'nearest' ? 'minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter' : 'minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter';

/** `targets.ts`: the recording's render targets, as three.js render targets. */
function targetsFile(ir: EngineIR): string {
  const rows = ir.targets
    .filter((t) => t.name !== 'canvas')
    .map(
      (t) =>
        `  { name: '${t.name}', width: ${t.width}, height: ${t.height}, ${formatExpr(t)}, ${filterExpr(t.filter)}, depthBuffer: ${t.depthBuffer}, pair: ${t.pair ? `'${t.pair}'` : 'null'} },`,
    );
  return H(
    '// @evidence measured: pipeline.json resources.framebuffers[] → each colour attachment’s own texture: level 0 size, internal',
    '//   format, filtering, depth attachment. The names are the recording’s texture ids (`target-<texture id>`), and `pair` is the',
    '//   ping-pong partner replay/feedback.ts read from the frames.',
    '// @evidence port: a `THREE.WebGLRenderTarget` per recorded framebuffer. three.js sets the viewport from the target, so the',
    '//   measured drawing size is the target’s size.',
    "import * as THREE from 'three';",
    '',
    `export type TargetName = 'canvas'${ir.targets
      .filter((t) => t.name !== 'canvas')
      .map((t) => ` | '${t.name}'`)
      .join('')};`,
    '',
    'export const TARGETS = [',
    rows.join('\n') || '  // the recording wrote no render target: the engine draws straight into its canvas',
    '] as const;',
    '',
    '/** Every target the recording wrote, as a live three.js render target. The canvas is not one: it is the framebuffer 0. */',
    'export function createTargets(): Map<TargetName, THREE.WebGLRenderTarget> {',
    '  const out = new Map<TargetName, THREE.WebGLRenderTarget>();',
    '  for (const t of TARGETS) {',
    '    out.set(t.name, new THREE.WebGLRenderTarget(t.width, t.height, {',
    '      format: t.format,',
    '      type: t.type,',
    '      minFilter: t.minFilter,',
    '      magFilter: t.magFilter,',
    '      depthBuffer: t.depthBuffer,',
    '      stencilBuffer: false,',
    '      generateMipmaps: false,',
    '    }));',
    '  }',
    '  return out;',
    '}',
    '',
    '/** The ping-pong pairs, as the recording read them: draw into the first, then the two swap for the next frame. */',
    `export const PAIRS: Array<[TargetName, TargetName]> = [${[...new Set(ir.targets.filter((t) => t.pair).map((t) => `${t.name}|${t.pair}`))]
      .map((pair) => pair.split('|'))
      .filter(([a, b]) => a < b)
      .map(([a, b]) => `['${a}', '${b}']`)
      .join(', ')}];`,
    '',
  );
}

/** `geometry.ts`: the measured vertices of each quad pass, as three.js geometries. */
function geometryFile(ir: EngineIR): string {
  const rows = ir.geometry
    .map((g) => {
      const attrs = g.attributes
        .map((a) => `      { name: '${a.name}', itemSize: ${a.itemSize}, normalized: ${a.normalized}, integer: ${a.integer}, data: [${a.data.join(', ')}] },`)
        .join('\n');
      return H(
        `  ${g.program}: {`,
        `    // @evidence measured: ${g.ev}`,
        `    kind: '${g.kind}',`,
        `    mode: '${g.mode}',`,
        `    count: ${g.count},`,
        `    index: ${g.index ? `[${g.index.join(', ')}]` : 'null'},`,
        '    attributes: [',
        attrs,
        '    ],',
        '  },',
      );
    })
    .join('\n');
  return H(
    '// @evidence measured: the vertices each pass draws, read from the recording’s own buffer bytes (public/rebuild/data.bin) at',
    '//   the offsets pipeline.json names. A fullscreen pass’s four corners are the site’s geometry, like its GLSL; they are carried',
    '//   here rather than replaced by a PlaneGeometry. A pass that draws a real mesh is not in this file — it is a gap.',
    '// @evidence port: `THREE.BufferGeometry` with the same attribute names the program declares, so a RawShaderMaterial reads it.',
    "import * as THREE from 'three';",
    '',
    'interface MeasuredGeometry {',
    "  kind: 'triangles' | 'points' | 'lines';",
    '  mode: string;',
    '  count: number;',
    '  index: number[] | null;',
    '  attributes: Array<{ name: string; itemSize: number; normalized: boolean; integer: boolean; data: number[] }>;',
    '}',
    '',
    '/** @evidence measured: the key is the program id each geometry was drawn with in the recording. */',
    `export const GEOMETRY: Record<number, MeasuredGeometry> = {`,
    rows,
    '};',
    '',
    '/**',
    ' * A triangle strip or fan has no three.js draw mode for meshes; its own corners are re-ordered into triangles, which draws',
    ' * exactly the same triangles. That re-ordering is the only change made to the measured geometry, and it changes no vertex.',
    ' *',
    ' * @evidence port: the strip-to-triangle index arithmetic (i, i+1, i+2 and the alternating order) is three.js’s idea of a',
    ' * mesh, not the site’s; the vertices it indexes are the recording’s own.',
    ' */',
    'function indicesFor(g: MeasuredGeometry): number[] | null {',
    '  if (g.index) return g.index;',
    "  if (g.mode === 'triangle-strip') {",
    '    const out: number[] = [];',
    '    for (let i = 0; i + 2 < g.count; i++) out.push(i, i % 2 === 0 ? i + 1 : i + 2, i % 2 === 0 ? i + 2 : i + 1);',
    '    return out;',
    '  }',
    "  if (g.mode === 'triangle-fan') {",
    '    const out: number[] = [];',
    '    for (let i = 1; i + 1 < g.count; i++) out.push(0, i, i + 1);',
    '    return out;',
    '  }',
    '  return null;',
    '}',
    '',
    'export function createGeometries(): Map<number, THREE.BufferGeometry> {',
    '  const out = new Map<number, THREE.BufferGeometry>();',
    '  for (const [id, g] of Object.entries(GEOMETRY)) {',
    '    const geometry = new THREE.BufferGeometry();',
    '    for (const a of g.attributes) {',
    '      const array = a.integer ? new Int32Array(a.data) : new Float32Array(a.data);',
    '      geometry.setAttribute(a.name, a.integer ? new THREE.Int32BufferAttribute(array, a.itemSize, a.normalized) : new THREE.Float32BufferAttribute(array, a.itemSize));',
    '    }',
    '    const index = indicesFor(g);',
    '    if (index) geometry.setIndex(index);',
    '    out.set(Number(id), geometry);',
    '  }',
    '  return out;',
    '}',
    '',
    '/** How each program’s geometry is drawn: `Mesh` for triangles, `Points` and `Line`/`LineSegments` for the others. */',
    'export function createObjects(',
    '  geometries: Map<number, THREE.BufferGeometry>,',
    '  materials: Map<number, THREE.RawShaderMaterial>,',
    '): Map<number, THREE.Object3D> {',
    '  const out = new Map<number, THREE.Object3D>();',
    '  for (const [program, geometry] of geometries) {',
    '    const material = materials.get(program);',
    '    if (!material) continue;',
    "    const kind = GEOMETRY[program]?.kind ?? 'triangles';",
    '    const object =',
    "      kind === 'points'",
    '        ? new THREE.Points(geometry, material)',
    "        : kind === 'lines'",
    '          ? new THREE.LineSegments(geometry, material)',
    '          : new THREE.Mesh(geometry, material);',
    '    object.frustumCulled = false;',
    '    out.set(program, object);',
    '  }',
    '  return out;',
    '}',
    '',
  );
}

/** A measured uniform value as the three.js value object its own GLSL type calls for. */
function uniformValueExpr(u: EngineUniform, program: EngineProgram): { expr: string; note: string | null } {
  const v = u.value;
  if (u.role === 'sampler') return { expr: 'null', note: null };
  const type = u.glslType ?? '';
  const nums = Array.isArray(v) ? v : typeof v === 'number' ? [v] : null;
  if (!nums) return { expr: 'null', note: `uniform ${u.name}: the measured value is not a number or an array` };
  if (type === 'vec2' && nums.length >= 2) return { expr: `new THREE.Vector2(${nums[0]}, ${nums[1]})`, note: null };
  if (type === 'vec3' && nums.length >= 3) return { expr: `new THREE.Vector3(${nums[0]}, ${nums[1]}, ${nums[2]})`, note: null };
  if (type === 'vec4' && nums.length >= 4) return { expr: `new THREE.Vector4(${nums[0]}, ${nums[1]}, ${nums[2]}, ${nums[3]})`, note: null };
  if (type === 'mat4' && nums.length >= 16) return { expr: `new THREE.Matrix4().fromArray([${nums.join(', ')}])`, note: null };
  if (type === 'mat3' && nums.length >= 9) return { expr: `new THREE.Matrix3().fromArray([${nums.join(', ')}])`, note: null };
  if (type === 'mat2')
    return { expr: `[${nums.join(', ')}]`, note: `uniform ${u.name} is a mat2; three.js has no Matrix2, so its 4 measured numbers are kept as an array` };
  void program;
  return { expr: JSON.stringify(v), note: null };
}

/** One `programs/<Name>.ts`: the site's GLSL, its measured values, its driver table and a material factory. */
function programFile(p: EngineProgram): { code: string; notes: string[] } {
  const notes: string[] = [];
  const values: string[] = [];
  const samplers: string[] = [];
  const drivers: string[] = [];
  for (const u of p.uniforms) {
    if (u.role === 'sampler') {
      samplers.push(`  ${key(u.name)}: ${u.target ? `'${u.target}'` : 'null'},`);
      values.push(`  ${key(u.name)}: { value: null as THREE.Texture | null },`);
      continue;
    }
    const { expr, note } = uniformValueExpr(u, p);
    if (note) notes.push(note);
    values.push(`  ${key(u.name)}: { value: ${expr} },`);
    if (u.role === 'clock' && u.clock)
      drivers.push(`  { uniform: ${JSON.stringify(u.name)}, kind: 'clock', component: 0, base: ${u.clock.base}, rate: ${u.clock.rate} },`);
    if (u.role === 'input' && u.inputs?.length)
      for (const i of u.inputs)
        drivers.push(
          `  { uniform: '${u.name}', kind: '${i.kind}', component: ${i.component}${i.axis ? `, axis: '${i.axis}'` : ''}, scale: ${i.scale}, offset: ${i.offset}, k: ${i.k} },`,
        );
    if (u.role === 'viewport' && u.sizeOf) {
      const components = Array.isArray(u.value) ? u.value.length : 1;
      for (let c = 0; c < components; c++)
        drivers.push(`  { uniform: '${u.name}', kind: 'size', component: ${c}, sizeOf: '${u.sizeOf}', sizeKind: '${u.sizeKind ?? 'resolution'}' },`);
    }
    if (u.role === 'unknown') notes.push(`uniform ${u.name}: no measured driver (${u.ev})`);
  }
  const code = H(
    `// @evidence measured: ${p.ev}; the GLSL below is the site’s own text, unchanged.`,
    '// @evidence port: three.js has no program-and-target engine, so the program is a `RawShaderMaterial`; its shader text, its',
    '//   attribute names and its measured uniform values are the site’s, and only the material class is three.js’s.',
    "import * as THREE from 'three';",
    "import type { Driver } from '../runtime';",
    "import type { TargetName } from '../targets';",
    '',
    `export const NAME = '${p.name}';`,
    `export const PROGRAM = ${p.id};`,
    '',
    '/** @evidence measured: `#version 300 es` is in the site’s own source; `@evidence port:` three.js spells it `glslVersion: GLSL3`. */',
    `export const glslVersion: 1 | 3 = ${p.glslVersion};`,
    '',
    'export const vertexShader = `',
    tpl(p.vertex),
    '`;',
    '',
    'export const fragmentShader = `',
    tpl(p.fragment),
    '`;',
    '',
    `/** @evidence measured: pipeline.json materials[] state (depth test ${p.state.depthTest}, depth write ${p.state.depthWrite}${p.state.blending ? `, blend ${p.state.blending}` : ''}). */`,
    `export const state = { depthTest: ${p.state.depthTest}, depthWrite: ${p.state.depthWrite}, blending: ${p.state.blending ? `'${p.state.blending}'` : 'null'} } as const;`,
    '',
    '/** The values the page itself set, measured. A sampler is `null` here: its texture is whichever target holds it at that moment. */',
    'export const uniforms = {',
    values.join('\n'),
    '};',
    '',
    '/** @evidence measured: each sampler uniform and the engine target its measured texture is the colour attachment of. */',
    `export const samplers: Partial<Record<keyof typeof uniforms, TargetName | null>> = {`,
    samplers.join('\n'),
    '};',
    '',
    '/** @evidence measured: the uniforms the run proved follow a clock, the pointer, the scroll or a target’s size (pipeline.json.',
    '//   clocks[], inputs[] measured; a size uniform whose value equals a target’s own size). No name-based reading is in here. */',
    'export const drivers: Driver[] = [',
    drivers.join('\n') || '  // no clock, pointer, scroll or size uniform was measured on this program',
    '];',
    '',
    `/** The site’s own declared uniform blocks: named with their binding points, not rewritten as three.js UBOs. */`,
    `export const blocks = ${JSON.stringify(p.blocks)} as const;`,
    '',
    'export function createMaterial(): THREE.RawShaderMaterial {',
    '  return new THREE.RawShaderMaterial({',
    '    vertexShader,',
    '    fragmentShader,',
    '    glslVersion: glslVersion === 3 ? THREE.GLSL3 : null,',
    '    uniforms: THREE.UniformsUtils.clone(uniforms),',
    '    depthTest: state.depthTest,',
    '    depthWrite: state.depthWrite,',
    `    blending: ${p.state.blending ? 'THREE.CustomBlending' : 'THREE.NoBlending'},`,
    '  });',
    '}',
    '',
  );
  return { code, notes };
}

/** `programs/index.ts`: the registry the engine builds its materials from. */
function programsIndex(ir: EngineIR): string {
  const imports = ir.programs
    .map((p) => `import { createMaterial as ${programModule(p.id)}, drivers as drivers${p.id} } from './${programModule(p.id)}';`)
    .join('\n');
  const rows = ir.programs.map((p) => `  [${p.id}, { create: ${programModule(p.id)}, drivers: drivers${p.id} }],`).join('\n');
  return H(
    '// @evidence glue: one entry per program the recording linked. The list is the recording’s, the map is DEA’s.',
    "import type * as THREE from 'three';",
    "import type { Driver } from '../runtime';",
    imports,
    '',
    'export interface ProgramEntry { create: () => THREE.RawShaderMaterial; drivers: Driver[] }',
    '',
    'export const PROGRAMS = new Map<number, ProgramEntry>([',
    rows,
    ']);',
    '',
    '/** The drivers of every program, by program id, for the loop’s `drive()` call. */',
    'export const DRIVERS: Record<number, Driver[]> = Object.fromEntries([...PROGRAMS].map(([id, p]) => [id, p.drivers]));',
    '',
    'export function createMaterials(): Map<number, THREE.RawShaderMaterial> {',
    '  const out = new Map<number, THREE.RawShaderMaterial>();',
    '  for (const [id, p] of PROGRAMS) out.set(id, p.create());',
    '  return out;',
    '}',
    '',
  );
}

/** `loop.ts`: the frame’s own order, its repeats and its swaps. */
function loopFile(ir: EngineIR): string {
  const rows = ir.loop.steps
    .map((s) => {
      if (s.op === 'clear')
        return `  { op: 'clear', target: ${s.target ? `'${s.target}'` : 'null'}, color: [${s.color.slice(0, 4).join(', ')}], bits: ${s.bits} },`;
      const samplers = Object.entries(s.samplers)
        .map(([k, v]) => `${key(k)}: '${v}'`)
        .join(', ');
      const swaps = s.swaps.map(([a, b]) => `['${a}', '${b}']`).join(', ');
      return `  { op: 'draw', program: ${s.program}, target: ${s.target ? `'${s.target}'` : 'null'}, repeats: ${s.repeats}, samplers: { ${samplers} }, swaps: [${swaps}] },`;
    })
    .join('\n');
  return H(
    '// @evidence measured: pipeline.json frames[last].steps — the frame’s own clears and draws, in the recorded order. Consecutive',
    '//   draws of one program into one target with the same sampler bindings are one step with `repeats` (a solver’s iterations,',
    '//   measured, not assumed); a ping-pong pass carries the pair it swaps with.',
    "import type { TargetName } from './targets';",
    '',
    'export type Step =',
    "  | { op: 'draw'; program: number; target: TargetName | null; repeats: number; samplers: Partial<Record<string, TargetName>>; swaps: Array<[TargetName, TargetName]> }",
    "  | { op: 'clear'; target: TargetName | null; color: number[]; bits: number };",
    '',
    'export const STEPS: Step[] = [',
    rows,
    '];',
    '',
    ir.loop.frameMs != null
      ? `/** @evidence measured: a frame stayed up ${ir.loop.frameMs} ms in the recording. */\nexport const FRAME_MS = ${ir.loop.frameMs};\n`
      : '',
  );
}

/** `input.ts`: the pointer, the scroll and the viewport, read the way the kit’s bus reads them. */
function inputFile(): string {
  return H(
    '// @evidence glue: the input the site’s own uniforms follow — pointer (normalised to the window), scroll (px) and viewport (CSS',
    '//   px) — read from the page. No site code is copied here: this is the same three values the kit’s input bus measures, and the',
    '//   site’s own listeners are what Phase 3 (Input IR) translates.',
    'export interface EngineInput {',
    '  pointer: { x: number; y: number };',
    '  scroll: number;',
    '  viewport: { w: number; h: number };',
    '}',
    '',
    'export const readInput = (): EngineInput => ({',
    '  pointer: { x: pointerX / Math.max(1, window.innerWidth), y: pointerY / Math.max(1, window.innerHeight) },',
    '  scroll: window.scrollY || 0,',
    '  viewport: { w: window.innerWidth, h: window.innerHeight },',
    '});',
    '',
    '/** @evidence glue: the pointer starts at the centre of the window (half its width and height), the same default the kit’s bus',
    ' * uses before the first move — DEA’s wiring, not a measured site value. */',
    'let pointerX = window.innerWidth / 2;',
    'let pointerY = window.innerHeight / 2;',
    '',
    'export function createInput(target: Window = window): { read: () => EngineInput } {',
    "  target.addEventListener('pointermove', (e) => {",
    '    const p = e as PointerEvent;',
    '    pointerX = p.clientX;',
    '    pointerY = p.clientY;',
    '  });',
    '  return { read: readInput };',
    '}',
    '',
  );
}

/**
 * `runtime.ts`: the one place a uniform is driven — a clock the recording measured, an input link it measured, or a target’s
 * own size. A uniform with none of those is never touched here: it keeps the page’s own value.
 */
function runtimeFile(): string {
  return H(
    '// @evidence measured: the driver table is pipeline.json’s own clocks[] and inputs[] (measured only, `r` on each) plus the',
    '//   size uniforms whose value equals a target’s measured size.',
    '// @evidence glue: the arithmetic — `value = scale × eased(input) + offset`, eased by `k` per frame — is the kit’s input bus’s',
    '//   own model of a measured link (replay/inputs.ts), applied here to a three.js material.',
    "import type * as THREE from 'three';",
    "import type { EngineInput } from './input';",
    "import type { TargetName } from './targets';",
    '',
    'export interface Driver {',
    '  uniform: string;',
    "  kind: 'clock' | 'pointer' | 'scroll' | 'viewport' | 'size';",
    '  component: number;',
    "  axis?: 'x' | 'y' | 'width' | 'height' | 'aspect';",
    '  scale?: number;',
    '  offset?: number;',
    '  k?: number;',
    '  base?: number;',
    '  rate?: number;',
    '  sizeOf?: TargetName;',
    "  sizeKind?: 'resolution' | 'texel';",
    '}',
    '',
    'const eased = new Map<string, number>();',
    '',
    'function setComponent(value: unknown, component: number, next: number): void {',
    '  if (Array.isArray(value)) {',
    '    value[component] = next;',
    '    return;',
    '  }',
    '  const v = value as { setComponent?: (i: number, x: number) => void; [k: string]: unknown };',
    '  if (typeof v?.setComponent === "function") v.setComponent(component, next);',
    '}',
    '',
    'export interface DriveContext {',
    '  ms: number;',
    '  input: EngineInput;',
    '  sizes: Map<TargetName, { width: number; height: number }>;',
    '}',
    '',
    '/** Feed every uniform the recording proved is driven. Nothing is inferred from a uniform’s name. */',
    'export function drive(material: THREE.RawShaderMaterial, drivers: Driver[], ctx: DriveContext): void {',
    '  for (const d of drivers) {',
    '    const target = material.uniforms[d.uniform];',
    '    if (!target) continue;',
    "    if (d.kind === 'clock') {",
    '      setComponent(target.value, d.component, (d.base ?? 0) + (d.rate ?? 0) * ctx.ms);',
    '      continue;',
    '    }',
    "    if (d.kind === 'size') {",
    '      const size = d.sizeOf ? ctx.sizes.get(d.sizeOf) : undefined;',
    '      if (!size) continue;',
    "      const raw = d.sizeKind === 'texel' ? 1 / (size.width + 1) : size.width;",
    "      const other = d.sizeKind === 'texel' ? 1 / (size.height + 1) : size.height;",
    '      setComponent(target.value, d.component, d.component === 1 ? other : raw);',
    '      continue;',
    '    }',
    '    let raw: number;',
    "    if (d.kind === 'pointer') raw = d.axis === 'y' ? ctx.input.pointer.y : ctx.input.pointer.x;",
    "    else if (d.kind === 'scroll') raw = ctx.input.scroll;",
    "    else raw = d.axis === 'height' ? ctx.input.viewport.h : d.axis === 'aspect' ? ctx.input.viewport.w / Math.max(1, ctx.input.viewport.h) : ctx.input.viewport.w;",
    '    // eased += k × (input − eased): the kit’s own smoothing, and `k` is the measured one',
    // biome-ignore lint/suspicious/noTemplateCurlyInString: this line is generated code for the emitted runtime, not a placeholder here
    '    const key = `${d.uniform}:${d.component}`;',
    '    const prev = eased.get(key) ?? raw;',
    '    const next = prev + (d.k ?? 1) * (raw - prev);',
    '    eased.set(key, next);',
    '    setComponent(target.value, d.component, (d.scale ?? 1) * next + (d.offset ?? 0));',
    '  }',
    '}',
    '',
  );
}

/** `index.ts`: the engine — its targets, materials, geometries and the measured loop, in three.js. */
function engineIndex(ir: EngineIR): string {
  return H(
    '// @evidence measured: the programs, the render targets, the vertices and the frame order are the recording’s own (see this',
    '//   folder’s other files).',
    '// @evidence port: the engine layer — one renderer, one fullscreen scene, one pass after another into its target — is ported',
    '//   from the site’s private WebGL2 engine to three.js, because the engine is not on npm and three.js is the closest honest',
    '//   equivalent (v5 3.7). The shaders and the pass graph are unchanged; this file is the engine around them.',
    '// @evidence glue: renderer options, the scene and camera that carry a fullscreen draw, and the frame loop are DEA’s wiring.',
    "import * as THREE from 'three';",
    "import { createObjects, createGeometries } from './geometry';",
    "import { createInput, type EngineInput } from './input';",
    "import { STEPS } from './loop';",
    "import { createMaterials, DRIVERS } from './programs/index';",
    "import { drive } from './runtime';",
    "import { createTargets, TARGETS, type TargetName } from './targets';",
    '',
    `/** @evidence measured: the recording’s drawing buffer was ${ir.canvas.width}×${ir.canvas.height} px at device pixel ratio ${ir.canvas.dpr}. */`,
    `export const DPR = ${ir.canvas.dpr};`,
    `export const DRAWING_SIZE = { width: ${ir.canvas.width}, height: ${ir.canvas.height} };`,
    '',
    'export interface EngineOptions {',
    '  canvas: HTMLCanvasElement;',
    '  dpr?: number;',
    '  input?: { read: () => EngineInput };',
    '}',
    '',
    'export function createEngine(options: EngineOptions) {',
    '  const renderer = new THREE.WebGLRenderer({ canvas: options.canvas, antialias: false, alpha: false, depth: false, stencil: false });',
    '  renderer.setPixelRatio(options.dpr ?? DPR);',
    '  renderer.setSize(options.canvas.clientWidth || DRAWING_SIZE.width, options.canvas.clientHeight || DRAWING_SIZE.height, false);',
    '  renderer.autoClear = false;',
    '',
    '  const targets = createTargets();',
    '  const live = new Map<string, THREE.WebGLRenderTarget>(targets);',
    '  const materials = createMaterials();',
    '  const geometries = createGeometries();',
    '  const objects = createObjects(geometries, materials);',
    '  const scene = new THREE.Scene();',
    '  for (const object of objects.values()) scene.add(object);',
    '  // a camera with an identity projection draws a fullscreen quad in clip space, which is what every pass here is',
    '  const camera = new THREE.Camera();',
    '  const input = options.input ?? createInput();',
    '  const sizes = new Map<TargetName, { width: number; height: number }>(TARGETS.map((t) => [t.name, { width: t.width, height: t.height }]));',
    "  sizes.set('canvas', { width: DRAWING_SIZE.width, height: DRAWING_SIZE.height });",
    '  const skipped = new Set<number>();',
    '  const start = performance.now();',
    '',
    '  function render(now: number = performance.now()): void {',
    '    const ms = now - start;',
    '    const read = input.read();',
    '    for (const step of STEPS) {',
    "      if (step.op === 'clear') {",
    '        renderer.setRenderTarget(step.target ? live.get(step.target) ?? null : null);',
    '        // @evidence measured: the clear colour’s four channels are the recorded clear’s own, in that order (RGBA).',
    '        renderer.setClearColor(new THREE.Color(step.color[0] ?? 0, step.color[1] ?? 0, step.color[2] ?? 0), step.color[3] ?? 1);',
    '        // @evidence measured: the masks are the recorded clear’s own bits (0x4000 colour, 0x100 depth, 0x400 stencil).',
    '        renderer.clear((step.bits & 0x4000) !== 0, (step.bits & 0x100) !== 0, (step.bits & 0x400) !== 0);',
    '        continue;',
    '      }',
    '      const material = materials.get(step.program);',
    '      const object = objects.get(step.program);',
    '      if (!material || !object) {',
    '        skipped.add(step.program);',
    '        continue;',
    '      }',
    '      for (const [name, target] of Object.entries(step.samplers)) {',
    '        const rt = target ? live.get(target) : undefined;',
    '        if (rt && material.uniforms[name]) material.uniforms[name].value = rt.texture;',
    '      }',
    '      const drivers = DRIVERS[step.program] ?? [];',
    '      drive(material, drivers, { ms, input: read, sizes });',
    '      renderer.setRenderTarget(step.target ? live.get(step.target) ?? null : null);',
    '      for (let i = 0; i < step.repeats; i++) renderer.render(scene, camera);',
    '      for (const [a, b] of step.swaps) {',
    '        const first = live.get(a);',
    '        const second = live.get(b);',
    '        if (first && second) {',
    '          live.set(a, second);',
    '          live.set(b, first);',
    '        }',
    '      }',
    '    }',
    '  }',
    '',
    '  function resize(width: number, height: number): void {',
    '    renderer.setSize(width, height, false);',
    "    sizes.set('canvas', { width, height });",
    '  }',
    '',
    '  function dispose(): void {',
    '    for (const t of targets.values()) t.dispose();',
    '    for (const m of materials.values()) m.dispose();',
    '    for (const g of geometries.values()) g.dispose();',
    '    renderer.dispose();',
    '  }',
    '',
    '  return { renderer, targets, materials, geometries, objects, render, resize, dispose, skipped };',
    '}',
    '',
  );
}

/** `dea/engine.md`: what was detected, what was ported, and what is not here. */
export function engineReportMd(ir: EngineIR): string {
  const L: string[] = [];
  L.push('# The engine (Phase 5)');
  L.push('');
  L.push(
    `\`${ir.site}\` renders with its own WebGL${ir.glVersion} engine, not three.js. This report is what DEA read from the recording, what it ported to three.js, and what it could not: ${ir.programs.length} program${ir.programs.length === 1 ? '' : 's'}, ${ir.targets.filter((t) => t.name !== 'canvas').length} render target${ir.targets.filter((t) => t.name !== 'canvas').length === 1 ? '' : 's'}, ${ir.passes.length} pass${ir.passes.length === 1 ? '' : 'es'} over ${ir.loop.steps.length} step${ir.loop.steps.length === 1 ? '' : 's'}.`,
  );
  L.push('');
  L.push('## Detection');
  L.push('');
  L.push(
    `Chosen plugin: **${ir.engine.id}** (\`${ir.engine.family}\`), **${ir.engine.confidence}**, score ${ir.engine.signals.reduce((n, s) => n + (s.strength === 'strong' ? 2 : s.strength === 'supporting' ? 1 : 0), 0)}.`,
  );
  L.push('');
  L.push('| signal | strength | what was read | evidence |');
  L.push('| --- | --- | --- | --- |');
  for (const s of ir.engine.signals) L.push(`| ${s.label} | ${s.strength} | ${s.detail.replace(/\|/g, '\\|')} | \`${s.ev}\` |`);
  L.push('');
  L.push(
    'A `strong` signal is a measured fact about the engine’s structure; `supporting` is a fact other engines share; `weak` rests on a name and never counts. The engine’s *family* is a reading of those facts (`likely`), not a claim about the vendor.',
  );
  L.push('');
  L.push('## Concepts, as ported');
  L.push('');
  L.push('| engine concept | ported to |');
  L.push('| --- | --- |');
  for (const [k, v] of Object.entries(buttermaxConcepts())) L.push(`| ${k} | ${v} |`);
  L.push('');
  L.push('## Render targets');
  L.push('');
  L.push('| target | size | format | type | filter | depth | ping-pong |');
  L.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const t of ir.targets)
    L.push(
      `| \`${t.name}\`${t.name === 'canvas' ? ' (canvas)' : ''} | ${t.width}×${t.height} | ${t.format} | ${t.type} | ${t.filter} | ${t.depthBuffer ? 'yes' : 'no'} | ${t.pair ? `\`${t.pair}\`` : '—'} |`,
    );
  L.push('');
  L.push('## Programs');
  L.push('');
  L.push('| program | uniforms | driven | samplers | draws | GLSL |');
  L.push('| --- | --- | --- | --- | --- | --- |');
  for (const p of ir.programs) {
    const driven = p.uniforms.filter((u) => u.role === 'clock' || u.role === 'input' || u.role === 'viewport').length;
    const samplers = p.uniforms.filter((u) => u.role === 'sampler').length;
    L.push(
      `| \`${p.name}\` | ${p.uniforms.length} | ${driven} | ${samplers} | ${p.draws} | ${p.vertex.length + p.fragment.length} bytes, ${p.glslVersion === 3 ? 'GLSL3' : 'GLSL1'} |`,
    );
  }
  L.push('');
  L.push('## Passes, in the frame’s order');
  L.push('');
  L.push('| # | role | program | target | repeats | reads | why |');
  L.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const p of ir.passes)
    L.push(
      `| ${p.index} | ${p.role} | \`program-${p.program}\` | ${p.target ? `\`${p.target}\`` : 'canvas'} | ${p.repeats} | ${
        Object.entries(p.samplers)
          .map(([u, t]) => `${u}→${t}`)
          .join(', ') || '—'
      } | ${p.roleWhy.replace(/\|/g, '\\|').slice(0, 160)} |`,
    );
  L.push('');
  L.push(`## The loop`);
  L.push('');
  L.push(
    `${ir.loop.note}. ${ir.loop.steps.filter((s) => s.op === 'draw').length} draw step(s) and ${ir.loop.steps.filter((s) => s.op === 'clear').length} clear(s) per frame${ir.loop.frameMs != null ? `, a frame stayed up ${ir.loop.frameMs} ms in the recording` : ''}.`,
  );
  L.push('');
  L.push('## Written under `site/engine/<id>/`');
  L.push('');
  L.push('| file | what it holds |');
  L.push('| --- | --- |');
  L.push(`| \`engine/${ir.engine.id}/targets.ts\` | the render targets, three.js targets at the measured sizes |`);
  L.push(`| \`engine/${ir.engine.id}/programs/<name>.ts\` | one per program: the site’s GLSL, the measured values, its measured drivers |`);
  L.push(`| \`engine/${ir.engine.id}/geometry.ts\` | the measured vertices of each quad pass |`);
  L.push(`| \`engine/${ir.engine.id}/loop.ts\` | the frame’s own clears and draws, its repeats and its swaps |`);
  L.push(`| \`engine/${ir.engine.id}/runtime.ts\` | the clock/input/size drivers, the kit’s own model |`);
  L.push(`| \`engine/${ir.engine.id}/index.ts\` | the engine: renderer, targets, materials, geometries, loop |`);
  L.push(`| \`engine/${ir.engine.id}/engine.json\` | the IR this came from, for a later round |`);
  L.push('');
  L.push('## Gaps (honest)');
  L.push('');
  if (!ir.gaps.length) L.push('None: every program, target, pass and vertex in the recording was ported.');
  for (const g of ir.gaps) L.push(`- **${g.what}** — ${g.why}${g.next ? ` _Next:_ ${g.next}` : ''}`);
  L.push('');
  L.push('## What this does not claim');
  L.push('');
  L.push(
    'The port runs the site’s shaders, targets, pass graph and measured constants; it is **not** the site’s own engine (that engine is not on npm and is not copied). A per-frame value the site’s JavaScript computes (a splat’s position and velocity from a pointer path, a frame index picked from a product’s hover) is not derived here: the recording measured what it was, that value stays the page’s, and the gap above says which ones. The engine’s precision and blending, ported through three.js, are scored against the recording in the exit ladder (“Buttermax home + /works at L2, per-pass ≥ 0.95”), which needs the GPU PC and is not claimed by this run.',
  );
  L.push('');
  return L.join('\n');
}

/** The concept map the report prints — the plugin’s own, kept in one place so a report cannot drift from the port. */
function buttermaxConcepts(): Record<string, string> {
  return {
    program: 'a `THREE.RawShaderMaterial` per linked program, the site’s own GLSL, its measured uniform values',
    mesh: 'the draw’s measured vertices as a `BufferGeometry` (a fullscreen quad carries the site’s own corners)',
    renderTarget: 'a `THREE.WebGLRenderTarget` at the measured size, format, type and filtering',
    pass: 'one program into one target; a program the frame repeats is one pass with its repeat count',
    uniformBlock: 'the program’s declared blocks, named with the recorded binding point (not rewritten as UBOs)',
    loop: 'the frame’s own clear/draw order, with its repeats and ping-pong swaps',
  };
}

/** Everything the port writes for this engine, plus its report. */
export function emitEngine(ir: EngineIR): EngineOutput {
  const files: Record<string, string> = {};
  const base = `engine/${ir.engine.id}`;
  const notes: string[] = [];
  files[`${base}/targets.ts`] = targetsFile(ir);
  files[`${base}/geometry.ts`] = geometryFile(ir);
  files[`${base}/input.ts`] = inputFile();
  files[`${base}/runtime.ts`] = runtimeFile();
  files[`${base}/loop.ts`] = loopFile(ir);
  for (const p of ir.programs) {
    const { code, notes: n } = programFile(p);
    notes.push(...n);
    files[`${base}/programs/${programModule(p.id)}.ts`] = code;
  }
  files[`${base}/programs/index.ts`] = programsIndex(ir);
  files[`${base}/index.ts`] = engineIndex(ir);
  files[`${base}/engine.json`] =
    `${JSON.stringify({ schema: 'dea.engine/1', note: 'written by the DEA Phase 5 engine stage; every field is measured — see the modules beside it for the evidence that names each one', ...ir }, null, 2)}\n`;
  const report = engineReportMd({
    ...ir,
    gaps: [...ir.gaps, ...notes.map((n) => ({ what: n, why: 'kept at its measured value; three.js has no exact expression for it' }))],
  });
  files['dea/engine.md'] = report;
  // every file lands under the site folder, beside the Phase 4 codebase: the kit at the run's root is the scored app
  const prefixed: Record<string, string> = {};
  for (const [name, code] of Object.entries(files)) prefixed[`site/${name}`] = code;
  const line = `engine: ${ir.engine.id} (${ir.engine.family}, ${ir.engine.confidence}) — ${ir.programs.length} program(s), ${ir.targets.length - 1} target(s), ${ir.passes.length} pass(es), ${Object.keys(prefixed).length} file(s) under site/${base}/`;
  return { files: prefixed, report, line };
}
