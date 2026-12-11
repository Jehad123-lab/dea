// Phase 5 (Round 93): the evidence a custom-engine plugin reads, and the small readers every plugin shares.
//
// The evidence is the run's own `public/rebuild/pipeline.json` — the recording, already rebuilt as three.js concepts by
// `replay/rebuild.ts` — plus the program GLSL the kit wrote beside it. That file is the right home for this: it holds what the
// engine *did* (the programs it linked, the framebuffers it drew into, their measured sizes and formats, every draw in each
// frame's order, its sampler bindings, its uniform values, the ping-pong the recording shows) without a single line of the
// vendor's engine code being needed. Reading a second time from the raw capture would be the same evidence, later.
//
// Nothing here decides anything: this file only maps numbers to the words a plugin reports.

import type { PipelineDoc } from '../../../replay/rebuild.ts';
import type { EngineEvidence, EngineGap, EngineStack, EngineTarget } from './types.ts';

/** WebGL internal formats → the words a report and a three.js target use. */
const IFMT: Record<number, { format: string; type: EngineTarget['type'] }> = {
  6408: { format: 'RGBA', type: 'unorm' },
  6407: { format: 'RGB', type: 'unorm' },
  32856: { format: 'RGBA8', type: 'unorm' },
  32849: { format: 'RGB8', type: 'unorm' },
  33321: { format: 'R8', type: 'unorm' },
  33323: { format: 'RG8', type: 'unorm' },
  34842: { format: 'RGBA16F', type: 'half-float' },
  34836: { format: 'RGBA32F', type: 'float' },
  33325: { format: 'R16F', type: 'half-float' },
  33327: { format: 'RG16F', type: 'half-float' },
  33326: { format: 'R32F', type: 'float' },
  33328: { format: 'RG32F', type: 'float' },
  35898: { format: 'R11F_G11F_B10F', type: 'float' },
  35907: { format: 'SRGB8_ALPHA8', type: 'unorm' },
  34843: { format: 'RGB16F', type: 'half-float' },
  34837: { format: 'RGB32F', type: 'float' },
  33189: { format: 'DEPTH16', type: 'depth' },
  33190: { format: 'DEPTH24', type: 'depth' },
  36012: { format: 'DEPTH32F', type: 'depth' },
  35056: { format: 'DEPTH24_STENCIL8', type: 'depth' },
  6402: { format: 'DEPTH', type: 'depth' },
};

export const formatOf = (ifmt: number | undefined): { format: string; type: EngineTarget['type'] } =>
  (ifmt != null ? IFMT[ifmt] : undefined) ?? { format: ifmt != null ? `0x${ifmt.toString(16)}` : 'unknown', type: 'unknown' };

/** GL texture filters, as the target's own parameters name them. */
export const filterOf = (mag: number | undefined, min: number | undefined): EngineTarget['filter'] => {
  // GL_LINEAR (9729), the LINEAR mipmap filters (9984–9987) and NEAREST_MIPMAP_NEAREST (9984) are not plain nearest; 9728 is
  // NEAREST and stays nearest, which is what a simulation's data buffer wants.
  const linear = (v: number | undefined) => v === 9729 || v === 9985 || v === 9986 || v === 9987;
  if (mag == null && min == null) return 'unknown';
  return [mag, min].some(linear) ? 'linear' : 'nearest';
};

const COLOR_ATTACHMENT = (a: number) => a >= 0x8ce0 && a <= 0x8cef;
const DEPTH_ATTACHMENT = new Set([0x8d00, 0x8d20, 0x81a5, 0x81a6, 0x88f0]);

export const MODES: Record<number, string> = {
  0: 'points',
  1: 'lines',
  2: 'line-loop',
  3: 'line-strip',
  4: 'triangles',
  5: 'triangle-strip',
  6: 'triangle-fan',
};

/**
 * Every framebuffer the recording drew into, as an engine target: its colour attachment's measured size and format, its
 * filtering, whether it carried a depth attachment, and the framebuffer id. The canvas is target 0 (`canvas`).
 */
export function targetsOf(pipeline: PipelineDoc): EngineTarget[] {
  const out: EngineTarget[] = [
    {
      name: 'canvas',
      id: 0,
      width: pipeline.canvas.w,
      height: pipeline.canvas.h,
      format: 'canvas',
      type: 'unorm',
      filter: 'unknown',
      depthBuffer: true,
      pair: null,
      ev: 'pipeline.json canvas (the recording’s own drawing buffer)',
    },
  ];
  const tex = new Map(pipeline.resources.textures.map((t) => [t.id, t]));
  for (const fb of pipeline.resources.framebuffers) {
    if (!fb.id) continue;
    const color = fb.atts.find((a) => COLOR_ATTACHMENT(a.a) && a.tex != null);
    const t = color?.tex != null ? tex.get(color.tex) : undefined;
    const level = t?.levels?.[0];
    if (!t || !level) continue;
    const f = formatOf(level.ifmt);
    out.push({
      name: `target-${t.id}`,
      id: fb.id,
      width: level.w,
      height: level.h,
      format: f.format,
      type: f.type,
      filter: filterOf(t.params?.['10240'], t.params?.['10241']),
      depthBuffer: fb.atts.some((a) => DEPTH_ATTACHMENT.has(a.a)) || fb.atts.some((a) => a.rb != null),
      pair: null,
      ev: `pipeline.json resources.framebuffers.#${fb.id} → texture #${t.id}, level 0 ${level.w}×${level.h} ifmt ${f.format}`,
    });
  }
  return out;
}

/** The target name a measured texture belongs to (the target it is the colour attachment of), or null when it is an image. */
export function targetOfTexture(pipeline: PipelineDoc, texId: number): string | null {
  for (const fb of pipeline.resources.framebuffers) {
    if (!fb.id) continue;
    if (fb.atts.some((a) => COLOR_ATTACHMENT(a.a) && a.tex === texId)) return `target-${texId}`;
  }
  return null;
}

/** The target name a framebuffer is: `target-<its colour attachment's texture id>`, the recording’s own id. */
export function nameOfFramebuffer(pipeline: PipelineDoc, fbId: number): string {
  if (!fbId) return 'canvas';
  const fb = pipeline.resources.framebuffers.find((f) => f.id === fbId);
  const tex = fb?.atts.find((a) => COLOR_ATTACHMENT(a.a) && a.tex != null)?.tex;
  return tex != null ? `target-${tex}` : `fb-${fbId}`;
}

/** The ping-pong pairs the recording itself shows (replay/feedback.ts): each pass's write target and its pair. */
export function pairsOf(pipeline: PipelineDoc): Array<{ program: number; target: string; pair: string }> {
  const out: Array<{ program: number; target: string; pair: string }> = [];
  for (const f of pipeline.feedback ?? []) {
    if (!f.target || !f.pair) continue;
    if (f.mode !== 'pingpong' && f.mode !== 'self') continue;
    out.push({ program: f.program, target: nameOfFramebuffer(pipeline, f.target), pair: nameOfFramebuffer(pipeline, f.pair) });
  }
  return out;
}

/** Is this program's GLSL three.js's own (a built-in material or a shader chunk), rather than the site's engine? */
export interface ThreeMarkers {
  /** the count of three's shader-chunk includes in any program's source */
  includes: number;
  /** three's built-in uniform and attribute names a program declares or uses */
  builtins: string[];
  /** the count of programs whose material carries three's camera uniforms (the rebuild writes them as `builtins`) */
  materialsWithBuiltins: number;
}

const THREE_NAME =
  /^(projectionMatrix|modelViewMatrix|viewMatrix|normalMatrix|modelMatrix|cameraPosition|isOrthographic|toneMappingExposure|logDepthBufFC|gl_FragColor)$/;

export function threeMarkersOf(ev: EngineEvidence): ThreeMarkers {
  let includes = 0;
  const builtins = new Set<string>();
  for (const s of ev.shaders) {
    for (const src of [s.vertex, s.fragment]) {
      includes += (src.match(/#include\s*</g) ?? []).length;
      for (const m of src.matchAll(/\b(?:uniform|attribute|in|out)\s+\w+\s+(\w+)\s*;/g)) {
        if (THREE_NAME.test(m[1])) builtins.add(m[1]);
      }
    }
  }
  let materialsWithBuiltins = 0;
  for (const m of ev.pipeline?.materials ?? []) {
    if (m.builtins?.length) materialsWithBuiltins++;
    for (const b of m.builtins ?? []) builtins.add(b);
  }
  return { includes, builtins: [...builtins].sort(), materialsWithBuiltins };
}

/**
 * Read the run's evidence: the pipeline it wrote (or none), each program's own GLSL, and the stack it identified.
 *
 * `readShader` reads one of the kit's shader files (`shaders/program-120.vert`), because pipeline.json names them by path. A
 * shader file that is missing is left empty and is a gap: a program without its source is never emitted.
 */
export async function readEvidence(input: {
  site: string;
  pipeline: PipelineDoc | null;
  readShader: (rel: string) => Promise<string | null>;
  stack: EngineStack | null;
}): Promise<{ evidence: EngineEvidence; gaps: EngineGap[] }> {
  const gaps: EngineGap[] = [];
  const shaders: EngineEvidence['shaders'] = [];
  if (!input.pipeline) {
    gaps.push({
      what: 'no pipeline.json was read',
      why: 'the run wrote no editable rebuild (`public/rebuild/pipeline.json`), so there is no measured engine to port',
      next: 'run `dea extract` without `--no-replay`, or reuse a run with `--from`',
    });
    return { evidence: { site: input.site, pipeline: null, shaders, data: null, stack: input.stack }, gaps };
  }
  for (const m of input.pipeline.materials) {
    if (shaders.some((s) => s.program === m.program)) continue;
    const vertex = await input.readShader(m.vertex);
    const fragment = await input.readShader(m.fragment);
    if (vertex == null || fragment == null) {
      gaps.push({
        what: `program #${m.program} has no readable GLSL`,
        why: `pipeline.json names ${m.vertex} and ${m.fragment}, and one of them is not in the run's shaders folder`,
        next: 're-run the extract, or pass the run that wrote those files with --from',
      });
      continue;
    }
    shaders.push({ program: m.program, vertex, fragment });
  }
  return { evidence: { site: input.site, pipeline: input.pipeline, shaders, data: null, stack: input.stack }, gaps };
}

/** `#version 300 es` in a program's own source means the material must be three.js's GLSL3 (`glslVersion`). */
export function glslVersionOf(vertex: string, fragment: string): 1 | 3 {
  return /^\s*#version\s+300\s+es/m.test(vertex) || /^\s*#version\s+300\s+es/m.test(fragment) ? 3 : 1;
}

/** The uniform's measured value as a number, when it is one (a resolution uniform's components are read one by one). */
export function valueAt(v: unknown, component: number): number | null {
  if (typeof v === 'number') return component === 0 ? v : null;
  if (Array.isArray(v) && typeof v[component] === 'number') return v[component] as number;
  return null;
}

/** A stable, readable program name: `program-120`. */
export const programName = (id: number): string => `program-${id}`;

/** `program-120` → `Program120`, the module name an `org:` choice gives it. */
export const programModule = (id: number): string => `Program${id}`;

/**
 * The uniforms a program's own GLSL declares, with the type the site's source gives each one (`vec2`, `mat4`, `sampler2D`,
 * `float[16]`, ...). This is how an emitted three.js uniform gets the right value object (a `vec2` a `Vector2`, a `mat4` a
 * `Matrix4`) without any guess from the value's length: the declaration is the site's own source.
 */
export function glslUniforms(vertex: string, fragment: string): Map<string, { type: string; array: number | null }> {
  const out = new Map<string, { type: string; array: number | null }>();
  for (const src of [vertex, fragment]) {
    const body = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
    for (const m of body.matchAll(/\buniform\s+(?:highp\s+|mediump\s+|lowp\s+)?(\w+)\s+(\w+)\s*(?:\[\s*(\d+)\s*\])?\s*;/g))
      out.set(m[2], { type: m[1], array: m[3] ? Number(m[3]) : null });
  }
  return out;
}

/** Map-mode names for the measured `mode` numbers (`gl.drawArrays` / `drawElements` values). */
export const modeName = (mode: number): string => MODES[mode] ?? `mode-${mode}`;
