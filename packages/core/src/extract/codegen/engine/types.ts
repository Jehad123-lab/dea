// Phase 5 (Round 93): the custom-engine plugin architecture, and the concepts every plugin maps.
//
// v5 chapter 4.3 asks for three kinds of plugin: framework plugins (routing and content), library plugins (one per library,
// read and written), and **engine plugins for custom engines** — "engine-hydra-like (Buttermax) maps to three.js. One plugin
// per engine family, reused across sites". Chapter 3.7 says what that mapping may and may not claim: "keep the site's shaders
// and pass graph exactly, and port the engine layer to three.js, labelled port:".
//
// So a plugin is a small, testable piece with three jobs, and no fourth:
//   1. `detect(evidence)` — say, from measured evidence only, whether this is its engine family, and why. Every signal carries
//      what was read and where. A signal that rests on a *name* is labelled supporting, never proof.
//   2. `extract(evidence)` — the engine's own concepts as data (EngineIR): programs with their verbatim GLSL, the render
//      targets with their measured size, format and filtering, the passes in the frame's own order with their repeat counts,
//      the ping-pong pairs the recording shows, the uniform values that were measured, the clock uniforms, the input links.
//      Nothing here is invented: every field carries the evidence it was read from.
//   3. `emit(ir)` — three.js modules written from that IR, one file per program plus targets/loop/geometry/input, every file
//      headed with `@evidence measured:`, `@evidence port:` or `@evidence glue:` — and every gap named in the report rather
//      than filled in.
//
// What a plugin must not do is the same thing DEA must not do anywhere: guess. A uniform nobody measured stays at its measured
// value and is reported; a pass that draws a mesh the recording did not carry is a gap, not a PlaneGeometry; an engine whose
// evidence is not enough is not "detected, likely" — it is reported as an unidentified WebGL2 engine with the signals listed.

import type { InputMap } from '../../../replay/inputs.ts';
import type { PipelineDoc, UniformValue } from '../../../replay/rebuild.ts';

/** The five concepts v5 chapter 4.3 names for an engine adapter, plus the loop. */
export type EngineConcept = 'program' | 'mesh' | 'renderTarget' | 'pass' | 'uniformBlock' | 'loop';

/** One measured thing that points at an engine family. */
export interface EngineSignal {
  id: string;
  label: string;
  /** `strong` can carry a detection on its own with one more; `supporting` counts but never decides; `weak` is recorded only */
  strength: 'strong' | 'supporting' | 'weak';
  /** what was read, in a sentence a reader can check */
  detail: string;
  /** where it was read (`pipeline.json materials[3].builtins`, `shaders/program-120.vert`) */
  ev: string;
}

/** What a plugin reads: the run's own files, read once, no browser and no network. */
export interface EngineEvidence {
  site: string;
  /** `public/rebuild/pipeline.json` — the recording as the kit rebuilds it, or null when the run wrote none */
  pipeline: PipelineDoc | null;
  /** each program's own GLSL, read from the kit's `shaders/` folder (program id → source) */
  shaders: Array<{ program: number; vertex: string; fragment: string }>;
  /** `public/rebuild/data.bin`, read only when a plugin matched: the recorded vertex bytes a quad pass draws */
  data: Uint8Array | null;
  /** the stack the run identified, when it has one (`kit/stack.json`): a three.js marker here is decisive against a port */
  stack: EngineStack | null;
}

export interface EngineStack {
  /** the 3D engine the run identified, if any (`three`, `webgl-unknown`, ...) */
  engine: { name: string; version: string | null } | null;
  framework: string | null;
  libraries: Array<{ name: string; version: string | null }>;
}

/** A detection result. `confidence` says how far the evidence goes, in v5's own labels. */
export interface EngineMatch {
  plugin: string;
  family: string;
  /** `verified`: DEA read a raw, non-three.js WebGL2 engine's own calls; `likely`: the family below it is a reading of them */
  confidence: 'verified' | 'likely';
  score: number;
  signals: EngineSignal[];
  /** engines considered and why they were not chosen */
  rejected: Array<{ id: string; score: number; reason: string }>;
}

export type UniformRole = 'constant' | 'clock' | 'input' | 'sampler' | 'viewport' | 'block' | 'unknown';

export interface EngineUniform {
  name: string;
  /** the value as pipeline.json measured it */
  value: UniformValue;
  role: UniformRole;
  /** clock: value = base + rate × ms since the engine started (pipeline.clocks) */
  clock?: { base: number; rate: number };
  /** input: the measured links to the pointer, the scroll or the viewport (pipeline.inputs), one per component */
  inputs?: InputMap[];
  /** sampler: the engine target the measured texture belongs to; null when it is not one of the engine's targets */
  target?: string | null;
  /** the target (or `canvas`) whose measured size this uniform's value equals — a resolution or texel-size uniform, read */
  sizeOf?: string;
  /** `resolution` is the size itself, `texel` its reciprocal, as the measured values show */
  sizeKind?: 'resolution' | 'texel';
  /** the type the program's own GLSL declares for it (`vec2`, `float`, `sampler2D`), read from the site's source */
  glslType?: string;
  ev: string;
}

export interface EngineProgram {
  id: number;
  /** an `org:` name — `program-120`, from the id the recording gave it */
  name: string;
  vertex: string;
  fragment: string;
  /** the version line the site's own source carries (`3` for `#version 300 es`), or 1 when it carries none */
  glslVersion: 1 | 3;
  uniforms: EngineUniform[];
  /** uniform blocks the program declares, with their binding points (WebGL2 UBOs) */
  blocks: Array<{ name: string; binding: number }>;
  /** how the measured draw state reads in three.js terms */
  state: { depthTest: boolean; depthWrite: boolean; blending: string | null; cull: number | null };
  /** the attribute names the program's own draws used, in the order the recording bound them */
  attributes: string[];
  draws: number;
  ev: string;
}

export interface EngineTarget {
  /** `target-118`, or `canvas` for the default framebuffer */
  name: string;
  /** the framebuffer id in the recording, 0 for the canvas */
  id: number;
  width: number;
  height: number;
  /** the internal format as the recording read it (`RGBA16F`, `RG16F`, `RGBA8`, ...) */
  format: string;
  /** `half-float` | `float` | `unorm` | `depth` | `unknown` */
  type: 'half-float' | 'float' | 'unorm' | 'depth' | 'unknown';
  filter: 'linear' | 'nearest' | 'unknown';
  depthBuffer: boolean;
  /** the write target is a ping-pong of this one (the other framebuffer of the pair) */
  pair: string | null;
  ev: string;
}

/** A pass is one program drawn into one target; a pressure solver's ten repeats are one pass with `repeats: 10`. */
export type PassRole = 'simulation' | 'layer' | 'final';

export interface EnginePass {
  /** the pass index pipeline.json gives it */
  index: number;
  program: number;
  target: string | null;
  repeats: number;
  role: PassRole;
  /** why the role was read that way — the recording's own pass role, quoted */
  roleWhy: string;
  /** sampler uniform → the engine target its measured texture belongs to */
  samplers: Record<string, string>;
  /** ping-pong: the target pair this pass swaps after it draws */
  swaps: Array<[string, string]>;
  /** how many vertices this pass draws, and the attribute names it reads (a fullscreen quad is 3–6) */
  vertices: number;
  ev: string;
}

export type LoopStep =
  | {
      op: 'draw';
      program: number;
      target: string | null;
      repeats: number;
      /** sampler uniform → engine target */
      samplers: Record<string, string>;
      swaps: Array<[string, string]>;
      ev: string;
    }
  | { op: 'clear'; target: string | null; color: number[]; depth: number /** GL clear bits, as measured */; bits: number; ev: string };

export interface EngineGap {
  what: string;
  why: string;
  /** what capture or work would close it */
  next?: string;
}

export interface EngineIR {
  site: string;
  engine: { id: string; family: string; title: string; confidence: EngineMatch['confidence']; signals: EngineSignal[] };
  glVersion: 1 | 2;
  canvas: { width: number; height: number; dpr: number };
  targets: EngineTarget[];
  programs: EngineProgram[];
  passes: EnginePass[];
  loop: { steps: LoopStep[]; frameMs: number | null; note: string };
  /** the site's own geometry, per program: the measured attribute arrays of a quad pass (empty for a path without data.bin) */
  geometry: Array<EngineGeometry>;
  gaps: EngineGap[];
}

export interface EngineGeometry {
  program: number;
  /** what map keys and attribute names the draw used (`position`) */
  attributes: Array<{ name: string; itemSize: number; data: number[]; normalized: boolean; integer: boolean }>;
  /** the index buffer, when the draw indexed (the values are the measured ones) */
  index: number[] | null;
  /** `triangles`, `triangle-strip`, `triangle-fan`, `points`, `lines`, ... as the measured mode reads */
  mode: string;
  /** how three.js draws it: strip and fan are indexed into triangles (the site’s own corners, re-ordered) */
  kind: 'triangles' | 'points' | 'lines';
  /** how many vertices one draw covers */
  count: number;
  ev: string;
}

export interface EngineOutput {
  /** files relative to the site folder (`engine/<id>/...`) */
  files: Record<string, string>;
  report: string;
  line: string;
}

export interface EnginePlugin {
  id: string;
  /** the engine family this plugin speaks for, as a reading (`hydra-like raw WebGL2`), never as a claim about the vendor */
  family: string;
  title: string;
  /** the concepts v5 4.3 names, and what this plugin maps each one to */
  concepts: Record<EngineConcept, string>;
  /** signal ids that must all be present before this plugin may be chosen, whatever its score */
  requires: string[];
  /** signal ids that rule this plugin out, however strong the rest is (a library the site really uses is not ported) */
  veto: string[];
  /** how far its name can be claimed: `verified` only when the family is the measured fact, not a reading of it */
  confidence: EngineMatch['confidence'];
  detect(ev: EngineEvidence): EngineSignal[];
  extract(ev: EngineEvidence, match: EngineMatch): EngineIR;
  emit(ir: EngineIR): EngineOutput;
}
