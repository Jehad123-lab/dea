// Phase D (Round 90): the app's singleton layer — the instances the site's own bundle creates once, at module scope.
//
// A decoded class like `ScreenPaint` does not read only the pointer, the scroll and the viewport. It reads the app's own
// singletons: `fboHelper.createRenderTarget`, `blur.blur`, `math.fit`, `browser$1.isMobile`. Phase C refused every class that
// did, and its PR named the cost: `ScreenPaint`'s closure was 151 decoded declarations and 246,459 lines, the tunnel classes
// reached past 400 — because every singleton read pulled the singleton's whole class, and that class's whole world, into the
// one module.
//
// This is the layer Phase C said comes first. A singleton here is exactly what the bundle says it is: one top-level
// `const name = new Class(...)` whose class is an *app* class of the teardown (its own class inventory says `library: false`).
// The layer is built from those declarations and their classes only — `discoverSingletons` never invents an instance and
// `buildSingletonLayer` never widens one:
//
//   * a singleton is carried only when a hero module needs it (or another carried singleton does), dependencies first;
//   * its own class closure must resolve by the same rules a hero module's does (three, a global, the bus, another singleton,
//     a decoded declaration) — one unresolved name refuses that singleton *by name*, and the module that needed it says so;
//   * its own size is bounded, so a singleton that would drag the app in is refused with its measured size, not truncated.
//
// What the layer also carries is the site's own init sequence: the statements of the app's init function that touch a carried
// singleton (`fboHelper.init(properties.renderer, …)`, `textureHelper.init()`, `screenPaint.init()`), in the bundle's own
// order, each tagged with the byte it was read from. The kit's renderer is glued into `properties.renderer` where the bundle
// would have built a second one — one page has one renderer — and that substitution is stated, not hidden.

import { generate } from '@babel/generator';
import { parse } from '@babel/parser';
import { classMembers, declaredNames, freeNames } from './scope.ts';
import { BUS_ADAPTERS, type BundleIndex, classNodeOf, type DecodedBundle, declCodeOf, declNodeOf, probeEvidence, resolveName } from './symbols.ts';
import type { DecodedDecl } from './types.ts';

/** One instance the bundle builds at module scope: `const fboHelper = new FboHelper`. */
export interface SingletonDecl {
  /** the name the bundle binds (`fboHelper`, `browser$1`, `math`) */
  name: string;
  /** the class it is constructed from (`FboHelper`) */
  className: string;
  /** the `const …` declarator's own source, exactly as the bundle carries it */
  text: string;
  /** the constructor arguments' own source (`''` when the bundle passes none) */
  args: string;
  /** the decoded declaration the name binds, for its file and byte range */
  decl: DecodedDecl;
  /** where the declarator sits in the bundle */
  start: number;
  end: number;
}

/** A singleton the layer carries: its own declaration, the decoded declarations its closure carries, and its size. */
export interface SingletonEntry {
  singleton: SingletonDecl;
  /** the decoded declaration of the class the instance is built from */
  classDecl: DecodedDecl;
  /** its decoded dependencies, in dependency order (the class itself is emitted just above its `const`) */
  decls: DecodedDecl[];
  /** the names its code tests for and the bundle never declares (a browser API, a jQuery the site may have) */
  probes: Probe[];
  /** three.js example modules its code reads, by export name and the subpath each comes from */
  examples: Map<string, string>;
  /** the line count of what the layer writes for it */
  lines: number;
}

/** A name the site's own code tests for before using it (`typeof setImmediate`), bound to `undefined` with that test as its evidence. */
export interface Probe {
  name: string;
  /** the site's own presence test, quoted */
  evidence: string;
  /** the singleton whose code asked */
  from: string;
}

/** A singleton the layer could not carry, and the names that stopped it. */
export interface SingletonRefusal {
  singleton: SingletonDecl;
  unresolved: string[];
  reason: string;
}

/** One of the site's own init statements, as the layer runs it. */
export interface BootStatement {
  /** the statement's own source, exactly as the bundle carries it */
  code: string;
  /** its byte offset in the bundle */
  at: number;
  /** the singleton it initialises */
  target: string;
  from: string;
}

/** An init statement the layer does not run, and the evidence for leaving it out. */
export interface BootSkip {
  code: string;
  at: number;
  reason: string;
}

/** A value the kit supplies, where the bundle's own statement would have built one. */
export interface LayerGlue {
  /** `properties.renderer` */
  member: string;
  /** the bundle's own statement, so the reader can check what was replaced */
  code: string;
  at: number;
  from: string;
}

export interface LayerLimits {
  /** how many decoded declarations one singleton's own closure may carry (default 400) */
  maxDecls?: number;
  /** how many lines one singleton may add to the layer (default 6,000) */
  maxLines?: number;
  /** how many lines the whole layer may carry (default 30,000) */
  maxLayerLines?: number;
  /** how many singletons the layer may carry (default 24) */
  maxSingletons?: number;
}

export interface SingletonLayer {
  /** every instance the bundle declares at module scope, by name */
  candidates: Map<string, SingletonDecl>;
  /** the carried singletons, dependencies first */
  order: string[];
  accepted: Map<string, SingletonEntry>;
  /** the singletons something needed and the layer could not carry */
  refused: Map<string, SingletonRefusal>;
  /** every class name the layer declares (a module must not import these by name) */
  classes: Set<string>;
  /** the site's own init statements the layer runs, in the bundle's order */
  boot: BootStatement[];
  /** the decoded declarations those statements read (a shader string, a path constant), carried with them */
  bootDecls: DecodedDecl[];
  /** the init statements the layer leaves out, with the evidence for it */
  bootSkipped: BootSkip[];
  /** the values the kit glues in, in place of the bundle's own statement */
  glue: LayerGlue[];
  /** the names the site's own code tests for and the bundle never declares, bound to `undefined` with the test as evidence */
  probes: Map<string, string>;
  /** three.js's example modules the layer's own code reads, by export name, and the subpath each is imported from */
  examples: Map<string, string>;
  /** three.js names the layer's own code reads: imported by name, never copied out of the bundled library */
  three: Set<string>;
  /** the bus-supplied page singletons the layer's own code reads (`input`, `scrollManager`): bound by `init()` from the host */
  bus: Set<string>;
  limits: { maxDecls: number; maxLines: number; maxLayerLines: number; maxSingletons: number };
}

const MAX_DECLS = 400;
const MAX_LINES = 6000;
const MAX_LAYER_LINES = 60_000;
/**
 * Round 91: how many singletons one layer may carry. Phase D's 40 refused lusion.co's last link, and the honest count of what its
 * tunnel graph reaches is **79**: `goalTunnels` reads `homePage` for the container it draws into, `homePage` reads its four
 * sections and the router, the router reads every page, and every page reads its own sections — the app's own object graph. That
 * is not the cap being wrong about the site, it is what "one instance of each" costs on a site with one global app object; the cap
 * stays a guard against a runaway closure, set past the largest graph measured, and every refusal still names it.
 */
const MAX_SINGLETONS = 96;

/** the parsed bundle source, kept per bundle object so the 1 MB script is parsed once per run */
const sourceCache = new WeakMap<DecodedBundle, any | null>();

function bundleAst(bundle: DecodedBundle): any | null {
  if (!bundle.source) return null;
  if (sourceCache.has(bundle)) return sourceCache.get(bundle) ?? null;
  let ast: any = null;
  try {
    ast = parse(bundle.source, { sourceType: 'module', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, errorRecovery: true });
  } catch {
    ast = null;
  }
  sourceCache.set(bundle, ast);
  return ast;
}

/**
 * The instances the bundle builds at module scope, by name. The class must be one the teardown's own inventory lists as an app
 * class (`library: false`): that is the evidence that separates `const math = new MathUtils` — the site's own helper, which
 * happens to share its name with a three.js export — from `const _v0 = new Vector2`, which is three.js's class and is already
 * handled as a three.js name. Nothing is inferred from an instance's name or its reference count.
 */
export function discoverSingletons(bundle: DecodedBundle, index: BundleIndex): Map<string, SingletonDecl> {
  const app = new Set(bundle.classes.filter((c) => !c.library).map((c) => c.name));
  const out = new Map<string, SingletonDecl>();

  const take = (stmt: any, at: number, code: string) => {
    if (stmt.type !== 'VariableDeclaration') return;
    for (const d of stmt.declarations ?? []) {
      if (d.id?.type !== 'Identifier' || d.init?.type !== 'NewExpression') continue;
      const callee = d.init.callee;
      if (callee?.type !== 'Identifier' || !app.has(callee.name)) continue;
      const decl = index.decls.get(d.id.name);
      if (!decl) continue;
      const argNodes: any[] = d.init.arguments ?? [];
      // a spread argument is not a construction the layer can read: it is left out rather than assumed
      if (argNodes.some((a) => a.type === 'SpreadElement' || a.type === 'ArgumentPlaceholder')) continue;
      out.set(d.id.name, {
        name: d.id.name,
        className: callee.name,
        text: code.slice(d.start, d.end).replace(/\s+/g, ' ').trim(),
        args: argNodes.length ? code.slice(argNodes[0].start, argNodes[argNodes.length - 1].end) : '',
        decl,
        start: at + (d.start ?? 0),
        end: at + (d.end ?? 0),
      });
    }
  };

  const ast = bundleAst(bundle);
  if (ast) {
    for (const stmt of ast.program.body) take(stmt, 0, bundle.source as string);
  } else {
    // no bundle bytes kept: the module cuts are the evidence, read at their recorded offsets
    for (const m of bundle.modules) {
      let modAst: any = null;
      try {
        modAst = parse(m.code, { sourceType: 'module', allowReturnOutsideFunction: true, errorRecovery: true });
      } catch {
        continue;
      }
      for (const stmt of modAst?.program?.body ?? []) take(stmt, m.start, m.code);
    }
  }
  return out;
}

/** the members a singleton's own class declares: its fields (including `this.x = …` writes) and its methods */
export function singletonMembers(bundle: DecodedBundle, index: BundleIndex, name: string): Set<string> {
  const decl = index.classDecls.get(name);
  if (!decl) return new Set();
  const node = classNodeOf(decl);
  const members = classMembers(node);
  const methods = new Set(members.methods.keys());
  // the teardown's inventory records every method too; the two are the same evidence and either names a real member
  for (const m of bundle.classes.find((c) => c.name === name)?.methods ?? []) methods.add(m.name);
  return new Set([...members.fields, ...methods]);
}

/** the lines a piece of decoded code adds to the layer's file: the same count a reader sees when they open it */
const lineCount = (code: string) => code.split('\n').length;

interface Closure {
  /** the class first, then its decoded dependencies, dependencies first */
  decls: DecodedDecl[];
  /** the other singletons it reads */
  deps: Set<string>;
  /** three.js example modules it reads, by export name and the subpath each is imported from */
  examples: Map<string, string>;
  unresolved: string[];
  probes: Probe[];
  lines: number;
}

/**
 * One singleton's own closure: its class, the decoded declarations that class reads, and the other singletons it reads.
 *
 * This is the same walk `translateOwner` makes for a hero pass, with the one difference that makes the layer possible: a name
 * that is another singleton of the layer is a *reference*, not something to copy — so `ScreenPaint`'s read of `fboHelper`
 * costs one import instead of `FboHelper`'s whole world. Everything else resolves exactly as it does for a hero module, and a
 * name that resolves to nothing is kept, by name.
 */
function closureOf(
  index: BundleIndex,
  singleton: SingletonDecl,
  candidates: Map<string, SingletonDecl>,
  limits: { maxDecls: number; maxLines: number },
): Closure {
  const decl = index.classDecls.get(singleton.className);
  const members = decl ? classMembers(classNodeOf(decl)) : null;
  const unresolved: string[] = [];
  const probes = new Map<string, string>();
  const examples = new Map<string, string>();
  const deps = new Set<string>();
  const decls: DecodedDecl[] = [];
  const seen = new Set<string>([singleton.className, singleton.name]);

  const ctx = {
    index,
    self: { name: singleton.className, fields: new Set(members?.fields ?? []) },
    uniforms: new Set<string>(),
    singletons: candidates,
    memberOf: (owner: string, member: string) => {
      const ownerDecl = index.classDecls.get(candidates.get(owner)?.className ?? '');
      if (!ownerDecl) return false;
      const m = classMembers(classNodeOf(ownerDecl));
      return m.fields.includes(member) || m.methods.has(member);
    },
  };

  const nodes: Array<{ name: string; node: any; seed: string[] }> = [];
  const classNode = decl ? classNodeOf(decl) : null;
  if (!classNode) unresolved.push(singleton.className);
  else nodes.push({ name: singleton.className, node: classNode, seed: [singleton.className, singleton.name] });
  // the constructor arguments are part of the layer's own code: they must resolve too
  if (singleton.args) {
    try {
      const ast = parse(`(${singleton.args})`, { sourceType: 'module', errorRecovery: true });
      const seq = ast.program.body[0];
      if (seq) nodes.push({ name: singleton.name, node: seq, seed: [singleton.name] });
    } catch {
      unresolved.push(`${singleton.name}(…)`);
    }
  }

  const queue = [...nodes];
  while (queue.length) {
    const item = queue.shift() as { name: string; node: any; seed: string[] };
    const free = freeNames(item.node, [...item.seed, ...declaredNames(item.node)]);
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
          examples.set(res.name, res.from);
          break;
        case 'singleton':
          if (res.name !== singleton.name) deps.add(res.name);
          break;
        case 'decoded': {
          seen.add(name);
          decls.push(res.decl);
          if (decls.length > limits.maxDecls) break;
          if (res.decl.kind === 'class') {
            const node = classNodeOf(res.decl);
            const inner = classMembers(node);
            if (node) queue.push({ name: res.decl.name, node, seed: [res.decl.name, ...inner.fields] });
          } else {
            const stmt = declNodeOf(res.decl);
            if (stmt) queue.push({ name: res.decl.name, node: stmt, seed: [res.decl.name, ...declaredNames(stmt)] });
            else unresolved.push(res.decl.name);
          }
          break;
        }
        default:
          // a name nothing declares, which the site's own code tests for first: bound to `undefined` with that test as evidence
          if (!probes.has(name)) {
            const evidence = probeEvidence(item.node, name);
            if (evidence) probes.set(name, evidence);
          }
          if (!probes.has(name) && !unresolved.includes(name)) unresolved.push(name);
      }
    }
  }

  // dependencies before the singleton itself: a class is emitted just above the `const` that constructs it
  const ordered = orderDeps(limits.maxDecls + 1, decls);
  const classLines = lineCount(singleton.text) + (classNode ? lineCount(generate(classNode).code) : 0);
  // the narrowed code is what the layer writes: a declaration's own `code` may be a whole multi-binding statement
  return {
    decls: ordered,
    deps,
    examples,
    unresolved,
    probes: [...probes].map(([name, evidence]) => ({ name, evidence, from: singleton.name })),
    lines: classLines + ordered.reduce((n, d) => n + lineCount(declCodeOf(d)), 0),
  };
}

/**
 * Depth-first, dependencies first, so a declaration is written above the one that reads it. A cycle (two classes that read
 * each other through module scope) is broken at the order it was met — both are still written, and the layer's own `const`
 * statements stay in the order the bundle declared them.
 */
function orderDeps(limit: number, decls: DecodedDecl[]): DecodedDecl[] {
  const byName = new Map(decls.map((d) => [d.name, d]));
  const out: DecodedDecl[] = [];
  const seen = new Set<string>();
  const visit = (d: DecodedDecl, stack: Set<string>) => {
    if (seen.has(d.name) || stack.has(d.name) || out.length > limit) return;
    stack.add(d.name);
    const node = d.kind === 'class' ? classNodeOf(d) : declNodeOf(d);
    if (node) {
      for (const name of freeNames(node, [d.name, ...declaredNames(node)])) {
        const next = byName.get(name);
        if (next && next.name !== d.name) visit(next, stack);
      }
    }
    stack.delete(d.name);
    if (!seen.has(d.name)) {
      seen.add(d.name);
      out.push(d);
    }
  };
  for (const d of decls) visit(d, new Set());
  return out;
}

/**
 * Build the layer around the singletons the hero modules need. Dependencies of a carried singleton join the layer; anything
 * that cannot be carried is refused with the names that stopped it, and its dependents are refused by that name.
 */
export function buildSingletonLayer(input: { bundle: DecodedBundle; index: BundleIndex; need: Iterable<string>; limits?: LayerLimits }): SingletonLayer {
  const limits = {
    maxDecls: input.limits?.maxDecls ?? MAX_DECLS,
    maxLines: input.limits?.maxLines ?? MAX_LINES,
    maxLayerLines: input.limits?.maxLayerLines ?? MAX_LAYER_LINES,
    maxSingletons: input.limits?.maxSingletons ?? MAX_SINGLETONS,
  };
  const candidates = discoverSingletons(input.bundle, input.index);
  const accepted = new Map<string, SingletonEntry>();
  const refused = new Map<string, SingletonRefusal>();
  const queue = [...new Set([...input.need])].filter((n) => candidates.has(n));

  const refuse = (name: string, unresolved: string[], reason: string) => {
    const singleton = candidates.get(name) as SingletonDecl;
    if (refused.has(name)) {
      const was = refused.get(name) as SingletonRefusal;
      if (was.unresolved.length === 0 && unresolved.length) refused.set(name, { singleton, unresolved, reason });
      return;
    }
    refused.set(name, { singleton, unresolved, reason });
  };

  let budget = 0;
  for (let i = 0; i < queue.length; i++) {
    const name = queue[i];
    if (accepted.has(name) || refused.has(name)) continue;
    const singleton = candidates.get(name) as SingletonDecl;
    if (accepted.size >= limits.maxSingletons) {
      refuse(name, [], `the layer already carries ${limits.maxSingletons} singletons, the most one layer may carry`);
      continue;
    }
    const c = closureOf(input.index, singleton, candidates, limits);
    if (c.unresolved.length) {
      refuse(
        name,
        c.unresolved.slice(0, 12),
        `${name}: ${c.unresolved.length} name(s) its own closure reads resolve to nothing the bundle carries (${c.unresolved.slice(0, 6).join(', ')})`,
      );
      continue;
    }
    if (c.decls.length > limits.maxDecls) {
      refuse(name, [], `${name}: its own closure is larger than the ${limits.maxDecls} declarations one singleton may carry (pulled in the whole app)`);
      continue;
    }
    if (c.lines > limits.maxLines) {
      refuse(name, [], `${name}: its own closure is ${c.lines} lines, past the ${limits.maxLines} one singleton may carry`);
      continue;
    }
    if (budget + c.lines > limits.maxLayerLines) {
      refuse(name, [], `${name}: the layer would be ${budget + c.lines} lines, past the ${limits.maxLayerLines} one layer may carry`);
      continue;
    }
    budget += c.lines;
    accepted.set(name, {
      singleton,
      classDecl: input.index.classDecls.get(singleton.className) as DecodedDecl,
      decls: c.decls,
      probes: c.probes,
      examples: c.examples,
      lines: c.lines,
    });
    for (const dep of c.deps) if (!accepted.has(dep) && candidates.has(dep)) queue.push(dep);
  }

  // a carried singleton whose dependency was refused cannot be built: it is refused by that dependency's name
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, entry] of accepted) {
      const c = closureOf(input.index, entry.singleton, candidates, limits);
      const bad = [...c.deps].find((d) => refused.has(d) && !accepted.has(d));
      if (bad) {
        accepted.delete(name);
        budget -= entry.lines;
        refuse(name, [bad], `${name}: it reads ${bad}, which the layer cannot carry (${refused.get(bad)?.reason ?? 'refused'})`);
        changed = true;
      }
    }
  }

  const order = constructionOrder([...accepted.values()], input.index);
  const classes = new Set(order.map((n) => (accepted.get(n) as SingletonEntry).singleton.className));
  for (const entry of accepted.values()) for (const d of entry.decls) if (d.kind === 'class') classes.add(d.name);

  const boot = layerBoot(input.bundle, input.index, accepted, candidates);
  const names = layerNames(input.index, candidates, accepted, order, [...boot.taken, ...boot.glue, ...boot.decls]);
  for (const d of boot.decls) if (d.kind === 'class') classes.add(d.name);
  return {
    candidates,
    order,
    accepted,
    refused,
    classes,
    boot: boot.taken,
    bootDecls: boot.decls,
    bootSkipped: boot.skipped,
    glue: boot.glue,
    probes: layerProbes(accepted, order),
    three: names.three,
    bus: names.bus,
    examples: names.examples,
    limits,
  };
}

/** the presence-tested names of the singletons the layer actually carries, in the layer's own order */
function layerProbes(accepted: Map<string, SingletonEntry>, order: string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const name of order) for (const p of accepted.get(name)?.probes ?? []) if (!out.has(p.name)) out.set(p.name, p.evidence);
  return out;
}

/**
 * The order the layer's `const` statements are written in: a singleton whose own *field initialisers* or constructor read
 * another singleton must be constructed after it (`Settings.USE_AUDIO = browser$1.isSupportOgg`). Only a construction-time
 * read constrains the order; a read inside a method is free to point either way, because the method runs later.
 */
function constructionOrder(entries: SingletonEntry[], index: BundleIndex): string[] {
  const byName = new Map(entries.map((e) => [e.singleton.name, e]));
  const early = new Map<string, Set<string>>();
  for (const e of entries) {
    const decl = index.classDecls.get(e.singleton.className);
    const node = decl ? classNodeOf(decl) : null;
    const reads = new Set<string>();
    for (const member of node?.body?.body ?? []) {
      const isField = member.type === 'ClassProperty' || member.type === 'ClassPrivateProperty';
      const isCtor = member.kind === 'constructor';
      if (!isField && !isCtor) continue;
      const target = isField ? (member.value ?? null) : member.body;
      if (!target) continue;
      for (const name of freeNames(target, [])) if (byName.has(name)) reads.add(name);
    }
    early.set(e.singleton.name, reads);
  }
  const out: string[] = [];
  const seen = new Set<string>();
  const visit = (name: string, stack: Set<string>) => {
    if (seen.has(name) || stack.has(name) || !byName.has(name)) return;
    stack.add(name);
    for (const dep of early.get(name) ?? []) visit(dep, stack);
    stack.delete(name);
    if (!seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  };
  // the bundle's own declaration order breaks ties, so the layer reads the way the bundle does
  const declared = [...entries].sort((a, b) => a.singleton.start - b.singleton.start);
  for (const e of declared) visit(e.singleton.name, new Set());
  return out;
}

/** the member a statement writes or calls on, when that member's root object is a carried singleton */
function targetOf(node: any): { singleton: string; member: string[] } | null {
  const root = (n: any): string | null => {
    let cur = n;
    while (cur?.type === 'MemberExpression' || cur?.type === 'OptionalMemberExpression') cur = cur.object;
    return cur?.type === 'Identifier' ? cur.name : null;
  };
  const path = (n: any): string[] => {
    const out: string[] = [];
    let cur = n;
    while (cur?.type === 'MemberExpression' || cur?.type === 'OptionalMemberExpression') {
      if (cur.property?.type === 'Identifier' && !cur.computed) out.unshift(cur.property.name);
      else if (cur.property?.type === 'StringLiteral') out.unshift(cur.property.value);
      else return out;
      cur = cur.object;
    }
    return out;
  };
  if (node?.type === 'AssignmentExpression') {
    const name = root(node.left);
    return name ? { singleton: name, member: path(node.left) } : null;
  }
  if (node?.type === 'CallExpression') {
    const name = root(node.callee);
    return name ? { singleton: name, member: path(node.callee) } : null;
  }
  return null;
}

/**
 * The site's own init sequence for the layer.
 *
 * The app's init function is found by evidence, not by name: it is the innermost function that calls `init()`/`preInit()` on a
 * singleton the layer carries. Its body is then read statement by statement — a minified bundle writes the whole engine init
 * as one comma chain, so a sequence's elements are statements too — and a statement is taken when every name it reads
 * resolves by the layer's rules and it touches a carried singleton. Statements that touch nothing in the layer are not the
 * layer's business and are left where they are; a statement that reads something the bundle does not carry is named in
 * `bootSkipped`, not guessed at.
 */
function layerBoot(
  bundle: DecodedBundle,
  index: BundleIndex,
  accepted: Map<string, SingletonEntry>,
  candidates: Map<string, SingletonDecl>,
): { taken: BootStatement[]; skipped: BootSkip[]; glue: LayerGlue[]; decls: DecodedDecl[] } {
  const taken: BootStatement[] = [];
  const skipped: BootSkip[] = [];
  const glue: LayerGlue[] = [];
  const decls: DecodedDecl[] = [];
  const ast = bundleAst(bundle);
  if (!ast || !accepted.size) return { taken, skipped, glue, decls };

  // The app's init function, found by evidence, not by name: among the functions that call `init()`/`preInit()` on a carried
  // singleton, the one that initialises the most of them is the engine init (a page section's own `preInit` touches one or two;
  // the app's touches the whole sequence). Ties go to the longer body, then to the shallower function.
  const initialiser = /^(init|preInit)$/;
  interface Found {
    fn: any;
    /** the class the function is a method of, when it is one: a section's `preInit` is a step, not an entry point */
    owner: string;
    targets: Set<string>;
    statements: number;
    depth: number;
  }
  const found: Found[] = [];
  const scanInitialisers = (body: any, targets: Set<string>): number => {
    let statements = 0;
    const scan = (n: any) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) {
        for (const c of n) scan(c);
        return;
      }
      if (
        n.type === 'CallExpression' &&
        n.callee?.type === 'MemberExpression' &&
        n.callee.object?.type === 'Identifier' &&
        accepted.has(n.callee.object.name)
      ) {
        const prop = n.callee.property?.name ?? '';
        if (initialiser.test(prop)) targets.add(n.callee.object.name);
      }
      if (n.type === 'ExpressionStatement') statements++;
      for (const k of Object.keys(n)) {
        if (['type', 'start', 'end', 'loc', 'range', 'leadingComments', 'trailingComments', 'innerComments', 'extra'].includes(k)) continue;
        scan(n[k]);
      }
    };
    scan(body);
    return statements;
  };
  const find = (n: any, depth: number, owner: string) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) {
      for (const c of n) find(c, depth, owner);
      return;
    }
    if (typeof n.type !== 'string') return;
    // the class a method belongs to, so the choice below can tell an entry function from a step in the chain
    if ((n.type === 'ClassDeclaration' || n.type === 'ClassExpression') && n.id?.name) owner = n.id.name;
    const isFn = n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression' || n.type === 'ClassMethod';
    if (isFn && n.body) {
      const targets = new Set<string>();
      const statements = scanInitialisers(n.body, targets);
      if (targets.size) found.push({ fn: n, owner: n.type === 'ClassMethod' ? owner : '', targets, statements, depth });
    }
    for (const k of Object.keys(n)) {
      if (['type', 'start', 'end', 'loc', 'range', 'leadingComments', 'trailingComments', 'innerComments', 'extra'].includes(k)) continue;
      find(n[k], depth + (isFn ? 1 : 0), owner);
    }
  };
  find(ast.program, 0, '');
  // Round 91: which of those functions is the app's init. Counting only the singletons a function initialises *itself* picked a
  // page section's `preInit` on lusion.co — one body naming fourteen of the app's own objects — over the app's own `App.initEngine`,
  // which names six and reaches the rest through the pages' `preInit`. The sequence is a call chain, so a candidate is also scored
  // by what it reaches transitively: every `singleton.init()`/`preInit()` its body calls, plus everything the same method on that
  // singleton calls, read from the classes the layer carries.
  const initialisedBy = new Map<string, any>();
  for (const [name, entry] of accepted) {
    const cls = index.classDecls.get(entry.singleton.className);
    const node = cls ? classNodeOf(cls) : null;
    for (const m of node?.body?.body ?? []) {
      if (m.type === 'ClassMethod' && m.key?.name && initialiser.test(m.key.name)) initialisedBy.set(`${name}.${m.key.name}`, m.body);
    }
  }
  const reachOf = (body: any): Set<string> => {
    const out = new Set<string>();
    const queue: any[] = [body];
    while (queue.length) {
      const node = queue.shift();
      const visit = (n: any) => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) {
          for (const c of n) visit(c);
          return;
        }
        if (
          n.type === 'CallExpression' &&
          n.callee?.type === 'MemberExpression' &&
          n.callee.object?.type === 'Identifier' &&
          n.callee.property?.type === 'Identifier'
        ) {
          const key = `${n.callee.object.name}.${n.callee.property.name}`;
          const method = initialisedBy.get(key);
          if (method && !out.has(n.callee.object.name)) {
            out.add(n.callee.object.name);
            queue.push(method);
          }
        }
        for (const k of Object.keys(n)) {
          if (['type', 'start', 'end', 'loc', 'range', 'leadingComments', 'trailingComments', 'innerComments', 'extra'].includes(k)) continue;
          visit(n[k]);
        }
      };
      visit(node);
    }
    return out;
  };
  // A method of one of the layer's own instances is a *step* in the site's chain: the site's own code calls it when its owner is
  // initialised (`homePage.preInit()` reaches `homeGoalSection.preInit()` reaches `goalTunnels.preInit()`). The layer must not
  // start in the middle of that chain — a section's `preInit` initialises its own children and nothing above it, and once the layer
  // carried the whole app it was `AboutHero.preInit` that named the most instances. So the entry point is a function that is *not*
  // a method of a carried instance (lusion.co's is `App.initEngine`, the engine init the app's own bootstrap calls first), and a
  // section's method is only the fallback for a bundle that has no such function at all. Within that pool the ranking is the
  // Round 90 one — the instances the function initialises — with the reach of its call chain breaking a tie.
  const sectionMethod = (f: { owner: string }) => Boolean(f.owner) && [...accepted.values()].some((e) => e.singleton.className === f.owner);
  const pool = found.filter((f) => !sectionMethod(f));
  const candidatesForBoot = pool.length ? pool : found;
  const scored = candidatesForBoot.map((f) => ({ ...f, reach: reachOf(f.fn.body) }));
  scored.sort((a, b) => b.targets.size - a.targets.size || b.reach.size - a.reach.size || b.statements - a.statements || a.depth - b.depth);
  const fn = scored[0]?.fn ?? null;
  if (!fn) return { taken, skipped, glue, decls };

  const statements: any[] = [];
  // a minified bundle nests the whole engine init in blocks and comma chains: the statements are the leaves of that tree
  const flatten = (n: any) => {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'BlockStatement') {
      for (const s of n.body ?? []) flatten(s);
      return;
    }
    if (n.type === 'IfStatement') {
      flatten(n.consequent);
      flatten(n.alternate);
      return;
    }
    if (n.type === 'ExpressionStatement' && n.expression?.type === 'SequenceExpression') {
      for (const e of n.expression.expressions) statements.push(e);
      return;
    }
    statements.push(n);
  };
  flatten(fn.body);

  /** the values the kit supplies: the bundle's own statement that would build them is replaced, and the substitution is named */
  const glued: Record<string, string> = {
    'properties.renderer': 'the kit’s own WebGLRenderer — one page has one renderer, and the recorded graph draws with that one',
    'properties.canvas': 'the kit’s own canvas — the page’s one drawing surface',
    'properties.gl': 'the kit’s own WebGL context, taken from that renderer',
  };

  const ctx = {
    index,
    self: { name: '', fields: new Set<string>() },
    uniforms: new Set<string>(),
    singletons: candidates,
  };

  for (const s of statements) {
    const target = targetOf(s);
    if (!target) continue;
    const carried = accepted.has(target.singleton);
    const onBus = Object.hasOwn(BUS_ADAPTERS, target.singleton);
    const code = generate(s).code.replace(/\n/g, ' ');
    const key = `${target.singleton}.${target.member[0] ?? ''}`;
    // a value the kit supplies is glued even onto a measured singleton the layer does not carry: the site's own code reads
    // `properties.renderer` and the kit's renderer is what the recorded graph draws with, whichever `properties` it is read on
    if (s.type === 'AssignmentExpression' && glued[key] && (carried || onBus)) {
      glue.push({ member: key, code, at: bundleOffset(bundle, s), from: glued[key] });
      continue;
    }
    if (!carried) continue;
    const free = freeNames(s, []);
    const bad: string[] = [];
    for (const name of free) {
      if (accepted.has(name) || candidates.has(name)) continue;
      const res = resolveName(name, ctx);
      if (res.kind === 'unresolved') bad.push(name);
    }
    if (usesThis(s)) {
      // `this` means the app's own object inside its own method; in the layer module it would be undefined
      skipped.push({ code, at: bundleOffset(bundle, s), reason: 'it reads `this`, which is the app’s own object inside its own method' });
      continue;
    }
    if (bad.length) {
      skipped.push({ code, at: bundleOffset(bundle, s), reason: `reads ${bad.slice(0, 6).join(', ')}, which the bundle does not carry` });
      continue;
    }
    taken.push({ code, at: bundleOffset(bundle, s), target: target.singleton, from: target.singleton });
    // what the statement reads of the bundle travels with it: a shader string or a path constant is part of the site's own code
    for (const d of declarationsReadBy(s, ctx, new Set([...accepted.keys(), ...candidates.keys()]), MAX_DECLS)) {
      if (!decls.some((x) => x.name === d.name) && ![...accepted.values()].some((e) => e.decls.some((x) => x.name === d.name))) decls.push(d);
    }
  }
  return { taken, skipped, glue, decls };
}

/** the declarations one statement reads, with their own closure, in dependency order */
function declarationsReadBy(
  node: any,
  ctx: { index: BundleIndex; self: { name: string; fields: Set<string> }; uniforms: Set<string>; singletons: Map<string, SingletonDecl> },
  skip: Set<string>,
  maxDecls: number,
): DecodedDecl[] {
  const out: DecodedDecl[] = [];
  const seen = new Set<string>(skip);
  const queue: any[] = [node];
  while (queue.length && out.length <= maxDecls) {
    const item = queue.shift();
    for (const name of freeNames(item, [])) {
      if (seen.has(name)) continue;
      const res = resolveName(name, ctx);
      if (res.kind !== 'decoded') continue;
      seen.add(name);
      out.push(res.decl);
      const next = res.decl.kind === 'class' ? classNodeOf(res.decl) : declNodeOf(res.decl);
      if (next) queue.push(next);
    }
  }
  return orderDeps(maxDecls + 1, out);
}

/** whether a statement reads `this` — a name that only means something inside the app's own method */
function usesThis(node: any): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(usesThis);
  if (node.type === 'ThisExpression') return true;
  for (const k of Object.keys(node)) {
    if (['type', 'start', 'end', 'loc', 'range', 'leadingComments', 'trailingComments', 'innerComments', 'extra'].includes(k)) continue;
    if (usesThis(node[k])) return true;
  }
  return false;
}

/** where a node sits in the bundle (the byte a tag names) — the parser's own offsets, kept as they are */
const bundleOffset = (_bundle: DecodedBundle, node: any): number => node?.start ?? 0;

/**
 * The three.js names the layer's own code reads — the ones the module imports by name. A name the layer declares itself (its
 * own classes and decoded declarations) is never in this set, so the import line can never shadow a layer declaration.
 */
function layerNames(
  index: BundleIndex,
  candidates: Map<string, SingletonDecl>,
  accepted: Map<string, SingletonEntry>,
  order: string[],
  boot: Array<{ code: string }>,
): { three: Set<string>; bus: Set<string>; examples: Map<string, string> } {
  const out = new Set<string>();
  const bus = new Set<string>();
  const examples = new Map<string, string>();
  const local = new Set<string>([...accepted.values()].map((e) => e.singleton.name));
  for (const e of accepted.values()) {
    local.add(e.singleton.className);
    for (const d of e.decls) local.add(d.name);
  }
  const ctx = { index, self: { name: '', fields: new Set<string>() }, uniforms: new Set<string>(), singletons: candidates };
  const scan = (node: any, seed: string[]) => {
    for (const name of freeNames(node, seed)) {
      if (local.has(name)) continue;
      const res = resolveName(name, ctx);
      if (res.kind === 'three') out.add(name);
      if (res.kind === 'three-example') examples.set(res.name, res.from);
      // the measured page singletons: the layer's own code reads them by the site's name, so `init()` binds them from the host
      if (res.kind === 'adapter') bus.add(name);
    }
  };
  for (const name of order) {
    const e = accepted.get(name);
    if (!e) continue;
    const cls = index.classDecls.get(e.singleton.className);
    const clsNode = cls ? classNodeOf(cls) : null;
    if (clsNode) scan(clsNode, [e.singleton.className]);
    for (const d of e.decls) {
      const dn = d.kind === 'class' ? classNodeOf(d) : declNodeOf(d);
      if (dn) scan(dn, [d.name]);
    }
  }
  for (const b of boot) {
    try {
      const ast = parse(`(${b.code});`, { sourceType: 'module', errorRecovery: true });
      const stmt = ast.program.body[0];
      if (stmt) scan(stmt, []);
    } catch {
      /* a statement the parser cannot re-read contributes no import: it is emitted as it was recorded */
    }
  }
  return { three: out, bus, examples };
}

/** one line for the report and the console: what the layer carries, and what it refused */
export function layerLine(layer: SingletonLayer, lines?: number): string {
  const carried = layer.order.length;
  const refused = layer.refused.size;
  const parts = [`${carried} singleton${carried === 1 ? '' : 's'} in the layer${carried ? ` (${layer.order.join(', ')})` : ''}`];
  if (layer.boot.length) parts.push(`${layer.boot.length} of the site’s own init statements run`);
  if (layer.glue.length) parts.push(`${layer.glue.length} value${layer.glue.length === 1 ? '' : 's'} glued from the kit`);
  if (refused) parts.push(`${refused} refused (${[...layer.refused.keys()].slice(0, 6).join(', ')}${refused > 6 ? ', …' : ''})`);
  const size = lines ?? [...layer.accepted.values()].reduce((n, e) => n + e.lines, 0);
  parts.push(`${size} line${size === 1 ? '' : 's'}`);
  return `singleton layer: ${parts.join('; ')}`;
}
