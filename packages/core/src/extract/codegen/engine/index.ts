// Phase 5 (Round 93): the engine stage — read the run's recording, choose a plugin, port the engine, report it.
//
// This is the entry point `siteCodegen` calls (like `heroCodegen` before it). It reads files the run already wrote and never
// opens a browser:
//
//   * `public/rebuild/pipeline.json` — the recording as the kit rebuilt it (programs, framebuffers, passes, uniforms, frames)
//   * `public/rebuild/shaders/*` — each program's own GLSL
//   * `public/rebuild/data.bin` — the recorded vertex bytes (read only once a plugin matched)
//   * `kit/stack.json` — what the run identified the site as, which is what refuses a three.js site from being "ported"
//
// The report is written every run, whether a plugin matched or not: a site with no custom engine says which engine it has and
// why nothing was ported, and a site whose engine was below the bar says which signals were seen and what is missing.

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PipelineDoc } from '../../../replay/rebuild.ts';
import type { StackDoc } from '../../../see/stack.ts';
import { detectEngine, detectionLine, ENGINE_PLUGINS, type EngineDetection } from './detect.ts';
import { readEvidence, threeMarkersOf } from './evidence.ts';
import type { EngineGap, EngineIR, EngineMatch, EngineStack } from './types.ts';

export { buttermax } from './buttermax.ts';
export { detectEngine, ENGINE_PLUGINS } from './detect.ts';
export type { EngineEvidence, EngineIR, EngineMatch, EnginePlugin, EngineSignal } from './types.ts';

/** `kit/stack.json` as a plugin reads it: the engine, the framework and the libraries the run identified. */
export function stackEvidence(doc: StackDoc | null): EngineStack | null {
  if (!doc) return null;
  return {
    engine: doc.engine ? { name: doc.engine.name, version: doc.engine.version } : null,
    framework: doc.builder?.name ?? doc.ui?.name ?? null,
    libraries: doc.signals.filter((s) => s.category !== '3d / webgl').map((s) => ({ name: s.name, version: s.version })),
  };
}

export interface EngineCodegenInput {
  site: string;
  /** the run's `public/rebuild` folder that holds pipeline.json, shaders/ and data.bin; null when the run wrote no rebuild */
  rebuildDir: string | null;
  /** `kit/stack.json`, parsed by the caller, when the run wrote one */
  stack?: StackDoc | null;
  /** `--engine <id>`: run that plugin only (`auto` for all); `off` writes the report and ports nothing */
  only?: string | null;
}

export interface EngineCodegenResult {
  detection: EngineDetection;
  plan: EngineIR | null;
  files: Record<string, string>;
  /** `report/engine.md` */
  report: string;
  line: string;
}

const NO_ENGINE_LINE = 'engine: none in the recording';

/**
 * The one-line answer when no plugin was chosen — the same reading `detectionLine()` and `report/engine.md` give, so the line a
 * log or `extract.md` shows never contradicts the report under it. A site the stack reader identified as a library keeps that
 * library (the same-stack rule refuses to port it), so the line names the library and why no plugin ran; with no library and no
 * signals there is nothing in the recording to name, and the line says exactly that.
 */
function noMatchLine(input: {
  detection: EngineDetection;
  stack: EngineStack | null;
  three: { includes: number; builtins: string[]; materialsWithBuiltins: number } | null;
  only: string | null;
}): string {
  if (input.only === 'off') return 'engine: turned off (--engine off)';
  const library = input.stack?.engine && input.stack.engine.name !== 'webgl-unknown' ? input.stack.engine : null;
  const rejected = input.detection.rejected[0];
  // when the library is already named at the head of the line, the plugin's "ruled out: … three.js …" clause only repeats it
  const kept = rejected ? rejected.reason.split('; ').filter((p) => !p.startsWith('ruled out:')) : [];
  const why = rejected ? `; ${rejected.id}: ${(kept.length ? kept : [rejected.reason]).join('; ')}` : '';
  if (library)
    return `engine: ${library.name}${library.version ? ` ${library.version}` : ''} in the recording — the site’s own library, kept and not ported (${why.replace(/^; /, '')})`;
  if (input.three && (input.three.includes > 0 || input.three.materialsWithBuiltins > 0))
    return `engine: three.js in the recording — the site’s own library, kept and not ported (${why.replace(/^; /, '')})`;
  if (!input.detection.signals.length) return NO_ENGINE_LINE;
  return detectionLine(input.detection);
}

/** The report a run gets when no plugin was chosen: what was read, what was seen, and why nothing was ported. */
function noEngineReport(input: {
  site: string;
  detection: EngineDetection;
  /** three.js's own markers, when there was evidence to read */
  three: { includes: number; builtins: string[]; materialsWithBuiltins: number } | null;
  /** what the stack reader identified; it outranks the shader markers (a library's own raw GLSL has no chunk in it) */
  stack: EngineStack | null;
  gaps: EngineGap[];
  only: string | null;
}): string {
  const L: string[] = [];
  L.push('# The engine (Phase 5)');
  L.push('');
  if (input.only === 'off') {
    L.push(
      'The engine stage was turned off (`--engine off`): nothing was detected and nothing was ported. The recording and its kit are untouched at the run’s root.',
    );
    L.push('');
    return L.join('\n');
  }
  const library = input.stack?.engine && input.stack.engine.name !== 'webgl-unknown' ? input.stack.engine : null;
  const threeMarkers = input.three && (input.three.includes > 0 || input.three.materialsWithBuiltins > 0);
  if (library || threeMarkers) {
    if (library) {
      L.push(
        `\`${input.site}\` renders with **${library.name}${library.version ? ` ${library.version}` : ''}**, identified by the run’s stack reader from the site’s own scripts.${threeMarkers && input.three ? ` Its shaders also carry ${input.three.includes} three.js chunk include(s) and ${input.three.materialsWithBuiltins} material(s) with three’s camera uniforms.` : ' Its own shaders are written raw, with no three.js chunk in them — but the renderer that draws them is the library, not a private engine.'}`,
      );
    } else if (input.three) {
      L.push(
        `\`${input.site}\` renders with **three.js**, not with an engine of its own: ${input.three.materialsWithBuiltins} material(s) carry three’s camera uniforms and its shaders carry ${input.three.includes} three.js shader chunk include(s)${input.three.builtins.length ? ` (${input.three.builtins.slice(0, 6).join(', ')})` : ''}.`,
      );
    }
    L.push('');
    L.push(
      'A custom-engine port would replace a library the site actually uses, which the same-stack rule forbids — so no plugin was chosen, and the site’s WebGL is gen-three/gen-r3f’s subject (the passes, the shaders and the measured uniforms the kit already writes).',
    );
  } else if (!input.detection.signals.length) {
    L.push(`\`${input.site}\` left no WebGL evidence to read (no recording, or a recording with no programs), so there is no engine to detect.`);
  } else {
    L.push(
      `\`${input.site}\` runs a WebGL engine DEA could read but not identify as one of its plugins. The signals below were seen; they did not reach the bar, so nothing was ported.`,
    );
    L.push('');
    L.push('| signal | strength | what was read | evidence |');
    L.push('| --- | --- | --- | --- |');
    for (const s of input.detection.signals) L.push(`| ${s.label} | ${s.strength} | ${s.detail.replace(/\|/g, '\\|')} | \`${s.ev}\` |`);
  }
  L.push('');
  if (input.detection.rejected.length) {
    L.push('## Why each plugin was not chosen');
    L.push('');
    for (const r of input.detection.rejected) L.push(`- **${r.id}** (score ${r.score}): ${r.reason}`);
    L.push('');
    L.push(
      `The bar is a plugin’s required signals plus at least two strong ones and a weighted score (a strong signal 2, a supporting one 1, a name 0). This build has: ${ENGINE_PLUGINS.map((p) => `${p.id} (${p.family})`).join(', ')}.`,
    );
  }
  L.push('');
  L.push('## Gaps');
  L.push('');
  if (!input.gaps.length) L.push('None.');
  for (const g of input.gaps) L.push(`- **${g.what}** — ${g.why}${g.next ? ` _Next:_ ${g.next}` : ''}`);
  L.push('');
  return L.join('\n');
}

/**
 * Read the run's recording, choose a plugin, port its engine, and report either way.
 *
 * Nothing is written under `site/` unless a plugin matched: a site whose engine is three.js gets the report and no files.
 */
export async function engineCodegen(input: EngineCodegenInput): Promise<EngineCodegenResult> {
  const only = input.only ?? null;
  const read = async (rel: string): Promise<string | null> => (input.rebuildDir ? readFile(join(input.rebuildDir, rel), 'utf8').catch(() => null) : null);
  let pipeline: PipelineDoc | null = null;
  const raw = input.rebuildDir ? await readFile(join(input.rebuildDir, 'pipeline.json'), 'utf8').catch(() => null) : null;
  if (raw) {
    try {
      pipeline = JSON.parse(raw) as PipelineDoc;
    } catch {
      pipeline = null;
    }
  }
  const { evidence, gaps } = await readEvidence({
    site: input.site,
    pipeline,
    readShader: read,
    stack: stackEvidence(input.stack ?? null),
  });

  const detection = detectEngine(evidence, { only: only === 'auto' ? null : only });
  const three = pipeline ? threeMarkersOf(evidence) : null;
  const stack = stackEvidence(input.stack ?? null);
  if (!detection.match) {
    return {
      detection,
      plan: null,
      files: {},
      report: noEngineReport({ site: input.site, detection, three, stack, gaps, only }),
      line: noMatchLine({ detection, stack, three, only }),
    };
  }
  // the recorded vertices are read only now: a plugin matched, and only its port needs them
  if (input.rebuildDir) {
    const bin = await readFile(join(input.rebuildDir, 'data.bin')).catch(() => null);
    if (bin) evidence.data = new Uint8Array(bin.buffer, bin.byteOffset, bin.byteLength);
  }
  const plugin = ENGINE_PLUGINS.find((p) => p.id === detection.match?.plugin);
  if (!plugin) {
    return {
      detection,
      plan: null,
      files: {},
      report: noEngineReport({ site: input.site, detection, three, stack, gaps, only }),
      // the detection matched a plugin this build does not carry: say what was detected, not that the recording is empty
      line: detectionLine(detection),
    };
  }
  const plan = plugin.extract(evidence, detection.match as EngineMatch);
  plan.gaps = [...gaps, ...plan.gaps];
  const out = plugin.emit(plan);
  return { detection, plan, files: out.files, report: out.report, line: out.line };
}

/** The one-line answer a run's log gets, from the detection alone (used when the stage was turned off). */
export const engineLine = (d: EngineDetection): string => detectionLine(d);
