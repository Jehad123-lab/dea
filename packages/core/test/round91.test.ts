import { describe, expect, it } from 'vitest';
import type { OrderedPass } from '../src/extract/architecture.ts';
import { heroFiles, heroManifest, heroPlanMd, singletonLayerModule } from '../src/extract/codegen/emit.ts';
import { buildHeroPlan } from '../src/extract/codegen/hero.ts';
import { freeNames } from '../src/extract/codegen/scope.ts';
import { buildSingletonLayer } from '../src/extract/codegen/singletons.ts';
import { type DecodedBundle, indexBundle, probeEvidence, resolveName, THREE_EXAMPLES } from '../src/extract/codegen/symbols.ts';
import { translateOwner } from '../src/extract/codegen/translate.ts';

// Round 91: the third-party and singleton names that kept lusion.co's tunnels on the tape.
//
// Phase D left five named links, and each one turned out to be a *reader* defect rather than a missing piece of the site:
//   1. `SplitType` — the library's own declaration is in the bundle, inside the teardown's `splittype` span; a span is evidence
//      of provenance, not a reason to drop the site's copy;
//   2. `arguments` and `var` — the language's scoping rules, which a method-by-method reader was not applying (`_arrayLikeToArray`
//      reads `r` after the `for` head that declares it);
//   3. `typeof jQuery`, `typeof setImmediate`, `"XDomainRequest" in window` — names the site's own code tests for before using;
//   4. `FormData`, `history` — browser globals the list did not have;
//   5. `SVGLoader` — a three.js *example* module the bundle left behind as one static call.
// These tests pin each rule, and pin that none of them loosens the refusal: a name that resolves to nothing the evidence holds
// still refuses the whole module, by name.

const pass = (index: number, owner: string, role = 'scene'): OrderedPass =>
  ({
    index,
    target: 'screen',
    programs: [String(150 + index)],
    programNames: ['ShaderMaterial'],
    draws: 1,
    inputs: [],
    role,
    owner,
    reason: `role ${role}`,
    confidence: 'verified',
  }) as unknown as OrderedPass;

/** a bundle cut from one source string: the classes the inventory lists, and the library spans the test declares */
function bundleOf(source: string, opts: { classes?: string[]; libraries?: Array<[string, string, string]> } = {}): DecodedBundle {
  const names = opts.classes ?? (source.match(/class (\w+)/g) ?? []).map((m) => m.replace('class ', ''));
  return {
    site: 'https://example.test',
    threeRev: '158',
    source,
    modules: [{ name: '001_bundle.js', start: 0, length: source.length, code: source, kind: 'app' }],
    classes: names.map((name) => ({ name, extends: null, library: false, start: Math.max(0, source.indexOf(`class ${name}`)), bytes: 400, methods: [] })),
    shaders: [],
    libraries: (opts.libraries ?? []).map(([, decl, library]) => {
      const start = source.indexOf(decl);
      return { name: library, start, bytes: decl.length };
    }),
  };
}

describe('Round 91: the language’s own scoping, read properly', () => {
  it('binds a `var` written in a for head for the whole function — the shape of every babel helper in the bundle', () => {
    // `_arrayLikeToArray` reads `r` after the loop that declares it with `var`: function-scoped, not block-scoped
    const fn = 'function fill(o){for(var t=0,r=[];t<o;t++)r.push(t);return r.length}';
    const { parse } = require('@babel/parser');
    const node = parse(fn, { sourceType: 'module' }).program.body[0];
    expect([...freeNames(node, [])]).toEqual([]);
  });

  it('binds `arguments` inside a non-arrow function, and lets an arrow inherit it from the function around it', () => {
    const { parse } = require('@babel/parser');
    const method = parse('class A{m(o){return arguments.length}}', { sourceType: 'module' }).program.body[0].body.body[0];
    expect([...freeNames(method, [])]).toEqual([]);
    // an arrow has no `arguments` of its own: inside a method it reads the method's, and at the top level it reads nothing
    const arrowInMethod = parse('class A{m(){const f=()=>arguments;return f}}', { sourceType: 'module' }).program.body[0].body.body[0];
    expect([...freeNames(arrowInMethod, [])]).toEqual([]);
    const arrowAtTop = parse('const f=()=>arguments', { sourceType: 'module' }).program.body[0];
    expect([...freeNames(arrowAtTop, [])]).toContain('arguments');
  });

  it('does not read a name under `typeof`, which JavaScript evaluates without throwing', () => {
    const { parse } = require('@babel/parser');
    const node = parse('const a = typeof SomeLib < "u" ? 1 : 2', { sourceType: 'module' }).program.body[0];
    expect([...freeNames(node, [])]).toEqual([]);
    // but `typeof a.b` does read `a`, and a name used as a value is a real dependency
    const member = parse('const a = typeof SomeLib.go < "u"', { sourceType: 'module' }).program.body[0];
    expect([...freeNames(member, [])]).toEqual(['SomeLib']);
    const value = parse('const a = typeof SomeLib < "u" ? SomeLib : null', { sourceType: 'module' }).program.body[0];
    expect([...freeNames(value, [])]).toEqual(['SomeLib']);
  });
});

describe('Round 91: a library span is provenance, not a refusal', () => {
  const LIB = 'var _defaults=extend(base,{}),LineSplitter=function(e){return e.split(/\\s+/)}';
  const splitType = (source: string): DecodedBundle =>
    bundleOf(source, {
      classes: ['App', 'Paint', 'Helper'],
      libraries: [['splittype', LIB, 'splittype']],
    });

  const SRC = `const paint=new Paint();\nclass Paint{sharedUniforms={u_count:{value:0}};update(){this.sharedUniforms.u_count.value=LineSplitter("a b c").length}}\n${LIB}\nfunction extend(a,b){return Object.assign(a,b)}\nvar base={}\nclass App{initEngine(){paint.init()}}`;

  it('carries the bundle’s own SplitType — the exact bytes the site shipped — instead of refusing the class that reads it', () => {
    const bundle = splitType(SRC);
    const index = indexBundle(bundle);
    // the name is inside the `splittype` span, and it is indexed as a declaration, marked with the span it came from
    expect(index.libraries.get('LineSplitter')).toBe('splittype');
    expect(index.decls.get('LineSplitter')?.library).toBe('splittype');
    expect(resolveName('LineSplitter', { index, self: { name: '', fields: new Set() }, uniforms: new Set() })).toMatchObject({
      kind: 'decoded',
    });
    const r = translateOwner({ bundle, index, owner: 'Paint', pass: 1, program: 151 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // the module carries it, tagged with the span, and there is no CDN, no import map and no stub anywhere in the file
    expect(r.module.code).toContain("inside the teardown’s 'splittype' span");
    expect(r.module.code).toContain('LineSplitter');
    expect(r.module.code).not.toContain('http');
  });

  it('still refuses a name nothing in the bundle declares, even beside a carried library declaration', () => {
    const source = SRC.replace('LineSplitter("a b c")', 'UnknownLibraryCall("a b c")');
    const bundle = splitType(source);
    const r = translateOwner({ bundle, index: indexBundle(bundle), owner: 'Paint', pass: 1, program: 151 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.gap.unresolved).toContain('UnknownLibraryCall');
  });
});

describe('Round 91: the names the site’s own code tests for', () => {
  it('finds the site’s presence test, in each of the three shapes the bundled vimeo player uses', () => {
    const { parse } = require('@babel/parser');
    const at = (code: string, name: string) => probeEvidence(parse(code, { sourceType: 'module' }).program, name);
    expect(at('if (window.jQuery && el instanceof jQuery) {}', 'jQuery')).toBe('window.jQuery');
    expect(at('var f = typeof setImmediate < "u" ? setImmediate : setTimeout', 'setImmediate')).toBe('typeof setImmediate');
    expect(at('var c = "XDomainRequest" in window ? new XDomainRequest : new XMLHttpRequest', 'XDomainRequest')).toBe('"XDomainRequest" in window');
    expect(at('var c = new Thing()', 'Thing')).toBe(null);
  });

  it('binds such a name to `undefined` with the test as evidence, and refuses a name the code never tests for', () => {
    const source = `const paint=new Paint();
class Paint{sharedUniforms={u_n:{value:0}};update(){this.sharedUniforms.u_n.value=(typeof OptionalApi<"u"?OptionalApi:0)+(window.jQuery?1:0)}}
class App{initEngine(){paint.init()}}`;
    const bundle = bundleOf(source, { classes: ['App', 'Paint'] });
    const r = translateOwner({ bundle, index: indexBundle(bundle), owner: 'Paint', pass: 1, program: 151 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.module.probes.map((p) => p.name).sort()).toEqual(['OptionalApi']);
    expect(r.module.code).toContain('const OptionalApi = undefined;');
    expect(r.module.code).toContain('@evidence glue: OptionalApi ← undefined');

    const strict = source.replace('(window.jQuery?1:0)', 'MissingEverywhere');
    const refused = translateOwner({
      bundle: bundleOf(strict, { classes: ['App', 'Paint'] }),
      index: indexBundle(bundleOf(strict, { classes: ['App', 'Paint'] })),
      owner: 'Paint',
      pass: 1,
      program: 151,
    });
    expect(refused.ok).toBe(false);
    if (refused.ok) return;
    expect(refused.gap.unresolved).toContain('MissingEverywhere');
  });

  it('a bundle never answers a name with Object.prototype: `toString` is not a bus field', () => {
    const bundle = bundleOf('class A{m(){return toString(1)}}', { classes: ['A'] });
    const index = indexBundle(bundle);
    const res = resolveName('toString', { index, self: { name: '', fields: new Set() }, uniforms: new Set() });
    expect(res.kind).not.toBe('adapter');
    expect(res.kind).toBe('unresolved');
    // the three names the kit actually measures are still adapters
    for (const name of ['input', 'scrollManager', 'properties']) {
      expect(resolveName(name, { index, self: { name: '', fields: new Set() }, uniforms: new Set() }).kind).toBe('adapter');
    }
  });

  it('resolves the browser globals a DOM half reads, and a three.js example the bundle left behind', () => {
    const bundle = bundleOf('class A{m(f){return new FormData(f).get("EMAIL")+history.length}}', { classes: ['A'] });
    const index = indexBundle(bundle);
    for (const name of ['FormData', 'history'])
      expect(resolveName(name, { index, self: { name: '', fields: new Set() }, uniforms: new Set() }).kind).toBe('global');
    // SVGLoader is three's own example module: the bundle's copy always wins, and when the bundle has none, three's does
    expect(THREE_EXAMPLES.SVGLoader).toBe('three/examples/jsm/loaders/SVGLoader.js');
    expect(resolveName('SVGLoader', { index, self: { name: '', fields: new Set() }, uniforms: new Set() })).toMatchObject({ kind: 'three-example' });
    const withOwn = bundleOf('class SVGLoader{p(){}}class A{m(){return SVGLoader}}', { classes: ['SVGLoader', 'A'] });
    const ownIndex = indexBundle(withOwn);
    expect(resolveName('SVGLoader', { index: ownIndex, self: { name: '', fields: new Set() }, uniforms: new Set() }).kind).toBe('decoded');
  });
});

describe('Round 91: the layer’s entry point is a function, not a step inside the chain', () => {
  const SRC = `const engine=new Engine();
class Engine{renderer=null;init(e){this.renderer=e}}
const core=new Core();
class Core{value=0;init(){this.value=1}}
const section=new Section();
class Section{ready=!1;preInit(){a1.preInit(),a2.preInit(),a3.preInit()}init(){this.ready=!0}}
const a1=new A1();
class A1{preInit(){}}
const a2=new A2();
class A2{preInit(){}}
const a3=new A3();
class A3{preInit(){}}
class App{initEngine(){core.init(),engine.init(properties.renderer)}}`;

  it('prefers the engine init over a page section’s preInit, even when the section names more instances', () => {
    const bundle = bundleOf(SRC, { classes: ['Engine', 'Core', 'Section', 'A1', 'A2', 'A3', 'App'] });
    const index = indexBundle(bundle);
    const layer = buildSingletonLayer({ bundle, index, need: ['core', 'engine', 'section'] });
    expect(layer.boot.map((b) => b.code)).toEqual(['core.init()', 'engine.init(properties.renderer)']);
    // the section is carried, but its `preInit` is a step the site calls itself, so its statements are not the entry point
    expect(layer.accepted.has('section')).toBe(true);
    expect(layer.boot.some((b) => b.code.includes('a1.preInit()'))).toBe(false);
  });

  it('falls back to the best section method when the bundle has no entry function at all', () => {
    const src = `const section=new Section();
class Section{ready=!1;preInit(){a1.preInit(),a2.preInit()}}
const a1=new A1();
class A1{preInit(){}}
const a2=new A2();
class A2{preInit(){}}
class Plain{go(){}}`;
    const bundle = bundleOf(src, { classes: ['Section', 'A1', 'A2', 'Plain'] });
    const layer = buildSingletonLayer({ bundle, index: indexBundle(bundle), need: ['section'] });
    expect(layer.boot.map((b) => b.code)).toEqual(['a1.preInit()', 'a2.preInit()']);
  });
});

describe('Round 91: the layer, the report and the manifest say what was carried', () => {
  const LIB = 'var LineSplitter=function(e){return e.split(/\\s+/)}';
  const SRC = `const paint=new Paint();
class Paint{sharedUniforms={u_count:{value:0}};update(){this.sharedUniforms.u_count.value=LineSplitter("a b").length+(typeof OptionalApi<"u"?OptionalApi(1):0)}}
class App{initEngine(){paint.init()}}
${LIB}`;

  const planOf = () => {
    const bundle = bundleOf(SRC, { classes: ['App', 'Paint'], libraries: [['splittype', LIB, 'splittype']] });
    return buildHeroPlan({ site: 'https://example.test', chain: [pass(1, 'Paint', 'scene')], bundle });
  };

  it('the layer carries the library declaration inline and writes the probe as `undefined`, with the test beside it', () => {
    const plan = planOf();
    expect(plan.modules).toHaveLength(1);
    expect(plan.gaps).toHaveLength(0);
    // the app builds `paint` once, so the module is that instance and its class — with the library declaration and the probe —
    // lives in the layer
    const code = plan.layerModule ?? '';
    expect(code).toContain("inside the teardown’s 'splittype' span");
    expect(code).toContain('const OptionalApi = undefined; // typeof OptionalApi');
    expect(plan.layer?.libraries).toEqual([{ name: 'LineSplitter', library: 'splittype' }]);
    expect(plan.layer?.probes).toEqual([{ name: 'OptionalApi', evidence: 'typeof OptionalApi' }]);
  });

  it('the layer module says which library declarations it carries, in its header and in its own tags', () => {
    const bundle = bundleOf(SRC, { classes: ['App', 'Paint'], libraries: [['splittype', LIB, 'splittype']] });
    const index = indexBundle(bundle);
    const layer = buildSingletonLayer({ bundle, index, need: ['paint'] });
    const code = singletonLayerModule(layer);
    expect(code).toContain('Library declarations carried from the bundle’s own bytes: LineSplitter (splittype)');
    expect(code).toContain("inside the teardown’s 'splittype' span");
  });

  it('report/hero.md names the libraries and the bound names, and hero.json carries them for the kit', () => {
    const plan = planOf();
    const md = heroPlanMd(plan);
    expect(md).toContain('Library declarations the layer carries from the bundle’s own bytes:');
    expect(md).toContain('`LineSplitter` — inside the teardown’s `splittype` span');
    expect(md).toContain('Names the site’s own code tests for before using them');
    expect(md).toContain('`OptionalApi` — the site’s own test: `typeof OptionalApi`');
    const manifest = heroManifest(plan);
    expect(manifest.layer?.refused).toEqual([]);
    expect(heroFiles(plan)['public/rebuild/hero/singletons.js']).toContain('const OptionalApi = undefined;');
  });
});
