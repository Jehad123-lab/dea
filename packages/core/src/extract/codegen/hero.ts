// Phase C: which passes are the hero, and what became of each one.
//
// The hero is the part of the recorded graph that draws the site's own scene and the layers that answer the pointer and the
// scroll: the scene passes, the distortion layer and the DOM-synced quads. Bloom, the grade, antialiasing and the upscales are
// the picture's finish, not its motion, so they are not hero passes (and a pass whose role the run could not tell is left
// out rather than guessed in). Every row carries the evidence it was picked on: the recorded program, the owner the pass map
// matched and why, the decoded GLSL the program runs, and what the pass read.
//
// Phase D (Round 90) builds the app's singleton layer once, around every singleton the hero's passes read — across all of them,
// so `fboHelper` is one instance shared by the paint pass and the tunnels rather than a copy per module — and then translates
// each pass with it. A pass that reads a singleton the layer cannot carry is refused by that singleton's name, with the names
// that stopped the layer, so the report says exactly which link is missing.

import type { OrderedPass } from '../architecture.ts';
import { singletonLayerModule } from './emit.ts';
import { buildSingletonLayer, discoverSingletons, layerLine, type SingletonDecl, type SingletonLayer } from './singletons.ts';
import type { BundleIndex, DecodedBundle } from './symbols.ts';
import { indexBundle, shadersOfOwner } from './symbols.ts';
import { type TranslateLimits, translateOwner } from './translate.ts';
import type { HeroGap, HeroLayerSummary, HeroModule, HeroPassRow, HeroPlan } from './types.ts';

/** the roles that are the hero: the scene's own draws, the pointer's distortion layer, and the DOM-synced quads */
export const HERO_ROLES = new Set(['scene', 'distortion', 'dom-sync']);

/** Pick the hero's passes out of the pass map. Pure: the same pass map gives the same rows, in recorded order. */
export function heroPasses(chain: OrderedPass[]): HeroPassRow[] {
  const rows: HeroPassRow[] = [];
  for (const p of chain) {
    if (!HERO_ROLES.has(p.role)) continue;
    const evidence: string[] = [];
    evidence.push(`pass ${p.index} draws with ${p.programNames.length ? p.programNames.join(', ') : `program ${p.programs[0] ?? '?'}`}`);
    evidence.push(`role ${p.role}${p.reason ? `: ${p.reason}` : ''}`);
    if (p.owner) evidence.push(`owner ${p.owner} (the pass map's match${p.shader ? `, its GLSL is ${p.shader}` : ''})`);
    else evidence.push('no owner: no class in the teardown owns this pass');
    if (p.shader) evidence.push(`shader ${p.shader} (matched by GLSL fingerprint)`);
    if (p.inputs.length) evidence.push(`reads ${p.inputs.slice(0, 4).join(', ')}${p.inputs.length > 4 ? `, +${p.inputs.length - 4} more` : ''}`);
    rows.push({
      index: p.index,
      program: p.programs[0] ?? -1,
      programName: p.programNames[0] ?? '',
      owner: p.owner ?? null,
      role: p.role,
      shader: p.shader ?? null,
      draws: p.draws,
      inputs: p.inputs,
      confidence: p.confidence === 'verified' ? 'verified' : 'likely',
      evidence,
    });
  }
  return rows;
}

/** the layer as the plan, the manifest and the report carry it */
export function layerSummary(layer: SingletonLayer | null): HeroLayerSummary | null {
  if (!layer) return null;
  const module = singletonLayerModule(layer);
  return {
    order: layer.order,
    accepted: layer.order.map((name) => {
      const e = layer.accepted.get(name);
      return { name, className: e?.singleton.className ?? '', decls: e?.decls.length ?? 0, lines: e?.lines ?? 0, at: e?.singleton.start ?? 0 };
    }),
    refused: [...layer.refused.entries()].map(([name, r]) => ({ name, className: r.singleton.className, unresolved: r.unresolved, reason: r.reason })),
    classes: [...layer.classes],
    boot: layer.boot.map((b) => ({ code: b.code, at: b.at, target: b.target })),
    bootSkipped: layer.bootSkipped.map((b) => ({ code: b.code, at: b.at, reason: b.reason })),
    glue: layer.glue.map((g) => ({ member: g.member, code: g.code, at: g.at, from: g.from })),
    probes: [...layer.probes].map(([name, evidence]) => ({ name, evidence })),
    libraries: layerLibraries(layer),
    lines: module.split('\n').length,
    line: layerLine(layer, module.split('\n').length),
  };
}

/** the library declarations the layer carries from the bundle's own bytes, by the span the teardown recorded */
function layerLibraries(layer: SingletonLayer): Array<{ name: string; library: string }> {
  const out: Array<{ name: string; library: string }> = [];
  for (const name of layer.order) {
    const entry = layer.accepted.get(name);
    if (!entry) continue;
    for (const d of [entry.classDecl, ...entry.decls]) {
      if (d.library && !out.some((x) => x.name === d.name)) out.push({ name: d.name, library: d.library });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Build the whole plan: the hero's passes, the app's singleton layer around what they read, a module for every pass whose
 * owner translates, and a named gap for every pass that does not. Nothing is written for a pass whose owner has no class in
 * the teardown.
 */
export function buildHeroPlan(input: { site: string; chain: OrderedPass[]; bundle: DecodedBundle | null; limits?: TranslateLimits }): HeroPlan {
  const passes = heroPasses(input.chain);
  const modules: HeroModule[] = [];
  const gaps: HeroGap[] = [];
  const index: BundleIndex | null = input.bundle ? indexBundle(input.bundle) : null;
  const owners = passes.filter((p) => p.owner && input.bundle && index);
  const candidates: Map<string, SingletonDecl> = owners.length ? discoverSingletons(input.bundle as DecodedBundle, index as BundleIndex) : new Map();
  let layer: SingletonLayer | null = null;

  if (owners.length) {
    // pass one: every pass's own reads, with every singleton a reference, so the union of what the hero needs is known
    const needs = new Set<string>();
    for (const pass of owners) {
      const r = translateOwner({
        bundle: input.bundle as DecodedBundle,
        index: index as BundleIndex,
        owner: pass.owner as string,
        pass: pass.index,
        program: pass.program,
        shader: pass.shader,
        limits: input.limits,
        candidates,
      });
      for (const n of r.needs) needs.add(n);
    }
    // pass two: the layer, built once around that union, and every pass translated against it
    layer = buildSingletonLayer({ bundle: input.bundle as DecodedBundle, index: index as BundleIndex, need: needs });
  }

  for (const pass of passes) {
    if (!pass.owner) {
      gaps.push({
        pass: pass.index,
        program: pass.program,
        owner: null,
        unresolved: [],
        reason: 'no owner class: the pass map matched no class in the teardown',
        from: null,
      });
      continue;
    }
    if (!input.bundle || !index) {
      gaps.push({
        pass: pass.index,
        program: pass.program,
        owner: pass.owner,
        unresolved: [],
        reason: 'no decoded bundle for this site: run `dea code <site>` first, or pass --teardown <dir>',
        from: null,
      });
      continue;
    }
    const r = translateOwner({
      bundle: input.bundle,
      index,
      owner: pass.owner,
      pass: pass.index,
      program: pass.program,
      shader: pass.shader,
      limits: input.limits,
      candidates,
      layer,
    });
    if (r.ok) modules.push(r.module);
    else gaps.push(r.gap);
  }
  const withModule = new Set(modules.map((m) => m.pass));
  const used = modules.some((m) => m.singletons.length) ? layer : null;
  return {
    site: input.site,
    passes,
    modules,
    gaps,
    tape: passes.filter((p) => !withModule.has(p.index)).map((p) => p.index),
    bundle: input.bundle ? { modules: input.bundle.modules.length, classes: input.bundle.classes.length, shaders: input.bundle.shaders.length } : null,
    layer: layerSummary(used),
    layerModule: used ? singletonLayerModule(used) : null,
  };
}

/** The shaders a module's pass runs, from the bundle, so a report can point at the exact GLSL files. */
export function moduleShaders(bundle: DecodedBundle | null, owner: string): string[] {
  return bundle ? shadersOfOwner(bundle, owner).map((s) => s.file) : [];
}

/** one line for extract.md: what the hero plan is, in the run's own numbers */
export function heroLine(plan: HeroPlan): string {
  const owners = [...new Set(plan.passes.map((p) => p.owner).filter(Boolean))];
  const parts: string[] = [];
  parts.push(
    `${plan.passes.length} hero pass${plan.passes.length === 1 ? '' : 'es'} (${HERO_ROLES.size} roles: scene, distortion, dom-sync) over ${owners.length} owner class${owners.length === 1 ? '' : 'es'}`,
  );
  parts.push(
    plan.modules.length
      ? `${plan.modules.length} translated to three.js modules (${plan.modules.map((m) => m.owner).join(', ')})`
      : 'none translated to a three.js module',
  );
  parts.push(
    plan.tape.length
      ? `${plan.tape.length} left on the recorded tape (${plan.gaps.length} named gap${plan.gaps.length === 1 ? '' : 's'})`
      : 'nothing left on the tape',
  );
  if (plan.layer) parts.push(plan.layer.line);
  return parts.join('; ');
}
