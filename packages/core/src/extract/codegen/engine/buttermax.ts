// Phase 5 (Round 93): the Buttermax plugin — the site's own WebGL2 engine, detected from its calls and ported to three.js.
//
// Buttermax does not render with three.js. v5 chapter 3.7 says what to do with a private engine that is not on npm: "keep the
// site's shaders and pass graph exactly, and port the engine layer to three.js, labelled port:". Chapter 4.3 says how that is
// packaged: "Engine plugins for custom engines: engine-hydra-like (Buttermax) maps to three.js. One plugin per engine family,
// reused across sites." This file is that plugin for Buttermax's family: a raw WebGL2 engine with its own program/pass loop
// and a ping-pong simulation (the fluid that draws the hero).
//
// What the plugin reads, and from where (no vendor code is needed for any of it — every line comes from the run's own files):
//   * programs and their verbatim GLSL — `public/rebuild/shaders/*.vert|.frag`, named by `pipeline.json materials[]`
//   * render targets — `pipeline.json resources.framebuffers[]` → their colour attachment's measured size, format, filtering
//   * the pass graph and the loop — `pipeline.json frames[last].steps[]`, the frame's own draw order, with repeat counts
//   * ping-pong — `pipeline.json feedback[]`, which `replay/feedback.ts` read from the recording (write A reading B)
//   * uniform values — `pipeline.json materials[].uniforms`, i.e. what the page set, measured
//   * clocks — `pipeline.json clocks[]`; input links — `pipeline.json inputs[]`, and only the measured ones (`r`)
//
// What it must not claim: the vendor. `React 18.2.0, Next 13.4.5` are facts the stack reader measured, but "Active Theory's
// Hydra" is a reading of the code's shape — so `family` says `hydra-like raw WebGL2` and the confidence is `likely`, while
// every signal it rests on quotes the measurement it came from.

import type { DrawStep, PipelineDoc, UniformValue } from '../../../replay/rebuild.ts';
import { emitEngine } from './emit.ts';
import {
  glslUniforms,
  glslVersionOf,
  modeName,
  nameOfFramebuffer,
  pairsOf,
  programName,
  targetOfTexture,
  targetsOf,
  threeMarkersOf,
  valueAt,
} from './evidence.ts';
import type {
  EngineEvidence,
  EngineGap,
  EngineGeometry,
  EngineIR,
  EngineMatch,
  EnginePass,
  EnginePlugin,
  EngineProgram,
  EngineSignal,
  EngineTarget,
  EngineUniform,
  LoopStep,
} from './types.ts';

/** Uniform names that point at a fluid solver. Recorded as a `weak` signal: a name is not a measurement of behaviour. */
const FLUID_NAMES = /(curl|dissipat|pressure|velocit|dye|advect|vorticity|divergence|splat)/i;

const isTexRef = (v: unknown): v is { tex: number; kind: string } =>
  Boolean(v && typeof v === 'object' && !Array.isArray(v) && 'tex' in (v as Record<string, unknown>));

/** The sampler values a draw reads: its own overrides first, then the material's measured defaults. */
function effectiveUniforms(p: PipelineDoc, step: DrawStep): Record<string, UniformValue> {
  const material = p.materials.find((m) => m.id === step.material);
  return { ...(material?.uniforms ?? {}), ...step.uniforms } as Record<string, UniformValue>;
}

/** The draw steps of the frame the recording kept as its moment (the last frame it wrote). */
function lastFrame(p: PipelineDoc): DrawStep[] {
  const f = p.frames[p.frames.length - 1];
  return (f?.steps ?? []).filter((s): s is DrawStep => s.op === 'draw');
}

/** A draw's sampler bindings, as uniform → engine target (only the ones that read a render target). */
function samplersOf(p: PipelineDoc, step: DrawStep): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(effectiveUniforms(p, step))) {
    const first = Array.isArray(value) ? value.find(isTexRef) : isTexRef(value) ? value : null;
    if (!first) continue;
    const target = targetOfTexture(p, first.tex);
    if (target) out[name] = target;
  }
  return out;
}

const sigOfSamplers = (s: Record<string, string>): string =>
  Object.entries(s)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join(',');

/** Group consecutive draws that draw the same program into the same target with the same inputs: one repeat. */
function groupDraws(p: PipelineDoc, steps: DrawStep[], key: (s: DrawStep) => string): Array<{ first: DrawStep; repeats: number; steps: DrawStep[] }> {
  void p;
  const out: Array<{ first: DrawStep; repeats: number; steps: DrawStep[] }> = [];
  for (const s of steps) {
    const k = key(s);
    const last = out[out.length - 1];
    if (last && key(last.first) === k) {
      last.repeats++;
      last.steps.push(s);
      continue;
    }
    out.push({ first: s, repeats: 1, steps: [s] });
  }
  return out;
}

/**
 * The site's own vertices for a quad pass, read out of the recorded bytes.
 *
 * A fullscreen pass draws 3–6 vertices from the site's own buffer, and those vertices are the site's geometry as much as the
 * GLSL is its shader. They are ten numbers here, measured, so the ported pass draws the same quad instead of a PlaneGeometry
 * DEA made up. A pass that draws more than `QUAD_MAX` vertices is a real mesh, and the plugin refuses it by name (Phase 2's
 * Scene IR carries meshes; a stand-in quad would be a lie).
 */
export const QUAD_MAX = 12;

function decodeGeometry(p: PipelineDoc, data: Uint8Array | null, program: number, step: DrawStep): { geo: EngineGeometry | null; gap: EngineGap | null } {
  if (step.count > QUAD_MAX)
    return {
      geo: null,
      gap: {
        what: `program #${program} draws a mesh of ${step.count} vertices`,
        why: 'the pass is not a fullscreen quad, so its geometry is the site’s own scene mesh — a stand-in quad would change what it draws',
        next: 'Phase 2’s Scene IR (gen-three) carries the site’s meshes; this pass is listed here instead of faked',
      },
    };
  if (step.attrs.some((a) => a.div > 1))
    return {
      geo: null,
      gap: {
        what: `program #${program} draws with an instanced attribute`,
        why: 'an instanced attribute is per-instance data DEA would have to divide out; the port keeps the pass listed, not drawn',
        next: 'read the instanced attributes per instance in a later round',
      },
    };
  if (!data)
    return {
      geo: null,
      gap: {
        what: `program #${program} has no readable vertex data`,
        why: 'the run’s `public/rebuild/data.bin` was not read, so the quad’s own vertices are not at hand',
        next: 're-run without `--own-assets` (which moves stand-ins out of the recording) or read the file',
      },
    };
  const buffers = new Map(p.resources.buffers.map((b) => [b.id, b]));
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const componentSize: Record<number, { size: number; read: (o: number) => number }> = {
    5120: { size: 1, read: (o) => view.getInt8(o) },
    5121: { size: 1, read: (o) => view.getUint8(o) },
    5122: { size: 2, read: (o) => view.getInt16(o, true) },
    5123: { size: 2, read: (o) => view.getUint16(o, true) },
    5124: { size: 4, read: (o) => view.getInt32(o, true) },
    5125: { size: 4, read: (o) => view.getUint32(o, true) },
    5126: { size: 4, read: (o) => view.getFloat32(o, true) },
  };
  const attributes: EngineGeometry['attributes'] = [];
  for (const a of step.attrs) {
    const buf = buffers.get(a.buf);
    const comp = componentSize[a.type];
    if (!buf || !comp) continue;
    const stride = a.stride || comp.size * a.size;
    const out: number[] = [];
    for (let i = 0; i < step.count; i++) {
      const base = buf.o + a.off + i * stride;
      if (base + comp.size * a.size > data.byteLength) break;
      for (let c = 0; c < a.size; c++) out.push(comp.read(base + c * comp.size));
    }
    if (!out.length) continue;
    attributes.push({ name: a.name, itemSize: a.size, data: out, normalized: a.norm, integer: a.int || a.type === 5125 || a.type === 5124 });
  }
  if (!attributes.length)
    return {
      geo: null,
      gap: {
        what: `program #${program} draws vertices DEA could not read`,
        why: 'none of the draw’s attributes resolved to a recorded buffer',
        next: 'keep the run’s data.bin with the rebuild',
      },
    };
  let index: number[] | null = null;
  if (step.index) {
    const buf = buffers.get(step.index.buf);
    const comp = componentSize[step.index.type];
    if (buf && comp) {
      index = [];
      const base = buf.o + step.index.offset;
      for (let i = 0; i < step.count; i++) {
        const at = base + i * comp.size;
        if (at + comp.size > data.byteLength) break;
        index.push(comp.read(at));
      }
      if (!index.length) index = null;
    }
  }
  return {
    geo: {
      program,
      attributes,
      index,
      mode: modeName(step.mode),
      kind: /^(points)/.test(modeName(step.mode)) ? 'points' : /^(lines|line-)/.test(modeName(step.mode)) ? 'lines' : 'triangles',
      count: step.count,
      ev: `pipeline.json frames[last] draw: ${step.count} vertices, mode ${modeName(step.mode)}, attributes ${attributes.map((a) => a.name).join('/')} read from data.bin`,
    },
    gap: null,
  };
}

/** The measured uniform, classified by what the run can prove about it. */
function classifyUniform(input: {
  p: PipelineDoc;
  targets: EngineTarget[];
  program: number;
  name: string;
  value: UniformValue;
  glslType: string | undefined;
}): EngineUniform {
  const { p, targets, program, name, value } = input;
  const base = { name, value, glslType: input.glslType } as EngineUniform;
  const first = Array.isArray(value) ? value.find(isTexRef) : isTexRef(value) ? value : null;
  if (first) {
    const target = targetOfTexture(p, first.tex);
    return {
      ...base,
      role: 'sampler',
      target,
      ev: target
        ? `pipeline.json materials[] uniform ${name} sampled texture #${first.tex}, the colour attachment of ${target}`
        : `pipeline.json materials[] uniform ${name} sampled texture #${first.tex}, which is not one of the engine’s render targets (an image or a DOM readback)`,
    };
  }
  const clock = (p.clocks ?? []).find((c) => c.program === program && c.uniform === name);
  if (clock)
    return {
      ...base,
      role: 'clock',
      clock: { base: clock.base, rate: clock.rate },
      ev: `pipeline.json clocks[]: ${name} = ${clock.base} + ${clock.rate} × ms`,
    };
  const maps = (p.inputs ?? []).filter((i) => i.program === program && i.uniform === name);
  // A name-based reading is not a measurement: `--guess-drivers` is off by default, and a port must not invent a driver the
  // kit itself refused to write. Such a uniform stays at its value and is reported.
  const measured = maps.filter((i) => i.source === 'measured');
  if (measured.length)
    return {
      ...base,
      role: 'input',
      inputs: measured,
      ev: `pipeline.json inputs[] (measured, r=${measured.map((m) => m.r.toFixed(2)).join('/')}): ${measured.map((m) => `${m.kind}${m.axis ? `.${m.axis}` : ''}`).join(', ')}`,
    };
  if (maps.length)
    return {
      ...base,
      role: 'unknown',
      ev: `pipeline.json inputs[] holds a name-based reading of ${name} (r=${maps[0].r.toFixed(2)}), which is not a measurement — left at its measured value`,
    };
  // A resolution or texel-size uniform: its measured value equals a target's own size (or its reciprocal). That is arithmetic
  // on two measured numbers, not a guess from the name.
  for (const t of targets) {
    const w = t.width;
    const h = t.height;
    const v0 = valueAt(value, 0);
    const v1 = valueAt(value, 1);
    if (v0 == null || v1 == null) continue;
    const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 1e-3);
    if (near(v0, w) && near(v1, h))
      return {
        ...base,
        role: 'viewport',
        sizeOf: t.name,
        sizeKind: 'resolution',
        ev: `pipeline.json materials[] uniform ${name} = [${v0}, ${v1}] = ${t.name}’s own measured size`,
      };
    if (near(v0, 1 / w) && near(v1, 1 / h))
      return {
        ...base,
        role: 'viewport',
        sizeOf: t.name,
        sizeKind: 'texel',
        ev: `pipeline.json materials[] uniform ${name} = [${v0}, ${v1}] = one texel of ${t.name} (${w}×${h})`,
      };
  }
  return { ...base, role: 'constant', ev: `pipeline.json materials[] uniform ${name} = ${JSON.stringify(value)} (the page’s own value, measured)` };
}

export const buttermax: EnginePlugin = {
  id: 'buttermax',
  family: 'hydra-like raw WebGL2',
  title: 'Buttermax — a private WebGL2 engine, ported to three.js',
  confidence: 'likely',
  requires: ['no-three', 'stateful-loop'],
  veto: ['stack-three'],
  concepts: {
    program: 'a `THREE.RawShaderMaterial` per linked program, the site’s own GLSL, its measured uniform values',
    mesh: 'the draw’s measured vertices as a `BufferGeometry` (a fullscreen quad carries the site’s own four corners)',
    renderTarget: 'a `THREE.WebGLRenderTarget` at the measured size, format, type and filtering',
    pass: 'one program into one target; a program the frame repeats is one pass with its repeat count',
    uniformBlock: 'the program’s declared blocks, named with the binding point the recording shows (not rewritten as UBOs)',
    loop: 'the frame’s own draw and clear order, with its repeats and the ping-pong swaps the recording shows',
  },

  detect(ev: EngineEvidence): EngineSignal[] {
    const p = ev.pipeline;
    if (!p) return [];
    const signals: EngineSignal[] = [];
    const three = threeMarkersOf(ev);
    const stackEngine = ev.stack?.engine?.name ?? null;
    // The run's stack reader is the decisive evidence about a library: lusion.co's own shaders are raw GLSL with no three.js
    // chunk in them, but its *renderer* is three.js, identified from the bundle's own markers. A site that renders with a
    // library is not a site with a private engine, whatever its shaders look like.
    if (stackEngine && stackEngine !== 'webgl-unknown')
      signals.push({
        id: 'stack-three',
        label: `the site renders with ${stackEngine}`,
        strength: 'strong',
        detail: `the run’s stack reader identified ${stackEngine}${ev.stack?.engine?.version ? ` ${ev.stack.engine.version}` : ''} from the site’s own scripts: its own raw GLSL is drawn by that library, not by a private engine`,
        ev: 'kit/stack.json engine',
      });
    if (three.includes === 0 && three.materialsWithBuiltins === 0 && ev.shaders.length > 0 && !signals.some((s) => s.id === 'stack-three'))
      signals.push({
        id: 'no-three',
        label: 'no three.js anywhere',
        strength: 'strong',
        detail: `${ev.shaders.length} program(s) read, none carries a three.js shader chunk and no material carries three’s camera uniforms`,
        ev: 'shaders/*.vert|frag (#include count 0); pipeline.json materials[].builtins (empty)',
      });
    if (p.glVersion === 2)
      signals.push({
        id: 'webgl2',
        label: 'WebGL 2',
        strength: 'supporting',
        detail: 'the recorded context is WebGL2, which a private engine of this era targets',
        ev: 'pipeline.json glVersion',
      });
    const pairs = pairsOf(p);
    if (pairs.length)
      signals.push({
        id: 'stateful-loop',
        label: 'a stateful simulation',
        strength: 'strong',
        detail: `${pairs.length} pass(es) write a target while reading it or its pair: the loop's state lives in a render target, frame to frame`,
        ev: `pipeline.json feedback[] (${pairs.map((x) => `${programName(x.program)}: ${x.target}↔${x.pair}`).join(', ')})`,
      });
    const draws = lastFrame(p);
    const perTarget = new Map<string, Map<number, number>>();
    for (const d of draws) {
      const key = String(d.target);
      const m = perTarget.get(key) ?? new Map<number, number>();
      m.set(d.material, (m.get(d.material) ?? 0) + 1);
      perTarget.set(key, m);
    }
    let iterated = { material: 0, target: 0, times: 0 };
    for (const [target, m] of perTarget) for (const [material, times] of m) if (times > iterated.times) iterated = { material, target: Number(target), times };
    if (iterated.times >= 3)
      signals.push({
        id: 'iterated-program',
        label: 'a solver iteration',
        strength: 'supporting',
        detail: `one program is drawn ${iterated.times}× into one target in a single frame (a relaxation or accumulation step)`,
        ev: `pipeline.json frames[last]: material ${iterated.material} × ${iterated.times} into framebuffer ${iterated.target}`,
      });
    const targets = targetsOf(p);
    const buffers = targets.filter((t) => t.name !== 'canvas');
    const floats = buffers.filter((t) => t.type === 'half-float' || t.type === 'float');
    if (floats.length >= 2)
      signals.push({
        id: 'half-float-targets',
        label: 'floating-point state buffers',
        strength: 'supporting',
        detail: `${floats.length} render targets hold float data (${floats.map((t) => `${t.format} ${t.width}×${t.height}`).join(', ')}) — a simulation's state, not a picture`,
        ev: 'pipeline.json resources.framebuffers[] → textures’ internal formats',
      });
    const areas = buffers.map((t) => t.width * t.height).filter((n) => n > 0);
    if (areas.length >= 2 && Math.max(...areas) / Math.min(...areas) >= 4)
      signals.push({
        id: 'two-scales',
        label: 'a coarse solver and a fine picture',
        strength: 'supporting',
        detail: `the targets span ${Math.min(...areas)} px² to ${Math.max(...areas)} px² (×${(Math.max(...areas) / Math.min(...areas)).toFixed(0)}) — the shape of a velocity grid beside a dye grid`,
        ev: 'pipeline.json resources.framebuffers[] sizes',
      });
    const quads = draws.filter((d) => d.count <= QUAD_MAX).length;
    if (draws.length && quads / draws.length >= 0.8)
      signals.push({
        id: 'fullscreen-quads',
        label: 'fullscreen passes',
        strength: 'supporting',
        detail: `${quads} of ${draws.length} draw(s) cover a quad: the engine composites through its targets instead of drawing a scene`,
        ev: 'pipeline.json frames[last] draws’ vertex counts',
      });
    const fluid = new Set<string>();
    for (const m of p.materials) for (const name of Object.keys(m.uniforms)) if (FLUID_NAMES.test(name)) fluid.add(name);
    if (fluid.size >= 2)
      signals.push({
        id: 'fluid-names',
        label: 'fluid-solver uniform names',
        strength: 'weak',
        detail: `${fluid.size} uniform name(s) read like a fluid solver (${[...fluid].slice(0, 6).join(', ')}) — a name is not behaviour, so this is recorded and not counted`,
        ev: 'pipeline.json materials[].uniforms names',
      });
    if (ev.stack && (ev.stack.engine == null || ev.stack.engine.name === 'webgl-unknown'))
      signals.push({
        id: 'stack-unknown-engine',
        label: 'the stack reader found no 3D library',
        strength: 'supporting',
        detail: 'the run’s own stack read identified no engine: the WebGL is the site’s own code, not a library’s',
        ev: 'kit/stack.json engine',
      });
    return signals;
  },

  extract(ev: EngineEvidence, match: EngineMatch): EngineIR {
    const p = ev.pipeline as PipelineDoc;
    const gaps: EngineGap[] = [];
    const targets = targetsOf(p);
    for (const { target, pair } of pairsOf(p)) {
      const a = targets.find((t) => t.name === target);
      const b = targets.find((t) => t.name === pair);
      if (a) a.pair = pair;
      if (b) b.pair = target;
    }
    const draws = lastFrame(p);
    const shaderOf = (id: number) => ev.shaders.find((s) => s.program === id);

    // ---- programs ------------------------------------------------------------------------------------------------------
    const programs: EngineProgram[] = [];
    const geometry: EngineGeometry[] = [];
    for (const m of p.materials) {
      if (programs.some((x) => x.id === m.program)) continue;
      const shader = shaderOf(m.program);
      if (!shader) continue; // readEvidence already named it as a gap
      const declared = glslUniforms(shader.vertex, shader.fragment);
      const uniforms = Object.entries(m.uniforms).map(([name, value]) =>
        classifyUniform({ p, targets, program: m.program, name, value, glslType: declared.get(name)?.type }),
      );
      const firstDraw = draws.find((d) => d.material === m.id);
      const blend = m.state.blend ? `recorded (src ${m.state.blend.src}, dst ${m.state.blend.dst})` : null;
      programs.push({
        id: m.program,
        name: programName(m.program),
        vertex: shader.vertex,
        fragment: shader.fragment,
        glslVersion: glslVersionOf(shader.vertex, shader.fragment),
        uniforms,
        blocks: m.blocks ?? [],
        state: {
          depthTest: Boolean(m.state.depth?.test),
          depthWrite: Boolean(m.state.depth?.write),
          blending: blend,
          cull: m.state.cull?.face ?? null,
        },
        attributes: firstDraw ? [...new Set(firstDraw.attrs.map((a) => a.name))] : [],
        draws: draws.filter((d) => d.material === m.id).length,
        ev: `pipeline.json materials[] #${m.id} → program #${m.program}; shaders/${shader ? `${programName(m.program)}.vert|frag` : '?'}`,
      });
      // geometry: the measured quad of this program's first draw
      if (firstDraw) {
        const { geo, gap } = decodeGeometry(p, ev.data, m.program, firstDraw);
        if (geo) geometry.push(geo);
        if (gap) gaps.push(gap);
      }
      if (m.blocks?.length)
        gaps.push({
          what: `program #${m.program} declares ${m.blocks.length} uniform block(s) (${m.blocks.map((b) => `${b.name}@${b.binding}`).join(', ')})`,
          why: 'a block’s bytes live in a uniform buffer three.js would have to own; the port names the block and its binding point and keeps the program’s loose uniforms',
          next: 'bind the recorded UBO bytes as `THREE.UniformsGroup`s in a later round',
        });
      if (uniforms.some((u) => u.role === 'unknown'))
        gaps.push({
          what: `program #${m.program} has ${uniforms.filter((u) => u.role === 'unknown').length} uniform(s) with no measured driver`,
          why: 'the run holds only a name-based reading of them, which is not a measurement; they keep the page’s own value and are not driven by an invented rule',
          next: 'an input probe that measures them (`--input-probe`) turns them into measured drivers',
        });
    }

    // ---- passes and the loop -------------------------------------------------------------------------------------------
    const roleByIndex = new Map(p.passes.map((x) => [x.index, x]));
    const pas = (fb: number) => nameOfFramebuffer(p, fb);
    const feedback = pairsOf(p);
    const passGroups = groupDraws(p, draws, (s) => `${s.material}|${s.target}`);
    const passes: EnginePass[] = passGroups.map(({ first, repeats, steps }) => {
      const target = pas(first.target);
      const pair = feedback.find(
        (f) => f.target === target && f.program === programs.find((x) => x.id === p.materials.find((m) => m.id === first.material)?.program)?.id,
      );
      const role: EnginePass['role'] = pair ? 'simulation' : target === 'canvas' ? 'final' : 'layer';
      const meta = roleByIndex.get(first.pass);
      return {
        index: first.pass,
        program: programs.find((x) => x.id === p.materials.find((m) => m.id === first.material)?.program)?.id ?? -1,
        target: target === 'canvas' ? null : target,
        repeats,
        role,
        roleWhy: meta ? `${meta.role} — ${meta.why}` : 'the frame’s own draw order (no pass entry was written for it)',
        samplers: samplersOf(p, steps[steps.length - 1]),
        swaps: pair ? [[pair.target, pair.pair]] : [],
        vertices: first.count,
        ev: `pipeline.json frames[last] draws of material ${first.material} → framebuffer ${first.target}${repeats > 1 ? `, ×${repeats}` : ''}`,
      };
    });

    const steps: LoopStep[] = [];
    for (const s of p.frames[p.frames.length - 1]?.steps ?? []) {
      if (s.op === 'clear') {
        steps.push({
          op: 'clear',
          target: s.target ? pas(s.target) : null,
          color: s.color,
          depth: s.depth,
          bits: s.bits,
          ev: `pipeline.json frames[last] clear → framebuffer ${s.target}`,
        });
        continue;
      }
      if (s.op !== 'draw') continue;
      steps.push({
        op: 'draw',
        program: programs.find((x) => x.id === p.materials.find((m) => m.id === (s as DrawStep).material)?.program)?.id ?? -1,
        target: pas(s.target) === 'canvas' ? null : pas(s.target),
        repeats: 1,
        samplers: samplersOf(p, s),
        swaps: [],
        ev: `pipeline.json frames[last] draw → framebuffer ${s.target}`,
      });
    }
    // merge consecutive steps that are the same program, target and inputs, and attach the ping-pong swap to the step that
    // performs it (the recording shows which target pair the pass alternates between)
    const merged: LoopStep[] = [];
    for (const st of steps) {
      const last = merged[merged.length - 1];
      if (
        st.op === 'draw' &&
        last?.op === 'draw' &&
        last.program === st.program &&
        last.target === st.target &&
        sigOfSamplers(last.samplers) === sigOfSamplers(st.samplers)
      ) {
        last.repeats++;
        continue;
      }
      merged.push(st);
    }
    for (const st of merged) {
      if (st.op !== 'draw') continue;
      const pair = feedback.find((f) => f.program === st.program && f.target === st.target);
      if (pair) st.swaps = [[pair.target, pair.pair]];
    }
    const rawSteps = (p.frames[p.frames.length - 1]?.steps ?? []).filter((s) => s.op === 'gl').length;
    if (rawSteps)
      gaps.push({
        what: `${rawSteps} raw WebGL call(s) in the frame are not ported`,
        why: 'a recorded call three.js has no word for (an upload, a bind, a readback) — the kit runs it as recorded, a code port cannot',
        next: 'read them one by one and map the ones that matter (a texture upload per frame is usually a video or a DOM readback)',
      });
    if (!targets.some((t) => t.name === 'canvas' && t.width > 0))
      gaps.push({ what: 'the canvas size was not recorded', why: 'pipeline.json canvas is empty', next: 're-run the capture' });
    for (const t of targets)
      if (t.name !== 'canvas' && t.type === 'unknown')
        gaps.push({ what: `${t.name} has an internal format DEA does not name`, why: `ifmt was not in its table`, next: 'add the format to evidence.ts' });

    // ---- products, transition, final layer: what this recording does and does not hold -----------------------------------
    // The hero's three other layers are named in v5 chapter 1.3: the product spins (pre-rendered 16/64-frame sprite sheets,
    // the mouse's x picking the frame), the dot transition (2.6 s, triggered by routing) and the final effect layer (the last
    // passes into the canvas). The last one is here as `final` passes. The others need evidence this capture does not carry,
    // and saying so is the honest answer:
    const spriteUploads = p.resources.textures.filter((t) => (t.levels?.[0]?.w ?? 1) >= 512 && (t.levels?.[0]?.h ?? 1) >= 512 && t.levels?.[0]?.d === 1).length;
    const unreadable = p.resources.textures.filter((t) => t.missing).length;
    gaps.push({
      what: 'the product spins (pre-rendered sprite sheets, the pointer’s x picking the frame) are not in this recording',
      why:
        spriteUploads > 0
          ? `${spriteUploads} large image texture(s) were uploaded, but nothing here links a frame index to the pointer, and the device draws on a second canvas`
          : 'no large sprite sheet was uploaded in the captured context, and the device draws on a second canvas',
      next: 'a capture per canvas, with the pointer swept across the product, and the frame-index uniform measured like any other input',
    });
    if (unreadable)
      gaps.push({
        what: `${unreadable} recorded texture(s) were not readable`,
        why: 'the recording marked them missing',
        next: 're-record with the texture kept',
      });
    gaps.push({
      what: 'the dot transition is not in this recording',
      why: 'it runs on a route change (v5 1.3: 2.6 s, from where you click); a single-page capture never triggers it',
      next: 'a capture that clicks a route link and holds the transition, then the same pass graph is read for it',
    });

    const frameMs = p.loop?.ms?.length ? Math.round(p.loop.ms.reduce((a, b) => a + b, 0) / p.loop.ms.length) : null;
    return {
      site: ev.site,
      engine: { id: 'buttermax', family: match.family, title: buttermax.title, confidence: match.confidence, signals: match.signals },
      glVersion: p.glVersion,
      canvas: { width: p.canvas.w, height: p.canvas.h, dpr: p.canvas.w ? Math.max(1, Math.round((p.viewport?.w ?? p.canvas.cssW) / p.canvas.w)) : 1 },
      targets,
      programs,
      passes,
      loop: {
        steps: merged,
        frameMs,
        note: 'the measured frame’s own order; a repeated program keeps its repeat count, and a ping-pong pass swaps its pair after it draws',
      },
      geometry,
      gaps,
    };
  },

  emit(ir: EngineIR) {
    return emitEngine(ir);
  },
};
