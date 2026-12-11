// Phase C: one decoded class → one three.js module.
//
// The translator never writes a line of behaviour. It takes the class the pass map names as the pass's owner, keeps the
// class's own fields and methods exactly as the bundle carries them (re-printed from the decoded AST, so the module is
// readable, with a comment above every member naming where that member came from), and gives the class a home inside the
// kit: its own module-scope dependencies from the bundle, three.js by name, and the page singletons the kit can honestly
// supply. A name that does not resolve to one of those is a refusal — the pass stays on the recorded tape and the report
// names what was missing.
//
// Phase D (Round 90) adds the last of those: the app's own singletons. `fboHelper`, `blur`, `math`, `browser$1` are the
// site's instances, built by the site's own code — the layer (`singletons.ts`, `rebuild/hero/singletons.js`) carries one of
// each for the whole kit, and a module that reads one imports it. What the module reads on such a singleton is the site's own
// field (`properties.postprocessing`), which the layer has; the fields the kit *measures* (the pointer, the scroll, the
// viewport) stay the bus's, exactly as in Phase C.

import { generate } from '@babel/generator';
import { parse } from '@babel/parser';
import { classMembers, declaredNames, freeNames } from './scope.ts';
import type { SingletonDecl, SingletonLayer } from './singletons.ts';
import {
  BUS_ADAPTERS,
  type BundleIndex,
  classNodeOf,
  type DecodedBundle,
  declCodeOf,
  declNodeOf,
  probeEvidence,
  resolveName,
  shadersOfOwner,
} from './symbols.ts';
import type { DecodedDecl, HeroGap, HeroModule } from './types.ts';

export interface TranslateLimits {
  /** how many decoded declarations one module may carry (default 12) */
  maxDecls?: number;
  /** how many lines one module may carry (default 800) */
  maxLines?: number;
}

export interface TranslateInput {
  bundle: DecodedBundle;
  index: BundleIndex;
  /** the class the pass map named as the pass's owner */
  owner: string;
  /** the pass and program the module is written for (they go in the module's header) */
  pass: number;
  program: string | number;
  /** the decoded GLSL file the program runs, when the teardown's fingerprint matched one */
  shader?: string | null;
  limits?: TranslateLimits;
  /** every singleton the bundle declares, so a read of one is a reference rather than a copied declaration */
  candidates?: Map<string, SingletonDecl>;
  /** the singletons the layer actually carries: reads of these are imports, reads of the rest are refused by name */
  layer?: SingletonLayer | null;
}

export type TranslateResult = { ok: true; module: HeroModule; needs: string[] } | { ok: false; gap: HeroGap; needs: string[] };

const MAX_DECLS = 12;
const MAX_LINES = 800;

const tag = (line: string) => `// @evidence ${line}`;
const ind = (text: string) =>
  text
    .split('\n')
    .map((l) => (l ? `  ${l}` : l))
    .join('\n');

/** the names a class's own source declares for its uniforms: every `u_something` key it reads or writes */
function uniformNames(code: string): Set<string> {
  const out = new Set<string>();
  for (const m of code.matchAll(/\bu_[A-Za-z0-9_]+/g)) out.add(m[0]);
  return out;
}

/** the fields a class reads on one of the page singletons, as `input.mouseXY` */
function adapterReads(node: any, names: Set<string>): Set<string> {
  const out = new Set<string>();
  const scan = (n: any) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) {
      for (const c of n) scan(c);
      return;
    }
    if (n.type === 'MemberExpression' && n.object?.type === 'Identifier' && names.has(n.object.name) && !n.computed && n.property?.type === 'Identifier')
      out.add(`${n.object.name}.${n.property.name}`);
    for (const k of Object.keys(n)) {
      if (k === 'type' || k === 'start' || k === 'end' || k === 'loc' || k === 'extra' || k.startsWith('_')) continue;
      scan(n[k]);
    }
  };
  scan(node);
  return out;
}

/** the evidence tag a decoded declaration carries: its file, its byte range, and the library span it came from */
function declTag(decl: DecodedDecl): string {
  const where = decl.library ? ` inside the teardown’s '${decl.library}' span — the site shipped this code` : '';
  return `${decl.file} ${decl.kind} ${decl.name} [${decl.start}-${decl.end}]${where}`;
}

/** a class's members, re-printed from its decoded AST with a comment above every one of them */
export function classCodeWithTags(decl: DecodedDecl): string {
  const ast = parse(decl.code, { sourceType: 'module', allowReturnOutsideFunction: true, errorRecovery: true });
  const cls = ast.program.body.find((s: any) => s.type === 'ClassDeclaration' && s.id?.name === decl.name) as any;
  if (!cls) return `${tag(`decoded: ${declTag(decl)}`)}\n${decl.code}`;
  const lines: string[] = [tag(`decoded: ${declTag(decl)} of the bundle`)];
  const head = generate({ ...cls, body: { ...cls.body, body: [] } }).code.replace(/\{\s*\}$/, '{');
  lines.push(head);
  for (const member of cls.body.body) {
    const name = member.key?.name ?? member.key?.value ?? 'member';
    const kind = member.kind === 'constructor' ? 'constructor' : member.type === 'ClassProperty' ? 'field' : 'method';
    lines.push(`  ${tag(`decoded: ${decl.file} ${decl.name}.${name} (${kind}) [${decl.start + (member.start ?? 0)}]`)}`);
    const printed = generate(member).code;
    lines.push(
      printed
        .split('\n')
        .map((l) => `  ${l}`)
        .join('\n'),
    );
  }
  lines.push('}');
  return lines.join('\n');
}

/** a declaration the module carries, as the module writes it: a class with a tag above every member, a statement as it is */
export function decodedCodeWithTags(decl: DecodedDecl): string {
  if (decl.kind === 'class') return classCodeWithTags(decl);
  const head = tag(`decoded: ${declTag(decl)}`);
  return `${head}\n${declCodeOf(decl)}`;
}

/**
 * Translate one pass owner. Everything the emitted module runs is the site's own bytes or the kit's own bus; a single
 * unresolved name refuses the whole module rather than writing a line with no evidence behind it.
 *
 * `needs` is what the module reads of the app's singleton layer, whether or not it translated: `buildHeroPlan` collects
 * them across every pass, builds the layer once for the union, and translates again with it.
 */
export function translateOwner(input: TranslateInput): TranslateResult {
  const { bundle, index, owner, pass, program, shader } = input;
  const maxDecls = input.limits?.maxDecls ?? MAX_DECLS;
  const maxLines = input.limits?.maxLines ?? MAX_LINES;
  const candidates = input.candidates ?? new Map<string, SingletonDecl>();
  const needs = new Set<string>();
  const decl = index.classDecls.get(owner);
  if (!decl) {
    return {
      ok: false,
      needs: [],
      gap: {
        pass,
        program,
        owner,
        unresolved: [owner],
        reason: `the teardown has no class named ${owner}`,
        from: null,
      },
    };
  }
  const classNode = classNodeOf(decl);
  if (!classNode) {
    return {
      ok: false,
      needs: [],
      gap: { pass, program, owner, unresolved: [owner], reason: `${owner}: the decoded class could not be parsed`, from: decl.file },
    };
  }
  const members = classMembers(classNode);
  const self = { name: owner, fields: new Set(members.fields) };
  const uniforms = uniformNames(decl.code);
  const ctx = {
    index,
    self,
    uniforms,
    singletons: candidates,
    memberOf: (singleton: string, member: string) => {
      const target = index.classDecls.get(candidates.get(singleton)?.className ?? '');
      if (!target) return false;
      const m = classMembers(classNodeOf(target));
      return m.fields.includes(member) || m.methods.has(member);
    },
  };

  // the pass's own class may be one of the app's singletons: the site already built that instance, and its own init sequence
  // initialises it. Then the module *is* the instance and its update — the class's own code lives in the layer, once, instead of
  // being copied into the module (and its whole closure with it).
  const layer = input.layer ?? null;
  const sharedOf = [...candidates.values()].filter((c) => c.className === owner);
  const shared = sharedOf.find((c) => !layer || layer.accepted.has(c.name));
  if (shared) {
    needs.add(shared.name);
    const why = layer && !layer.accepted.has(shared.name) ? (layer.refused.get(shared.name)?.reason ?? 'the layer does not carry it') : null;
    if (why) {
      return {
        ok: false,
        needs: [...needs],
        gap: {
          pass,
          program,
          owner,
          unresolved: [shared.name],
          reason: `${owner}: the pass draws with the app's own instance '${shared.name}', and the layer cannot carry it (${why})`,
          from: decl.file,
        },
      };
    }
    const updateParams = members.methods.get('update')?.params?.length ?? 0;
    const hasUpdate = members.methods.has('update');
    const shaders = shader ? [shader] : shadersOfOwner(bundle, owner).map((s) => s.file);
    const body: string[] = [];
    body.push(`// The hero pass translated from the site's own decoded code, rebuilt as a three.js module.`);
    body.push(`// Net: ${owner}, pass ${pass} of the recorded graph, program ${program}${shader ? `, shader ${shader}` : ''}.`);
    body.push(
      tag(
        `choice: the app builds this class once (${JSON.stringify(shared.text)}), so the pass reads that instance instead of a second one — its class is ${shared.className} in rebuild/hero/singletons.js`,
      ),
    );
    body.push(tag(`decoded: ${decl.file} class ${owner} [${decl.start}-${decl.end}] of the bundle (in the layer, re-printed from the decoded AST)`));
    body.push(
      tag(`decoded: ${shared.decl.file} byte ${shared.start} ${JSON.stringify(shared.text)} — the app's own instance, built and initialised by the layer`),
    );
    body.push(tag('glue: the module is created and updated by rebuild/rebuild.js; a throw leaves the pass on the recorded tape'));
    body.push(`import { ${shared.name} } from './singletons.js';`);
    body.push('');
    body.push('export const meta = {');
    body.push(`  owner: ${JSON.stringify(owner)},`);
    body.push(`  pass: ${pass},`);
    body.push(`  program: ${JSON.stringify(program)},`);
    body.push(`  shader: ${JSON.stringify(shader ?? null)},`);
    body.push(`  shaders: ${JSON.stringify(shaders)},`);
    body.push(`  source: ${JSON.stringify(decl.file)},`);
    body.push(`  bytes: [${decl.start}, ${decl.end}],`);
    body.push('  decoded: [],');
    body.push('  adapters: [],');
    body.push(`  singletons: ${JSON.stringify([shared.name])},`);
    body.push('  probes: [],');
    body.push('};');
    body.push('');
    body.push('/** The pass. The instance is the app’s own; its update runs with the frame’s own dt, from the bus. */');
    body.push('export function create() {');
    body.push(`  const instance = ${shared.name}; ${tag(`decoded: ${JSON.stringify(shared.text)} — the app's own instance (byte ${shared.start})`)}`);
    body.push('  return {');
    body.push('    meta,');
    body.push('    instance,');
    if (hasUpdate) {
      body.push(`    update(frame) { ${tag(`glue: ${owner}.update(${updateParams > 1 ? 'dt, time' : 'dt'}) — the frame's own numbers, from the bus`)}`);
      body.push(`      instance.update(${[...Array(updateParams)].map((_, i) => (i === 0 ? 'frame.dt' : 'frame.time')).join(', ')});`);
      body.push('    },');
    }
    body.push('  };');
    body.push('}');
    body.push('');
    const code = body.join('\n');
    return {
      ok: true,
      needs: [...needs],
      module: {
        pass,
        program,
        owner,
        file: `public/rebuild/hero/${owner}.js`,
        code,
        decoded: [],
        adapters: [],
        singletons: [shared.name],
        probes: [],
        lines: code.split('\n').length,
        shaders,
      },
    };
  }

  // adapter reads the bus can supply, the ones the site's own singleton behind the adapter supplies, and the ones nothing does
  const adapterNames = new Set(Object.keys(BUS_ADAPTERS));
  const reads = adapterReads(classNode, adapterNames);
  const unsupported: string[] = [];
  const singletonMembers: Array<{ name: string; from: string }> = [];
  for (const read of reads) {
    const [obj, field] = read.split('.');
    if (BUS_ADAPTERS[obj]?.fields.includes(field)) continue;
    // `properties.postprocessing` is not a measurement: it is the site's own field on its own Properties instance, which the
    // layer carries. The measured fields stay the bus's (they are the ones the kit can prove).
    if (candidates.has(obj) && ctx.memberOf(obj, field)) {
      needs.add(obj);
      singletonMembers.push({ name: read, from: `the site’s own ${candidates.get(obj)?.className} instance (${field}), carried by the layer` });
      continue;
    }
    unsupported.push(read);
  }

  // the class's free names, then the free names of every decoded declaration the module carries, depth-limited
  const unresolved: string[] = [];
  const probes = new Map<string, string>();
  const exampleUsed = new Map<string, string>();
  const carried: DecodedDecl[] = [];
  const seen = new Set<string>([owner]);
  const queue: Array<{ name: string; node: any; decl?: DecodedDecl }> = [{ name: owner, node: classNode, decl }];
  while (queue.length) {
    const item = queue.shift() as { name: string; node: any; decl?: DecodedDecl };
    const free = freeNames(item.node, [item.name, ...declaredNames(item.node), ...Object.keys(BUS_ADAPTERS)]);
    for (const name of free) {
      if (seen.has(name)) continue;
      const res = resolveName(name, ctx);
      switch (res.kind) {
        case 'self':
        case 'uniform':
        case 'global':
        case 'adapter':
        case 'three':
          break;
        case 'three-example':
          exampleUsed.set(res.name, res.from);
          break;
        case 'singleton': {
          // the app's own instance: one import, never a copy of its class
          seen.add(name);
          needs.add(name);
          break;
        }
        case 'decoded': {
          seen.add(name);
          carried.push(res.decl);
          if (carried.length > maxDecls) break;
          if (res.decl.kind === 'class') {
            const node = classNodeOf(res.decl);
            if (node) queue.push({ name: res.decl.name, node, decl: res.decl });
          } else {
            const stmt = declNodeOf(res.decl);
            if (stmt) queue.push({ name: res.decl.name, node: stmt, decl: res.decl });
          }
          break;
        }
        default:
          // a name nothing declares, which the site's own code tests for first: bound to `undefined` with that test as evidence
          if (!probes.has(name)) {
            const evidence = probeEvidence(item.node, name);
            if (evidence) probes.set(name, evidence);
          }
          if (!probes.has(name) && !unsupported.includes(name) && !unresolved.includes(name)) unresolved.push(name);
      }
    }
    if (carried.length > maxDecls) break;
  }

  if (carried.length > maxDecls) {
    return {
      ok: false,
      needs: [...needs],
      gap: {
        pass,
        program,
        owner,
        unresolved: [],
        reason: `${owner}: its dependency closure is larger than the ${maxDecls} declarations one module may carry (${carried.length}+ declarations, the scene's singletons travel with it)`,
        from: decl.file,
      },
    };
  }
  if (unresolved.length || unsupported.length) {
    const names = [...new Set([...unresolved, ...unsupported])];
    return {
      ok: false,
      needs: [...needs],
      gap: {
        pass,
        program,
        owner,
        unresolved: names.slice(0, 24),
        reason: `${owner}: ${names.length} name(s) resolve to nothing the module can carry (${names.slice(0, 6).join(', ')}${names.length > 6 ? ', …' : ''})`,
        from: decl.file,
      },
    };
  }

  // what the module reads of the app's singletons, and which of them the layer could not carry
  const refusedReads = [...needs].filter((n) => layer?.refused.has(n));
  if (refusedReads.length) {
    const first = refusedReads[0];
    const why = layer?.refused.get(first);
    return {
      ok: false,
      needs: [...needs],
      gap: {
        pass,
        program,
        owner,
        unresolved: [first, ...refusedReads.slice(1)],
        reason: `${owner}: it reads ${refusedReads.join(', ')} on the app's singleton layer, which the layer cannot carry (${why?.reason ?? 'refused'})`,
        from: decl.file,
      },
    };
  }
  if (layer) {
    const missing = [...needs].filter((n) => !layer.accepted.has(n));
    if (missing.length) {
      return {
        ok: false,
        needs: [...needs],
        gap: {
          pass,
          program,
          owner,
          unresolved: missing,
          reason: `${owner}: it reads ${missing.join(', ')}, and the plan's layer carries neither an instance nor a refusal for ${missing.length === 1 ? 'it' : 'them'}`,
          from: decl.file,
        },
      };
    }
  }
  const used = [...needs].sort();

  // what the class reads on the page singletons, so the module says which bus field each one comes from
  const adapters = [...reads]
    .filter((read) => BUS_ADAPTERS[read.split('.')[0]]?.fields.includes(read.split('.')[1]))
    .sort()
    .map((read) => {
      const [obj, field] = read.split('.');
      return { name: `${obj}.${field}`, from: `${BUS_ADAPTERS[obj].from} (${field})` };
    })
    .concat(singletonMembers.sort((a, b) => a.name.localeCompare(b.name)));

  // the decoded declarations, dependencies first (a declaration's own decoded dependencies are emitted before it)
  const ordered: DecodedDecl[] = [];
  const emit = (d: DecodedDecl, stack: Set<string>) => {
    if (ordered.some((x) => x.name === d.name) || stack.has(d.name)) return;
    stack.add(d.name);
    const node = d.kind === 'class' ? classNodeOf(d) : declNodeOf(d);
    const free = node ? freeNames(node, [d.name]) : new Set<string>();
    for (const name of free) {
      const res = resolveName(name, ctx);
      if (res.kind === 'decoded' && res.decl.name !== d.name) emit(res.decl, stack);
    }
    ordered.push(d);
  };
  for (const d of carried) emit(d, new Set());
  // the class itself last: every declaration it reads sits above it
  ordered.push(decl);

  // the layer's own classes and names are not three.js's and not this module's to declare
  const declaredHere = new Set<string>([...ordered.map((d) => d.name), ...used, ...probes.keys()]);

  // three.js names in the closure become imports, never copies of the bundled library
  const threeUsed = new Set<string>();
  const allFree = new Set<string>();
  for (const d of ordered) {
    const node = d.kind === 'class' ? classNodeOf(d) : declNodeOf(d);
    if (node) for (const name of freeNames(node, [d.name])) allFree.add(name);
  }
  for (const name of allFree) if (!declaredHere.has(name) && resolveName(name, ctx).kind === 'three') threeUsed.add(name);

  const shaders = shader ? [shader] : shadersOfOwner(bundle, owner).map((s) => s.file);
  const updateMethod = members.methods.get('update');
  const updateParams = updateMethod?.params?.length ?? 0;
  const hasInit = members.methods.has('init');
  const ctorParams = members.constructor?.params?.length ?? 0;

  const body: string[] = [];
  body.push(`// The hero pass translated from the site's own decoded code, rebuilt as a three.js module.`);
  body.push(`// Net: ${owner}, pass ${pass} of the recorded graph, program ${program}${shader ? `, shader ${shader}` : ''}.`);
  body.push(
    tag(
      `choice: one module per pass owner, in rebuild/hero/ (Phase C of the v5 handover says to check the repo for a better home; extract/codegen is that home)`,
    ),
  );
  body.push(tag(`decoded: ${decl.file} class ${owner} [${decl.start}-${decl.end}] of the bundle (re-printed from the decoded AST, not re-written)`));
  for (const d of ordered) if (d.name !== owner) body.push(tag(`decoded: ${d.file} ${d.kind} ${d.name} [${d.start}-${d.end}]`));
  for (const a of adapters) body.push(tag(`glue: ${a.name} ← ${a.from}`));
  for (const [name, from] of exampleUsed) body.push(tag(`glue: ${name} ← ${from} (three.js's own example module)`));
  for (const [name, evidence] of probes)
    body.push(
      tag(`glue: ${name} ← undefined — the site’s own code tests for it first (\`${evidence}\`), and a name the browser does not have is \`undefined\``),
    );
  if (used.length) body.push(tag(`glue: ${used.join(', ')} ← the app's own singleton layer (rebuild/hero/singletons.js), one instance for the kit`));
  body.push(tag('glue: the module is created and updated by rebuild/rebuild.js; a throw leaves the pass on the recorded tape'));
  body.push(`import * as THREE from 'three';`);
  for (const [name, from] of exampleUsed)
    body.push(
      `import { ${name} } from '${from}'; ${tag(`glue: ${name} ← three.js's own example module, at the kit's revision (the bundle left the name behind)`)}`,
    );
  if (used.length) body.push(`import { ${used.join(', ')} } from './singletons.js';`);
  body.push('');
  body.push('export const meta = {');
  body.push(`  owner: ${JSON.stringify(owner)},`);
  body.push(`  pass: ${pass},`);
  body.push(`  program: ${JSON.stringify(program)},`);
  body.push(`  shader: ${JSON.stringify(shader ?? null)},`);
  body.push(`  shaders: ${JSON.stringify(shaders)},`);
  body.push(`  source: ${JSON.stringify(decl.file)},`);
  body.push(`  bytes: [${decl.start}, ${decl.end}],`);
  body.push(`  decoded: ${JSON.stringify([decl.name, ...ordered.filter((d) => d.name !== decl.name).map((d) => d.name)])},`);
  body.push(`  adapters: ${JSON.stringify(adapters)},`);
  body.push(`  singletons: ${JSON.stringify(used)},`);
  body.push(`  examples: ${JSON.stringify(Object.fromEntries(exampleUsed))},`);
  body.push(`  probes: ${JSON.stringify([...probes].map(([name, evidence]) => ({ name, evidence })))},`);
  body.push('};');
  body.push('');
  body.push('/**');
  body.push(' * Create the pass. `ctx` carries the page singletons the kit keeps live from its input bus (it writes the pointer,');
  body.push(' * the scroll and the viewport into them before every update, so the class reads the same values the site’s own');
  body.push(' * singletons carried). Every other singleton the class reads is the app’s own, imported from the layer.');
  body.push(' */');
  body.push('export function create(ctx = {}) {');
  if (threeUsed.size)
    body.push(`  const { ${[...threeUsed].sort().join(', ')} } = THREE; ${tag('decoded: three.js exports, imported at the kit’s own revision')}`);
  // a bus name the layer also carries is the layer's own instance (the host puts the measured fields on it): one binding, not two
  for (const name of Object.keys(BUS_ADAPTERS))
    if (reads.size && [...reads].some((r) => r.startsWith(`${name}.`)) && !used.includes(name)) body.push(`  const ${name} = ctx.${name};`);
  for (const d of ordered) {
    body.push('');
    body.push(ind(decodedCodeWithTags(d)));
  }
  body.push('');
  if (probes.size) {
    body.push('  // @evidence glue: the names the site’s own code tests for before using them — absent from the bundle and the browser');
    for (const [name, evidence] of probes) body.push(`  const ${name} = undefined; // ${evidence}`);
    body.push('');
  }
  if (ctorParams > 0) {
    // the class's constructor takes arguments the kit has no evidence for: refuse rather than call it with invented ones
    return {
      ok: false,
      needs: [...needs],
      gap: {
        pass,
        program,
        owner,
        unresolved: [],
        reason: `${owner}: its constructor takes ${ctorParams} argument(s) the evidence does not supply`,
        from: decl.file,
      },
    };
  }
  body.push(`  const instance = new ${owner}();`);
  if (hasInit) body.push(`  const init = () => instance.init();`);
  body.push('  return {');
  body.push('    meta,');
  body.push('    instance,');
  if (hasInit) body.push('    init,');
  body.push(
    `    update(frame) { ${tag(`glue: ${owner}.update(${updateParams ? (updateParams > 1 ? 'dt, time' : 'dt') : '—'}) — the frame's own numbers, from the bus`)}`,
  );
  body.push(`      instance.update(${[...Array(Math.max(updateParams, 0))].map((_, i) => (i === 0 ? 'frame.dt' : 'frame.time')).join(', ')});`);
  body.push('    },');
  body.push('  };');
  body.push('}');
  body.push('');

  const code = body.join('\n');
  const lines = code.split('\n').length;
  if (lines > maxLines) {
    return {
      ok: false,
      needs: [...needs],
      gap: {
        pass,
        program,
        owner,
        unresolved: [],
        reason: `${owner}: the translated module is ${lines} lines, past the ${maxLines}-line limit`,
        from: decl.file,
      },
    };
  }
  return {
    ok: true,
    needs: [...needs],
    module: {
      pass,
      program,
      owner,
      file: `public/rebuild/hero/${owner}.js`,
      code,
      decoded: [decl.name, ...ordered.filter((d) => d.name !== decl.name).map((d) => d.name)],
      adapters,
      singletons: used,
      probes: [...probes].map(([name, evidence]) => ({ name, evidence })),
      lines,
      shaders,
    },
  };
}
