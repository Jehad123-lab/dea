import { describe, expect, it } from 'vitest';
import type { OrderedPass } from '../src/extract/architecture.ts';
import { HERO_RUNTIME, heroFiles, heroManifest, heroPlanMd, singletonLayerModule } from '../src/extract/codegen/emit.ts';
import { buildHeroPlan } from '../src/extract/codegen/hero.ts';
import { freeNames } from '../src/extract/codegen/scope.ts';
import { buildSingletonLayer, discoverSingletons, layerLine, singletonMembers } from '../src/extract/codegen/singletons.ts';
import { type DecodedBundle, indexBundle, resolveName } from '../src/extract/codegen/symbols.ts';
import { translateOwner } from '../src/extract/codegen/translate.ts';

// Round 90 (Phase D of the v5 handover): the app's own singleton layer.
//
// Phase C could not translate the classes that read the app's singletons (`fboHelper`, `settings`, `math`, `screenPaint`):
// every read pulled the singleton's whole class, and that class's whole world, into the one module. This round makes the
// singletons a thing the kit carries — one module, the site's own instances, the site's own init sequence — and these tests
// pin the rules it follows:
//   1. what counts as a singleton: a top-level `const name = new Class` whose class the teardown lists as an app class;
//   2. a singleton's own closure, dependencies first, and its refusal by name when one name resolves to nothing;
//   3. the init sequence: the app's own function, found by evidence, with the kit's renderer glued in and `this` left out;
//   4. translation against the layer: imports instead of copies, the app's own instance for a class that is a singleton, and
//      a refusal that names the link that is missing;
//   5. the files and the report: singletons.js, the manifest and the layer's section in report/hero.md.

const SRC = `const scratch=new Vector2();
const browser$1=new Browser();
class Browser{isMobile=!0;dpr=1.25}
const settings=new Settings();
class Settings{DPR=Math.min(1.5,browser$1.dpr)||1;PREFIX="/assets/"}
const helper=new Helper();
class Helper{renderer=null;init(e){this.renderer=e}make(e){return new Target(e)}}
class Target{w=0;constructor(e){this.w=e}}
const math=new MathUtils();
class MathUtils{fit(e,t,r,n,a){return n+(a-n)*(e-t)/(r-t)}}
const properties=new Properties();
class Properties{postprocessing=null;viewportWidth=0}
const paint=new ScreenPaint();
class ScreenPaint{radius=2;sharedUniforms={u_push:{value:0}};update(e){this.sharedUniforms.u_push.value=math.fit(input.mouseXY.x,-1,1,0,2)+helper.make(e).w}}
class Overlay{size=0;update(e){this.size=helper.make(e).w+browser$1.dpr}}
class Hud{amount=0;update(){this.amount=properties.postprocessing.amount}}
class Plain{value=1;update(e){this.value+=e}}
const pixels=new Pixels();
class Pixels{count=1}
class App{initEngine(){browser$1.isMobile&&settings.PREFIX.length,helper.init(properties.renderer),paint.init(),pixels.count}}`;

const CLASSES = ['Browser', 'Settings', 'Helper', 'Target', 'MathUtils', 'Properties', 'ScreenPaint', 'Overlay', 'Hud', 'Plain', 'Pixels', 'App'];

const bundleOf = (source = SRC): DecodedBundle => {
  const classes = CLASSES.map((name) => ({
    name,
    extends: null,
    library: false,
    start: Math.max(0, source.indexOf(`class ${name}`)),
    bytes: 400,
    methods: [] as Array<{ name: string; kind: string }>,
  }));
  // three's own class, declared in the bundle but the inventory says it is the library's
  classes.push({ name: 'Vector2', extends: null, library: true, start: source.indexOf('new Vector2'), bytes: 3000, methods: [] });
  return {
    site: 'https://example.test',
    threeRev: '158',
    source,
    modules: [{ name: '001_bundle.js', start: 0, length: source.length, code: source, kind: 'app' }],
    classes,
    shaders: [],
    libraries: [],
  };
};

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

describe('Round 90: what the bundle says a singleton is', () => {
  it('finds the module-scope instances of app classes, and not three.js’s own class under the same shape', () => {
    const found = discoverSingletons(bundleOf(), indexBundle(bundleOf()));
    expect([...found.keys()].sort()).toEqual(['browser$1', 'helper', 'math', 'paint', 'pixels', 'properties', 'settings']);
    // `const scratch = new Vector2()` is not a singleton: the teardown's inventory says Vector2 is the library's class
    expect(found.has('scratch')).toBe(false);
    // the declarator is kept as the bundle's own bytes, so a reader can check it
    expect(found.get('helper')?.text).toBe('helper=new Helper()');
    expect(found.get('helper')?.className).toBe('Helper');
  });

  it('a singleton’s members are the ones its own class declares — the field behind `properties.postprocessing`', () => {
    const members = singletonMembers(bundleOf(), indexBundle(bundleOf()), 'Properties');
    expect(members.has('postprocessing')).toBe(true);
    expect(members.has('postprocessingAmount')).toBe(false);
  });
});

describe('Round 90: building the layer', () => {
  const layerOf = (need: string[], limits?: { maxDecls?: number; maxLines?: number; maxLayerLines?: number; maxSingletons?: number }) => {
    const bundle = bundleOf();
    return buildSingletonLayer({ bundle, index: indexBundle(bundle), need, limits });
  };

  it('carries what is needed, dependencies first, and one instance for the kit', () => {
    const layer = layerOf(['paint']);
    // ScreenPaint reads `math` and `helper`; Helper's own closure carries the `Target` class, which is not a singleton
    expect(layer.order).toEqual(['helper', 'math', 'paint']);
    expect(layer.accepted.get('helper')?.decls.map((d) => d.name)).toEqual(['Target']);
    expect(layer.order.indexOf('helper')).toBeLessThan(layer.order.indexOf('math'));
    // a class the layer carries by its class name is not also emitted as a loose declaration
    expect(layer.classes.has('ScreenPaint')).toBe(true);
  });

  it('a singleton whose own closure reads a name nothing resolves is refused by that name', () => {
    const src = SRC.replace('class Pixels{count=1}', 'class Pixels{count=unknownThing}');
    const bundle = bundleOf(src);
    const layer = buildSingletonLayer({ bundle, index: indexBundle(bundle), need: ['pixels'] });
    expect(layer.refused.get('pixels')?.unresolved).toEqual(['unknownThing']);
    expect(layer.refused.get('pixels')?.reason).toContain('resolve to nothing');
    expect(layer.accepted.has('pixels')).toBe(false);
  });

  it('a singleton that would drag the app in is refused with its measured size, not truncated', () => {
    const layer = layerOf(['paint'], { maxLines: 1 });
    expect(layer.accepted.has('paint')).toBe(false);
    expect(layer.refused.get('paint')?.reason).toContain('past the 1');
  });

  it('a singleton whose dependency was refused is refused by that dependency’s name', () => {
    const src = SRC.replace('class Helper{renderer=null;', 'class Helper{renderer=null;tag=unknownThing;');
    const bundle = bundleOf(src);
    const layer = buildSingletonLayer({ bundle, index: indexBundle(bundle), need: ['paint'] });
    expect(layer.refused.get('helper')?.unresolved).toEqual(['unknownThing']);
    expect(layer.refused.get('paint')?.reason).toContain('it reads helper');
  });

  it('one line says what the layer carries and what it refused', () => {
    const line = layerLine(layerOf(['paint']));
    expect(line).toContain('singleton layer:');
    expect(line).toContain('paint');
  });
});

describe('Round 90: the site’s own init sequence', () => {
  it('runs the app’s init statements in the bundle’s order', () => {
    const bundle = bundleOf();
    const layer = buildSingletonLayer({ bundle, index: indexBundle(bundle), need: ['paint', 'helper', 'properties'] });
    const codes = layer.boot.map((b) => b.code);
    expect(codes).toContain('helper.init(properties.renderer)');
    expect(codes).toContain('paint.init()');
    expect(layer.boot.findIndex((b) => b.code.startsWith('helper.init'))).toBeLessThan(layer.boot.findIndex((b) => b.code === 'paint.init()'));
    for (const b of layer.boot) expect(b.at).toBeGreaterThan(0);
  });

  it('never runs a statement that reads `this`: it means the app’s own object, not the layer’s', () => {
    const src = SRC.replace('helper.init(properties.renderer)', 'helper.init(this.renderer)');
    const bundle = bundleOf(src);
    const layer = buildSingletonLayer({ bundle, index: indexBundle(bundle), need: ['paint', 'helper'] });
    expect(layer.boot.some((b) => b.code.includes('this.'))).toBe(false);
    expect(layer.bootSkipped.some((b) => b.code.includes('this.renderer') && b.reason.includes('`this`'))).toBe(true);
  });

  it('the layer module binds the measured singletons from the host, before the init sequence runs', () => {
    const bundle = bundleOf();
    const layer = buildSingletonLayer({ bundle, index: indexBundle(bundle), need: ['paint', 'properties'] });
    const code = singletonLayerModule(layer);
    expect(code).toContain("import * as THREE from 'three';");
    expect(code).toContain('export let input;');
    // `properties` is carried as the site's own instance, so it is a `const`, not a bound-in bus object
    expect(code).toContain('export const properties=new Properties()');
    expect(code.indexOf('input = glue.input;')).toBeLessThan(code.indexOf('paint.init()'));
    expect(code).toContain('export const paint=new ScreenPaint()');
    expect(code).toContain('// @evidence decoded: bundle byte ');
    expect(code).toContain('@evidence glue: the measured page singletons');
  });

  it('a statement that touches nothing in the layer is left where it is', () => {
    const bundle = bundleOf();
    const layer = buildSingletonLayer({ bundle, index: indexBundle(bundle), need: ['paint'] });
    // `browser$1.isMobile && settings.PREFIX.length` touches browser$1 and settings, neither of which this layer carries
    expect(layer.boot.some((b) => b.code.includes('PREFIX.length'))).toBe(false);
    expect(layer.bootSkipped.some((b) => b.code.includes('PREFIX.length'))).toBe(false);
  });
});

describe('Round 90: translating a pass against the layer', () => {
  const translate = (owner: string, need: string[], source = SRC) => {
    const bundle = bundleOf(source);
    const index = indexBundle(bundle);
    const layer = buildSingletonLayer({ bundle, index, need });
    return { layer, r: translateOwner({ bundle, index, owner, pass: 1, program: 151, layer, candidates: layer.candidates }) };
  };

  it('a class that reads the app’s singletons imports them instead of copying their classes', () => {
    const { r } = translate('Overlay', ['helper', 'browser$1']);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.module.code).toContain("import { browser$1, helper } from './singletons.js';");
    expect(r.module.code).not.toContain('class Helper');
    expect(r.module.code).not.toContain('class Target');
    expect(r.module.decoded).toEqual(['Overlay']);
    expect(r.needs.sort()).toEqual(['browser$1', 'helper']);
  });

  it('a pass whose class the app builds once reads that instance — the module is the instance and its update', () => {
    const { r } = translate('ScreenPaint', ['paint']);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.module.singletons).toEqual(['paint']);
    expect(r.module.decoded).toEqual([]);
    expect(r.module.code).toContain("import { paint } from './singletons.js';");
    expect(r.module.code).toContain('const instance = paint;');
    expect(r.module.code).toContain('instance.update(frame.dt);');
    // the class's own code is in the layer, once — not copied into the module
    expect(r.module.code).not.toContain('class ScreenPaint {');
    expect(r.module.code).toContain('@evidence decoded');
    expect(r.module.lines).toBeLessThan(60);
  });

  it('a module that reads a singleton the layer refused is refused by that singleton’s name and its reason', () => {
    const src = SRC.replace('class Helper{renderer=null;', 'class Helper{renderer=null;tag=unknownThing;');
    const { r } = translate('Overlay', ['paint'], src);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.gap.unresolved).toContain('helper');
    expect(r.gap.reason).toContain('the layer cannot carry');
    expect(r.gap.reason).toContain('unknownThing');
  });

  it('a read of a field the site’s own singleton declares is the site’s field, not an invented bus value', () => {
    const { r } = translate('Hud', ['properties']);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.module.singletons).toEqual(['properties']);
    expect(r.module.adapters.map((a) => a.name)).toEqual(['properties.postprocessing']);
    expect(r.module.code).toContain("import { properties } from './singletons.js';");
    // one binding for `properties`: the layer's own instance, not a second `const properties = ctx.properties`
    expect(r.module.code).not.toContain('const properties = ctx.properties;');
    expect(r.module.code).toContain('this.amount = properties.postprocessing.amount;');
  });

  it('a name that is nobody’s field still refuses the module', () => {
    const { r } = translate('Hud', ['properties'], SRC.replace('properties.postprocessing.amount', 'properties.notAField.amount'));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.gap.unresolved).toContain('properties.notAField');
    expect(r.gap.reason).toContain('resolve to nothing');
  });
});

describe('Round 90: the plan, its files and its report', () => {
  const planOf = () => buildHeroPlan({ site: 'https://example.test', chain: [pass(1, 'ScreenPaint', 'distortion'), pass(2, 'Overlay')], bundle: bundleOf() });

  it('writes the layer beside the modules and says so in the manifest', () => {
    const plan = planOf();
    const files = heroFiles(plan);
    expect(files['public/rebuild/hero/singletons.js']).toContain('export function init(glue = {})');
    expect(files['public/rebuild/hero/ScreenPaint.js']).toContain("import { paint } from './singletons.js';");
    const manifest = JSON.parse(files['public/rebuild/hero.json']) as ReturnType<typeof heroManifest>;
    expect(manifest.singletons).toBe('hero/singletons.js');
    expect(manifest.modules.find((m) => m.owner === 'ScreenPaint')?.singletons).toEqual(['paint']);
    expect(manifest.layer?.order).toContain('paint');
    // the layer's own init statements are in the module, each with the byte it came from
    expect(files['public/rebuild/hero/singletons.js']).toContain('// @evidence decoded: bundle byte ');
  });

  it('the report has the layer’s section: what it carries, the init statements, and what it refused', () => {
    const md = heroPlanMd(planOf());
    expect(md).toContain('## The app’s singleton layer (Phase D)');
    expect(md).toContain('| singleton | class |');
    expect(md).toContain('`paint`');
    expect(md).toContain('The site’s own init statements the layer runs');
    expect(md).toContain('byte ');
  });

  it('a plan with no singleton read has no layer, no layer file and no manifest entry', () => {
    const plan = buildHeroPlan({ site: 'https://example.test', chain: [pass(1, 'Plain')], bundle: bundleOf() });
    expect(plan.modules.length).toBe(1);
    expect(plan.layer ?? null).toBeNull();
    expect(heroFiles(plan)['public/rebuild/hero/singletons.js']).toBeUndefined();
    expect(heroManifest(plan).singletons).toBeUndefined();
  });

  it('the host runtime uses the layer’s own Properties instance when the layer has one', () => {
    expect(HERO_RUNTIME).toContain('const properties = layer.properties ||');
    expect(HERO_RUNTIME).toContain('export function createHost(THREE, layer = {})');
    // the measured fields are still the bus's: they are written onto whichever object was chosen
    expect(HERO_RUNTIME).toContain('properties.viewportWidth = v.w');
  });

  it('what a name means, with the layer in hand: a singleton is a reference, not a declaration to copy', () => {
    const bundle = bundleOf();
    const index = indexBundle(bundle);
    const found = discoverSingletons(bundle, index);
    const ctx = { index, self: { name: 'ScreenPaint', fields: new Set(['radius']) }, uniforms: new Set<string>(), singletons: found };
    expect(resolveName('paint', ctx).kind).toBe('singleton');
    expect(resolveName('math', ctx).kind).toBe('singleton');
    // the bus stays the bus, even though the bundle also declares `input`
    expect(resolveName('input', ctx).kind).toBe('adapter');
    expect(resolveName('Vector2', ctx).kind).toBe('three');
    expect(resolveName('nope', ctx).kind).toBe('unresolved');
  });

  it('the free names of a block include a binding declared below the closure that reads it', () => {
    // `const g = () => r.x` before `const r = …` is how OrbitControls' constructor is written in a minified bundle
    const ast = require('@babel/parser').parse('function f(){ const g=()=>r.x; const r={x:1}; return g() }', { sourceType: 'module' });
    expect([...freeNames(ast.program.body[0], ['f'])]).toEqual([]);
  });
});
