// Phase C: one decoded class → one three.js module.
//
// The translator never writes a line of behaviour. It takes the class the pass map names as the pass's owner, keeps the
// class's own fields and methods exactly as the bundle carries them (re-printed from the decoded AST, so the module is
// readable, with a comment above every member naming where that member came from), and gives the class a home inside the
// kit: its own module-scope dependencies from the bundle, three.js by name, and the three page singletons the kit's input bus
// can honestly supply. A name that does not resolve to one of those is a refusal — the pass stays on the recorded tape and
// the report names what was missing.

import { generate } from '@babel/generator';
import { parse } from '@babel/parser';
import { classMembers, declaredNames, freeNames } from './scope.ts';
import { BUS_ADAPTERS, type BundleIndex, classNodeOf, type DecodedBundle, resolveName, shadersOfOwner } from './symbols.ts';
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
}

export type TranslateResult = { ok: true; module: HeroModule } | { ok: false; gap: HeroGap };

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

/** a class's members, re-printed from its decoded AST with a comment above every one of them */
function classCodeWithTags(decl: DecodedDecl): string {
  const ast = parse(decl.code, { sourceType: 'module', allowReturnOutsideFunction: true, errorRecovery: true });
  const cls = ast.program.body.find((s: any) => s.type === 'ClassDeclaration' && s.id?.name === decl.name) as any;
  if (!cls) return `${tag(`decoded: ${decl.file} class ${decl.name} [${decl.start}-${decl.end}]`)}\n${decl.code}`;
  const lines: string[] = [tag(`decoded: ${decl.file} class ${decl.name} [${decl.start}-${decl.end}] of the bundle`)];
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

/**
 * Translate one pass owner. Everything the emitted module runs is the site's own bytes or the kit's own bus; a single
 * unresolved name refuses the whole module rather than writing a line with no evidence behind it.
 */
export function translateOwner(input: TranslateInput): TranslateResult {
  const { bundle, index, owner, pass, program, shader } = input;
  const maxDecls = input.limits?.maxDecls ?? MAX_DECLS;
  const maxLines = input.limits?.maxLines ?? MAX_LINES;
  const decl = index.classDecls.get(owner);
  if (!decl) {
    return {
      ok: false,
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
    return { ok: false, gap: { pass, program, owner, unresolved: [owner], reason: `${owner}: the decoded class could not be parsed`, from: decl.file } };
  }
  const members = classMembers(classNode);
  const self = { name: owner, fields: new Set(members.fields) };
  const uniforms = uniformNames(decl.code);
  const ctx = { index, self, uniforms };

  // adapter reads the bus can supply, and the ones it cannot
  const adapterNames = new Set(Object.keys(BUS_ADAPTERS));
  const reads = adapterReads(classNode, adapterNames);
  const unsupported: string[] = [];
  for (const read of reads) {
    const [obj, field] = read.split('.');
    if (!BUS_ADAPTERS[obj]?.fields.includes(field)) unsupported.push(`${obj}.${field}`);
  }

  // the class's free names, then the free names of every decoded declaration the module carries, depth-limited
  const unresolved: string[] = [];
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
        case 'decoded': {
          seen.add(name);
          carried.push(res.decl);
          if (carried.length > maxDecls) break;
          if (res.decl.kind === 'class') {
            const node = classNodeOf(res.decl);
            if (node) queue.push({ name: res.decl.name, node, decl: res.decl });
          } else {
            const ast = parse(res.decl.code, { sourceType: 'module', allowReturnOutsideFunction: true, errorRecovery: true });
            const stmt = ast.program.body[0];
            if (stmt) queue.push({ name: res.decl.name, node: stmt, decl: res.decl });
          }
          break;
        }
        default:
          if (!unsupported.includes(name)) unresolved.push(name);
      }
    }
    if (carried.length > maxDecls) break;
  }

  if (carried.length > maxDecls) {
    return {
      ok: false,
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

  // what the class reads on the page singletons, so the module says which bus field each one comes from
  const adapters = [...reads].sort().map((read) => {
    const [obj, field] = read.split('.');
    return { name: `${obj}.${field}`, from: `${BUS_ADAPTERS[obj].from} (${field})` };
  });

  // the decoded declarations, dependencies first (a declaration's own decoded dependencies are emitted before it)
  const ordered: DecodedDecl[] = [];
  const emit = (d: DecodedDecl, stack: Set<string>) => {
    if (ordered.some((x) => x.name === d.name) || stack.has(d.name)) return;
    stack.add(d.name);
    const node = classNodeOf(d);
    const free = node ? freeNames(node, [d.name]) : freeNames(parse(d.code, { sourceType: 'module', errorRecovery: true }).program.body[0], [d.name]);
    for (const name of free) {
      const res = resolveName(name, ctx);
      if (res.kind === 'decoded' && res.decl.name !== d.name) emit(res.decl, stack);
    }
    ordered.push(d);
  };
  for (const d of carried) emit(d, new Set());
  // the class itself last: every declaration it reads sits above it
  ordered.push(decl);

  // three.js names in the closure become imports, never copies of the bundled library
  const threeUsed = new Set<string>();
  const allFree = new Set<string>();
  for (const d of ordered) {
    const node = classNodeOf(d);
    const ast = node ? null : parse(d.code, { sourceType: 'module', allowReturnOutsideFunction: true, errorRecovery: true });
    const free = node ? freeNames(node, [d.name]) : freeNames(ast?.program.body[0], [d.name]);
    for (const name of free) allFree.add(name);
  }
  for (const name of allFree) if (resolveName(name, ctx).kind === 'three') threeUsed.add(name);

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
  for (const a of adapters) body.push(tag(`glue: ${a.name} ← ${a.from} (the kit's input bus, runtime/bus.ts)`));
  body.push(tag('glue: the module is created and updated by rebuild/rebuild.js; a throw leaves the pass on the recorded tape'));
  body.push(`import * as THREE from 'three';`);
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
  body.push('};');
  body.push('');
  body.push('/**');
  body.push(' * Create the pass. `ctx` carries the three page singletons the class reads — kept live by the kit: it writes the');
  body.push(' * pointer, the scroll and the viewport into them from the input bus before every update, so the class reads the');
  body.push(" * same values the site's own singletons carried.");
  body.push(' */');
  body.push('export function create(ctx = {}) {');
  if (threeUsed.size)
    body.push(`  const { ${[...threeUsed].sort().join(', ')} } = THREE; ${tag('decoded: three.js exports, imported at the kit’s own revision')}`);
  for (const name of Object.keys(BUS_ADAPTERS)) if (reads.size && [...reads].some((r) => r.startsWith(`${name}.`))) body.push(`  const ${name} = ctx.${name};`);
  for (const d of ordered) {
    body.push('');
    body.push(ind(d.kind === 'class' ? classCodeWithTags(d) : `${tag(`decoded: ${d.file} ${d.kind} ${d.name} [${d.start}-${d.end}]`)}\n${d.code}`));
  }
  body.push('');
  if (ctorParams > 0) {
    // the class's constructor takes arguments the kit has no evidence for: refuse rather than call it with invented ones
    return {
      ok: false,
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
    module: {
      pass,
      program,
      owner,
      file: `public/rebuild/hero/${owner}.js`,
      code,
      decoded: [decl.name, ...ordered.filter((d) => d.name !== decl.name).map((d) => d.name)],
      adapters,
      lines,
      shaders,
    },
  };
}
