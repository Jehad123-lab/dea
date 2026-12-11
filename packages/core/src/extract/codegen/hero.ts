// Phase C: which passes are the hero, and what became of each one.
//
// The hero is the part of the recorded graph that draws the site's own scene and the layers that answer the pointer and the
// scroll: the scene passes, the distortion layer and the DOM-synced quads. Bloom, the grade, antialiasing and the upscales are
// the picture's finish, not its motion, so they are not hero passes (and a pass whose role the run could not tell is left
// out rather than guessed in). Every row carries the evidence it was picked on: the recorded program, the owner the pass map
// matched and why, the decoded GLSL the program runs, and what the pass read.

import type { OrderedPass } from '../architecture.ts';
import type { BundleIndex, DecodedBundle } from './symbols.ts';
import { indexBundle, shadersOfOwner } from './symbols.ts';
import { type TranslateLimits, translateOwner } from './translate.ts';
import type { HeroGap, HeroModule, HeroPassRow, HeroPlan } from './types.ts';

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

/**
 * Build the whole plan: the hero's passes, a module for every pass whose owner translates, and a named gap for every pass
 * that does not. Nothing is written for a pass whose owner has no class in the teardown.
 */
export function buildHeroPlan(input: { site: string; chain: OrderedPass[]; bundle: DecodedBundle | null; limits?: TranslateLimits }): HeroPlan {
  const passes = heroPasses(input.chain);
  const modules: HeroModule[] = [];
  const gaps: HeroGap[] = [];
  const index: BundleIndex | null = input.bundle ? indexBundle(input.bundle) : null;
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
    });
    if (r.ok) modules.push(r.module);
    else gaps.push(r.gap);
  }
  const withModule = new Set(modules.map((m) => m.pass));
  return {
    site: input.site,
    passes,
    modules,
    gaps,
    tape: passes.filter((p) => !withModule.has(p.index)).map((p) => p.index),
    bundle: input.bundle ? { modules: input.bundle.modules.length, classes: input.bundle.classes.length, shaders: input.bundle.shaders.length } : null,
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
  return parts.join('; ');
}
