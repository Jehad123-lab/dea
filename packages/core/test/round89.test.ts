import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from '@babel/parser';
import { describe, expect, it } from 'vitest';
import type { OrderedPass } from '../src/extract/architecture.ts';
import { heroPasses } from '../src/extract/codegen/hero.ts';
import { heroCodegen, heroFiles, heroLine, heroManifest, heroPlanMd, loadDecodedBundle } from '../src/extract/codegen/index.ts';
import { declaredNames, freeNames } from '../src/extract/codegen/scope.ts';
import { BUS_ADAPTERS, type DecodedBundle, indexBundle, resolveName } from '../src/extract/codegen/symbols.ts';
import { translateOwner } from '../src/extract/codegen/translate.ts';
import { REBUILD_RUNNER } from '../src/replay/runner.ts';

// Round 89 (Phase C of the v5 handover): the hero's passes, and the codegen that turns a pass's decoded class into a real
// three.js module.
//   1. The names a decoded method reads: what is free, what a parameter or a block binds, and what a property key is not.
//   2. The bundle index and what a name means (the class, a uniform, the bus, three.js, the bundle, or nothing).
//   3. The hero's passes out of a pass map: scene, distortion and dom-sync in; the finish (bloom, grade, upscale) out.
//   4. The translator: the class's own statements carried with their evidence tags, wired to the bus, or refused by name.
//   5. The files and the report: rebuild/hero/<Owner>.js, rebuild/hero.json, report/hero.md.

const HERO_SOURCE = `const scale={fit:function(e,t,r){return (e-t)/(r-t)}};
const scratch=new Vector2;
class HeroPaint{range=2;sharedUniforms={u_mouse:{value:new Vector2},u_pushStrength:{value:0}};update(e){const t=input.mouseXY;this.sharedUniforms.u_mouse.value.copy(t),this.sharedUniforms.u_pushStrength.value=this.range*scale.fit(t.x,-1,1)+e}}`;

function bundleOf(source: string, extra: Partial<DecodedBundle> = {}): DecodedBundle {
  return {
    site: 'https://example.test',
    threeRev: '158',
    source,
    modules: [{ name: '001_HeroPaint.js', start: 0, length: source.length, code: source, kind: 'app' }],
    classes: [
      { name: 'HeroPaint', extends: null, library: false, start: source.indexOf('class HeroPaint'), bytes: 300, methods: [{ name: 'update', kind: 'method' }] },
    ],
    shaders: [{ name: 'frag$n', file: 'frag$n.frag.glsl', owner: 'HeroPaint', kind: 'frag', uniforms: ['u_mouse', 'u_pushStrength'], usedBy: ['HeroPaint'] }],
    libraries: [],
    ...extra,
  };
}

/** a pass of the recorded graph, shaped as architecture.ts returns one */
const pass = (index: number, owner: string | null, role: string, extra: Partial<OrderedPass> = {}): OrderedPass =>
  ({
    index,
    target: 'screen',
    programs: [String(150 + index)],
    programNames: ['ShaderMaterial'],
    draws: 1,
    inputs: [],
    role,
    owner,
    reason: `role from ${role}`,
    confidence: 'verified',
    ...extra,
  }) as OrderedPass;

/** run a generated module in Node: the import becomes an argument, the exports become the return value */
function loadModule(code: string, THREE: unknown): { create: (ctx?: unknown) => any; meta: any } {
  const stripped = code
    .replace(/^import \* as THREE from 'three';$/m, '')
    .replace(/^export const meta = /m, 'const meta = ')
    .replace(/^export function /m, 'function ');
  const factory = new Function('THREE', `${stripped}\nreturn { create, meta };`);
  return factory(THREE);
}

describe('Round 89: the names a decoded method reads', () => {
  const parse = (js: string) => {
    // the same parser the translator uses (through @babel/parser), on a one-statement module
    const mod = js;
    return mod;
  };

  it('a local name, a parameter, a shadowed block name and a hoisted function are not free', () => {
    void parse('');
    const { parse: babelParse } = require('@babel/parser');
    const ast = babelParse(`function outer(p){ let t = 1; { const t = 2; t += p; } const f = () => t + q; return o.prototype.x + f(); function o(){} }`, {
      sourceType: 'module',
    });
    const free = freeNames(ast.program.body[0], ['outer']);
    expect([...free].sort()).toEqual(['q']);
  });

  it('a variable read inside its own initialiser closure binds to itself, not to the outside', () => {
    const { parse: babelParse } = require('@babel/parser');
    const ast = babelParse(`function f(){ let t = new Texture({ onLoad: function () { t.needsUpdate = true; } }); return t; }`, { sourceType: 'module' });
    expect([...freeNames(ast.program.body[0], ['f'])]).toEqual(['Texture']);
  });

  it('a property key is not a read, a computed one is', () => {
    const { parse: babelParse } = require('@babel/parser');
    const ast = babelParse(`function f(){ const o = { a: b, [c]: 1 }; return o.a + o[d]; }`, { sourceType: 'module' });
    expect([...freeNames(ast.program.body[0], ['f'])].sort()).toEqual(['b', 'c', 'd']);
  });

  it('a declaration that binds two names seeds both', () => {
    const { parse: babelParse } = require('@babel/parser');
    const ast = babelParse(`const a = 1, b = a + 1;`, { sourceType: 'module' });
    expect(declaredNames(ast.program.body[0]).sort()).toEqual(['a', 'b']);
    expect([...freeNames(ast.program.body[0], declaredNames(ast.program.body[0]))]).toEqual([]);
  });
});

describe('Round 89: what a name means', () => {
  it('reads a class, a uniform, a bus adapter, a global, three.js and the bundle — and refuses the rest', () => {
    const bundle = bundleOf(HERO_SOURCE);
    const index = indexBundle(bundle);
    const self = { name: 'HeroPaint', fields: new Set(['range', 'sharedUniforms']) };
    const uniforms = new Set(['u_mouse', 'u_pushStrength']);
    expect(resolveName('range', { index, self, uniforms }).kind).toBe('self');
    expect(resolveName('HeroPaint', { index, self, uniforms }).kind).toBe('self');
    expect(resolveName('u_pushStrength', { index, self, uniforms }).kind).toBe('uniform');
    expect(resolveName('input', { index, self, uniforms }).kind).toBe('adapter');
    expect(resolveName('Math', { index, self, uniforms }).kind).toBe('global');
    expect(resolveName('Vector2', { index, self, uniforms }).kind).toBe('three');
    expect(resolveName('scale', { index, self, uniforms }).kind).toBe('decoded');
    expect(resolveName('nothingHere', { index, self, uniforms }).kind).toBe('unresolved');
  });

  it('the bundle adapter list names the bus field each page singleton comes from', () => {
    expect(BUS_ADAPTERS.input.from).toContain('bus.pointer');
    expect(BUS_ADAPTERS.scrollManager.from).toContain('bus.scroll');
    expect(BUS_ADAPTERS.properties.from).toContain('bus.viewport');
  });
});

describe('Round 89: the hero passes', () => {
  it('picks scene, distortion and dom-sync passes and leaves the finish out', () => {
    const rows = heroPasses([
      pass(1, 'GoalTunnels', 'scene', { draws: 9, shader: 'frag$d.frag.glsl', inputs: ['t81'], programNames: ['ShaderMaterial'] }),
      pass(2, 'ScreenPaint', 'distortion', { draws: 1 }),
      pass(3, 'Bloom', 'bloom'),
      pass(4, 'Final', 'grade'),
      pass(5, 'Smaa', 'antialias'),
      pass(6, null, 'post'),
      pass(7, 'UfxMesh', 'dom-sync'),
    ]);
    expect(rows.map((r) => r.index)).toEqual([1, 2, 7]);
    expect(rows[0].owner).toBe('GoalTunnels');
    expect(rows[0].shader).toBe('frag$d.frag.glsl');
    expect(rows[0].evidence.join(' ')).toContain('owner GoalTunnels');
    expect(rows[0].evidence.join(' ')).toContain('reads t81');
  });

  it('carries the draw count, the program and whether the match was verified', () => {
    const [row] = heroPasses([pass(3, 'HeroPaint', 'scene', { draws: 4, confidence: 'inferred' as never })]);
    expect(row.draws).toBe(4);
    expect(row.program).toBe('153');
    expect(row.confidence).toBe('likely');
  });
});

describe('Round 89: translating a pass owner', () => {
  const translate = (owner = 'HeroPaint', source = HERO_SOURCE, limits?: { maxDecls?: number; maxLines?: number }) => {
    const bundle = bundleOf(source);
    return translateOwner({ bundle, index: indexBundle(bundle), owner, pass: 4, program: 153, shader: 'frag$n.frag.glsl', limits });
  };

  it('writes the class’s own update, its own fields and every dependency, each with its evidence tag', () => {
    const r = translate();
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const code = r.module.code;
    expect(code).toContain('// @evidence decoded: 001_HeroPaint.js class HeroPaint');
    expect(code).toContain('// @evidence decoded: 001_HeroPaint.js HeroPaint.update (method)');
    expect(code).toContain('// @evidence decoded: 001_HeroPaint.js HeroPaint.range (field)');
    expect(code).toContain('// @evidence decoded: 001_HeroPaint.js const scale');
    expect(code).toContain('// @evidence glue: input.mouseXY ← bus.pointer');
    expect(code).toContain("import * as THREE from 'three';");
    // the class's own arithmetic, unchanged
    expect(code).toContain('this.range * scale.fit(t.x, -1, 1) + e');
    // the module says what it is
    expect(code).toMatch(/owner: "HeroPaint"/);
    expect(code).toMatch(/program: 153/);
    expect(r.module.decoded).toEqual(['HeroPaint', 'scale']);
    expect(r.module.adapters.map((a) => a.name)).toEqual(['input.mouseXY']);
    expect(r.module.shaders).toEqual(['frag$n.frag.glsl']);
  });

  it('the module runs, and its own code writes the uniform from the bus pointer and the frame’s clock', () => {
    const r = translate();
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // the smallest three.js the module needs: Vector2
    class V2 {
      x = 0;
      y = 0;
      constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
      }
      set(x: number, y: number) {
        this.x = x;
        this.y = y;
        return this;
      }
      copy(v: { x: number; y: number }) {
        return this.set(v.x, v.y);
      }
    }
    const mod = loadModule(r.module.code, { Vector2: V2 });
    const input = { mouseXY: new V2(0.5, -1) };
    const api = mod.create({ input });
    api.update({ dt: 0.25, time: 1 });
    // range 2 × fit(0.5, -1, 1) = 2 × 0.75 = 1.5, plus the frame's dt 0.25
    expect(api.instance.sharedUniforms.u_pushStrength.value).toBeCloseTo(1.75, 6);
    expect(api.instance.sharedUniforms.u_mouse.value.x).toBeCloseTo(0.5, 6);
    expect(api.instance.sharedUniforms.u_mouse.value.y).toBeCloseTo(-1, 6);
    // a new pointer position is read on the next frame, with no tape in between
    input.mouseXY.set(-0.5, 0);
    api.update({ dt: 0, time: 1.1 });
    expect(api.instance.sharedUniforms.u_pushStrength.value).toBeCloseTo(0.5, 6);
  });

  it('a name nothing resolves refuses the whole module and is named', () => {
    const r = translate('HeroPaint', HERO_SOURCE.replace('scale.fit(t.x,-1,1)', 'mysteryFit(t.x)'));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.gap.unresolved).toContain('mysteryFit');
    expect(r.gap.reason).toContain('resolve to nothing');
    expect(r.gap.from).toBe('001_HeroPaint.js');
  });

  it('a constructor with arguments the evidence does not supply is refused, not called with invented ones', () => {
    const src = HERO_SOURCE.replace('class HeroPaint{', 'class HeroPaint{constructor(a,b){this.a=a;this.b=b}');
    const r = translate('HeroPaint', src);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.gap.reason).toContain('constructor takes');
  });

  it('a class the bundle does not have is a gap that says so', () => {
    const r = translate('NotAClass');
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.gap.owner).toBe('NotAClass');
    expect(r.gap.reason).toContain('no class named NotAClass');
  });

  it('a closure larger than one module may carry is refused with its size, not truncated', () => {
    const src = `const a1={fit:function(e){return e}};const a2={fit:function(e){return a1.fit(e)}};const a3={fit:function(e){return a2.fit(e)}};
class HeroPaint{range=2;sharedUniforms={u_pushStrength:{value:0}};update(e){const t=input.mouseXY;this.sharedUniforms.u_pushStrength.value=a3.fit(t.x)*this.range+e}}`;
    const bundle = bundleOf(src);
    const r = translateOwner({ bundle, index: indexBundle(bundle), owner: 'HeroPaint', pass: 1, program: 151, limits: { maxDecls: 2 } });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.gap.reason).toContain('dependency closure is larger than the 2 declarations');
  });
});

describe('Round 89: reading a teardown folder', () => {
  it('loads the classes, the module ranges, the shaders and the script beside them, and plans from the pass map', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-r89-teardown-'));
    try {
      // a `dea code` run's layout: code/scripts/<bundle>.js and code/teardown/<bundle>/{classes.json,modules,shaders,libraries.tsv}
      const codeDir = join(dir, 'code');
      const td = join(codeDir, 'teardown', 'bundle');
      await mkdir(join(td, 'modules'), { recursive: true });
      await mkdir(join(td, 'shaders'), { recursive: true });
      await mkdir(join(codeDir, 'scripts'), { recursive: true });
      await writeFile(join(codeDir, 'scripts', 'bundle.js'), HERO_SOURCE);
      await writeFile(join(td, 'modules', 'INDEX.tsv'), `name\tstart\tlength\tkind\tlibrary\n001_HeroPaint.js\t0\t${HERO_SOURCE.length}\tapp\n`);
      await writeFile(join(td, 'modules', '001_HeroPaint.js'), HERO_SOURCE);
      await writeFile(
        join(td, 'shaders', 'INDEX.tsv'),
        'file\tstart\tlength\towner\tkind\tuniforms\tusedBy\nfrag$n.frag.glsl\t0\t10\tHeroPaint\tfrag\tu_mouse,u_pushStrength\tHeroPaint\n',
      );
      await writeFile(join(td, 'shaders', 'frag$n.frag.glsl'), '// bytes 0-10\nvoid main(){}');
      await writeFile(join(td, 'libraries.tsv'), 'name\tstart\tbytes\nthree\t0\t0\n');
      await writeFile(
        join(td, 'classes.json'),
        JSON.stringify([
          {
            name: 'HeroPaint',
            extends: null,
            library: false,
            start: HERO_SOURCE.indexOf('class HeroPaint'),
            bytes: 300,
            methods: [{ name: 'update', kind: 'method' }],
          },
        ]),
      );
      const bundle = await loadDecodedBundle(td, 'http://127.0.0.1:8765');
      expect(bundle).not.toBeNull();
      // the script beside the teardown is found by evidence: the class sits at its recorded offset in it
      expect(bundle?.source).toBe(HERO_SOURCE);
      expect(bundle?.modules[0].name).toBe('001_HeroPaint.js');
      expect(bundle?.shaders[0]).toMatchObject({ owner: 'HeroPaint', uniforms: ['u_mouse', 'u_pushStrength'] });
      const r = await heroCodegen({
        site: 'http://127.0.0.1:8765',
        chain: [pass(1, 'HeroPaint', 'scene', { shader: 'frag$n.frag.glsl' })],
        teardownDir: td,
      });
      expect(r.plan?.modules.length).toBe(1);
      expect(r.files['public/rebuild/hero.json']).toContain('"owner": "HeroPaint"');
      expect(r.report).toContain('HeroPaint');
      expect(r.line).toContain('1 hero pass');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }, 60_000);
});

describe('Round 89: the plan, its files and its report', () => {
  const buildPlan = () => {
    const bundle = bundleOf(HERO_SOURCE);
    const rows = heroPasses([pass(4, 'HeroPaint', 'scene', { shader: 'frag$n.frag.glsl' }), pass(9, 'Missing', 'scene')]);
    const modules: any[] = [];
    const gaps: any[] = [];
    for (const row of rows) {
      const r = translateOwner({ bundle, index: indexBundle(bundle), owner: row.owner as string, pass: row.index, program: row.program, shader: row.shader });
      if (r.ok) modules.push(r.module);
      else gaps.push(r.gap);
    }
    return {
      site: 'https://example.test',
      passes: rows,
      modules,
      gaps,
      tape: rows.filter((r) => !modules.some((m) => m.pass === r.index)).map((r) => r.index),
      bundle: { modules: 1, classes: 1, shaders: 1 },
    };
  };

  it('writes one module per translated pass, the host runtime, and a manifest the runner can read', () => {
    const plan = buildPlan();
    const files = heroFiles(plan);
    expect(Object.keys(files).sort()).toEqual(['public/rebuild/hero.json', 'public/rebuild/hero/HeroPaint.js', 'public/rebuild/hero/runtime.js']);
    const manifest = JSON.parse(files['public/rebuild/hero.json']);
    expect(manifest.schema).toBe('dea.hero/1');
    expect(manifest.modules[0].file).toBe('hero/HeroPaint.js');
    expect(manifest.modules[0].program).toBe('154');
    expect(manifest.modules[0].shaders).toEqual(['frag$n.frag.glsl']);
    expect(manifest.runtime).toBe('hero/runtime.js');
    // the pass that did not translate is on the tape, by name, with its reason
    expect(manifest.tape).toEqual([{ pass: 9, owner: 'Missing', reason: 'the teardown has no class named Missing' }]);
  });

  it('the host runtime maps the bus into the page singletons at the units the decoded code reads', () => {
    const files = heroFiles(buildPlan());
    const runtime = files['public/rebuild/hero/runtime.js'];
    expect(runtime).toContain('export function createHost(THREE, layer = {})'); // Round 90: the app's own singleton layer is optional
    expect(runtime).toContain('input.mouseXY.set(p.x * 2 - 1, 1 - p.y * 2)');
    expect(runtime).toContain('properties.viewportWidth = v.w');
    expect(runtime).toContain('@evidence glue');
  });

  it('the report lists every pass with its evidence, the modules, and each pass left on the tape', () => {
    const plan = buildPlan();
    const md = heroPlanMd(plan);
    expect(md).toContain('| pass | draws | role | owner |');
    expect(md).toContain('| 4 |');
    expect(md).toContain('HeroPaint');
    expect(md).toContain('## Translated to three.js');
    expect(md).toContain('public/rebuild/hero/HeroPaint.js');
    expect(md).toContain('## Left on the recorded tape');
    expect(md).toContain('the teardown has no class named Missing');
  });

  it('one line says how many passes became modules and how many stayed on the tape', () => {
    const line = heroLine(buildPlan());
    expect(line).toContain('2 hero passes');
    expect(line).toContain('1 translated to three.js modules (HeroPaint)');
    expect(line).toContain('1 left on the recorded tape');
  });

  it('the kit’s runner still parses, and carries the hero hooks it needs', () => {
    // the runner is one string template: a syntax error in it would break every kit, so it is parsed here
    expect(() => parse(REBUILD_RUNNER, { sourceType: 'module' })).not.toThrow();
    expect(REBUILD_RUNNER).toContain('const hero = { plan: data.hero || null');
    expect(REBUILD_RUNNER).toContain('const startHero = async () => {');
    expect(REBUILD_RUNNER).toContain('const heroMaterials = (passIndex) => {');
    expect(REBUILD_RUNNER).toContain('if (animate) stepHero();');
    // the plan is read beside pipeline.json, and the modules are imported relative to rebuild.js
    expect(REBUILD_RUNNER).toContain("new URL('hero.json', root)");
    expect(REBUILD_RUNNER).toContain('await import(new URL(m.file, root).href)');
    // no template holes and no import.meta: the runner is compiled as a plain function by the replay test too
    expect(REBUILD_RUNNER).not.toContain('import.meta');
  });

  it('the manifest of a plan with no module is still a manifest the runner reads', () => {
    const m = heroManifest({ site: 'x', passes: [], modules: [], gaps: [], tape: [], bundle: null });
    expect(m.modules).toEqual([]);
    expect(m.tape).toEqual([]);
    expect(m.runtime).toBeUndefined();
  });
});
