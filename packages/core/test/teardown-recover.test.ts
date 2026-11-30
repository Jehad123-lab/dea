import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  analyzeArchitecture,
  checkFrames,
  classifyPass,
  classifyPassRole,
  inspectAndRecoverAssets,
  loadTeardownHint,
  matchPassOwnerHits,
  matchPassOwners,
  nextjsFiles,
  recoveryNeedsRebuild,
  renderFrameCheckMd,
  renderRecoveryMd,
  safeJoin,
  shouldRebuild,
  teardownBundle,
  validateBytes,
  writeTeardown,
} from '../src/index.ts';

const THREE_CORE = `/*! three.js r158 */
class WebGLRenderer{constructor(e){this.domElement=e;this.capabilities={}}setSize(e,t){this.w=e;this.h=t}render(e,t){this.draw(e,t)}}
class BufferGeometry{constructor(){this.attributes={}}setAttribute(e,t){this.attributes[e]=t}dispose(){this.attributes={}}}
const REVISION="158";
`;

const APP = `class MathUtils{static lerp(e,t,s){return e+(t-e)*s}static clamp(e,t,s){return Math.min(s,Math.max(t,e))}}
class HomeBalloons extends Object3D{constructor(e){super();this.uTime=0;this.count=0;this.fragSp=\`precision highp float;
uniform float uTime;
uniform vec2 uMouse;
uniform sampler2D uNoise;
varying vec2 vUv;
void main(){ gl_FragColor = vec4(vUv, uTime, 1.0); }\`;this.vertSp=\`attribute vec3 position;
uniform mat4 projectionMatrix;
uniform mat4 modelViewMatrix;
void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }\`;}
update(e){this.uTime+=e;this.draw(e)}}
function preRun(){const scene=new WebGLRenderer(document.createElement('canvas'));scene.setSize(1,1)}
`;

const FFLATE = `function unzlibSync(e){return e&&e.length?e:new Uint8Array(0)}
`;

const BUNDLE = `${THREE_CORE}${APP}${FFLATE}`;

describe('bundle teardown', () => {
  const td = teardownBundle(BUNDLE, { label: 'hoisted.test.js' });

  it('finds the library boundaries and where the app code starts', () => {
    const names = td.libraries.map((l) => l.name);
    expect(names).toContain('three');
    expect(names).toContain('fflate');
    const three = td.libraries.find((l) => l.name === 'three');
    expect(three?.bytes).toBeGreaterThan(200);
    // the app starts after the three.js core, before the first app class
    expect(td.appStart).toBeGreaterThan(BUNDLE.indexOf('class WebGLRenderer'));
    expect(td.appStart).toBeLessThan(BUNDLE.indexOf('class MathUtils'));
  });

  it('splits the app code at its top-level classes and functions', () => {
    const app = td.modules.filter((m) => m.kind === 'app');
    expect(app.map((m) => m.name.replace(/^\d+_/, '').replace(/\.js$/, ''))).toEqual(['MathUtils', 'HomeBalloons', 'preRun']);
    // numbered in bundle order, and each file starts with the byte range it came from
    expect(app[0].name).toMatch(/^001_/);
    expect(app[0].code.split('\n')[0]).toBe(
      `// bytes ${app[0].start}-${app[0].start + app[0].length} of hoisted.test.js (module ${app[0].name.replace(/\.js$/, '')}, app)`,
    );
    expect(app[0].code).toContain('class MathUtils');
    expect(td.modulesIndex.split('\n')[0]).toBe('name\tstart\tlength\tkind\tlibrary');
  });

  it('inventories every class with its parent, methods, parameters and byte size', () => {
    const home = td.classes.find((c) => c.name === 'HomeBalloons');
    expect(home?.extends).toBe('Object3D');
    expect(home?.library).toBe(false);
    const update = home?.methods.find((m) => m.name === 'update');
    expect(update?.params).toEqual(['e']);
    expect(update?.bytes).toBeGreaterThan(10);
    expect(home?.fields.map((f) => f.split(' = ')[0])).toEqual(['uTime', 'count', 'fragSp', 'vertSp']);
    // three.js's own classes are marked third-party, so the app inventory stays readable
    expect(td.classes.find((c) => c.name === 'WebGLRenderer')?.library).toBe(true);
    expect(td.inventoryText).toContain('## HomeBalloons extends Object3D');
    expect(td.inventoryText).toMatch(/update\(e\)\s+\[\d+b\]/);
  });

  it('extracts GLSL named after its owner, with kind, byte offset and uniforms', () => {
    const frag = td.shaders.find((s) => s.name === 'HomeBalloons.fragSp');
    const vert = td.shaders.find((s) => s.name === 'HomeBalloons.vertSp');
    expect(frag?.kind).toBe('frag');
    expect(frag?.owner).toBe('HomeBalloons');
    expect(frag?.uniforms).toEqual(['uTime', 'uMouse', 'uNoise']);
    expect(vert?.kind).toBe('vert');
    expect(vert?.uniforms).toEqual(['projectionMatrix', 'modelViewMatrix']);
    expect(vert?.start).toBeGreaterThan(BUNDLE.indexOf('vertSp='));
    expect(frag?.file).toBe('HomeBalloons.fragSp.frag.glsl');
    expect(td.shadersIndex.split('\n')[0]).toBe('file\tstart\tlength\towner\tkind\tuniforms\tusedBy');
    expect(td.shadersIndex).toContain('HomeBalloons.fragSp.frag.glsl');
  });

  it('writes the modules, inventory and shaders to disk', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-teardown-'));
    const files = await writeTeardown(dir, td);
    expect(files.files).toContain('modules/INDEX.tsv');
    expect(files.files).toContain('class_inventory.txt');
    expect(files.files).toContain('shaders/HomeBalloons.fragSp.frag.glsl');
    const index = await readFile(join(dir, 'modules/INDEX.tsv'), 'utf8');
    expect(index.split('\n').length).toBeGreaterThan(3);
    const frag = await readFile(join(dir, 'shaders', 'HomeBalloons.fragSp.frag.glsl'), 'utf8');
    expect(frag).toContain('// extracted from hoisted.test.js at byte');
    expect(frag).toContain('gl_FragColor');
  });
});

describe('pass owners from evidence (lusion.co)', () => {
  // lusion.co's teardown, as it really came out: three.js's own Material/ShaderMaterial/RawShaderMaterial/Mesh are not
  // flagged third-party, and every pass's program is named `RawShaderMaterial`
  const hint = {
    classes: [
      { name: 'Material', extends: 'EventDispatcher', library: false, start: 90736, fields: ['alphaTest', 'depthFunc', 'colorWrite'] },
      { name: 'ShaderMaterial', extends: 'Material', library: false, start: 127102, fields: ['uniforms', 'fragmentShader'] },
      { name: 'RawShaderMaterial', extends: 'ShaderMaterial', library: false, start: 512112, fields: ['glslVersion', 'defaultAttributeValues'] },
      { name: 'Mesh', extends: 'Object3D', library: false, start: 119958, fields: ['geometry', 'material', 'morphTargetInfluences'] },
      { name: 'Smaa', extends: 'PostEffect', library: false, start: 1174783, fields: ['edgesRenderTarget', 'weightsRenderTarget', 'edgesMaterial'] },
      {
        name: 'ScreenPaint',
        extends: null,
        library: false,
        start: 612138,
        fields: ['_distortionMaterial', 'pushStrength', 'curlScale', 'curlStrength', 'useNoise'],
      },
      {
        name: 'ScreenPaintDistortion',
        extends: 'PostEffect',
        library: false,
        start: 1193397,
        fields: ['amount', 'rgbShift', 'multiplier', 'colorMultiplier', 'shade'],
      },
      { name: 'Bloom', extends: 'PostEffect', library: false, start: 1184327, fields: ['ITERATION', 'USE_CONVOLUTION', 'amount', 'radius', 'threshold'] },
      { name: 'PreUfx', extends: 'Ufx', library: false, start: 826461, fields: ['renderOrder'] },
      { name: 'PostUfx', extends: 'Ufx', library: false, start: 1087987, fields: ['renderOrder'] },
      // a three.js class that only happens to sit in a gap between two three.js spans
      { name: 'Texture', extends: 'EventDispatcher', library: false, start: 20502, fields: ['source', 'mipmaps', 'mapping'] },
    ],
    shaders: [
      { name: 'smaaBlendFrag', owner: 'smaaBlendFrag', kind: 'frag', uniforms: ['u_weightsTexture', 'u_texture', 'u_texelSize'] },
      { name: 'Bloom__highPassFrag', owner: 'Bloom', kind: 'frag', uniforms: ['u_bloomTexture', 'u_threshold'] },
    ],
    libraries: [{ name: 'three', start: 69107, bytes: 9529 }],
  };

  it('never hands a pass to three.js Material/ShaderMaterial/RawShaderMaterial/Mesh', () => {
    // the program name of every pass on lusion.co is a material constructor, which used to match `Material` and win
    expect(matchPassOwners(['RawShaderMaterial'], hint)).toEqual([]);
    expect(matchPassOwners(['ShaderMaterial', 'RawShaderMaterial'], hint)).toEqual([]);
    expect(matchPassOwners(['Mesh', 'Material'], hint)).toEqual([]);
    // a class sitting inside a three.js span is not the site's either, even when its name and program would match
    const texGlow = (start: number) => ({ classes: [{ name: 'TexGlow', extends: null, library: false, start }], libraries: hint.libraries });
    expect(matchPassOwners(['TexGlow'], texGlow(70000), 1)).toEqual([]);
    expect(matchPassOwners(['TexGlow'], texGlow(200000), 1)).toEqual(['TexGlow']);
    const pass = analyzeArchitecture({
      site: 'https://lusion.co',
      passes: [{ index: 0, target: 't7', programs: ['p1'], programNames: ['RawShaderMaterial'], draws: 1, inputs: ['t5'] }],
      teardown: hint,
    });
    expect(pass.postChain[0].owner).toBeNull();
  });

  it('names the SMAA passes from the samplers, the files and the defines they carry', () => {
    // pass 36: SMAA edge detection, whose only defining evidence is the SMAA_ defines
    const edges = matchPassOwnerHits(
      { programNames: ['RawShaderMaterial'], declared: ['u_texture', 'SMAA_THRESHOLD'], reads: ['t79 (1440×900 RGBA8)'] },
      hint,
      1,
    );
    expect(edges[0]?.name).toBe('Smaa');
    expect(edges[0]?.why).toContain('SMAA_THRESHOLD');
    // pass 37: the area/search lookup, which reads the SMAA area and search textures
    const search = matchPassOwnerHits(
      {
        programNames: ['RawShaderMaterial'],
        declared: ['u_texelSize', 'u_edgesTexture', 'u_areaTexture', 'u_searchTexture'],
        reads: ['t80 (1440×900 RGBA8)', 't82 (160×560 RGBA8 smaa-area.png)', 't83 (66×33 RGBA8 smaa-search.png)'],
      },
      hint,
      1,
    );
    expect(search[0]?.name).toBe('Smaa');
    // pass 38: the neighbourhood blend, named only by the shader it runs and the weights texture it binds
    const blend = matchPassOwnerHits({ programNames: ['RawShaderMaterial'], declared: ['u_texelSize', 'u_weightsTexture', 'u_texture'] }, hint, 1);
    expect(blend[0]?.name).toBe('Smaa');
    expect(blend[0]?.why).toContain('smaaBlendFrag');
    const cls = classifyPass({
      names: ['RawShaderMaterial'],
      target: 't81',
      draws: 1,
      owners: search.map((h) => h.name),
      ownerReasons: Object.fromEntries(search.map((h) => [h.name, h.why])),
    });
    expect(cls.role).toBe('antialias');
    expect(cls.confidence).toBe('verified');
    expect(cls.reason).toContain('Smaa');
  });

  it('names a pass after the class whose own fields are its uniforms', () => {
    // pass 33 of lusion.co's graph: u_amount, u_rgbShift, u_multiplier, u_colorMultiplier, u_shade are ScreenPaintDistortion's fields
    const hits = matchPassOwnerHits(
      {
        programNames: ['RawShaderMaterial'],
        declared: ['u_texture', 'u_screenPaintTexture', 'u_screenPaintTexelSize', 'u_amount', 'u_rgbShift', 'u_multiplier', 'u_colorMultiplier', 'u_shade'],
        reads: ['t79 (1440×900 RGBA8)', 't7 (360×225 RGBA8)'],
      },
      hint,
      1,
    );
    expect(hits[0]?.name).toBe('ScreenPaintDistortion');
    expect(hits[0]?.strength).toBe(4);
    expect(classifyPass({ names: ['RawShaderMaterial'], target: 't78', draws: 1, owners: [hits[0].name] }).role).toBe('distortion');
    // the paint simulation pass keeps ScreenPaint, from its own knobs
    const sim = matchPassOwnerHits(
      { programNames: ['RawShaderMaterial'], declared: ['u_lowPaintTexture', 'u_prevPaintTexture', 'pushStrength', 'curlScale', 'curlStrength'] },
      hint,
      1,
    );
    expect(sim[0]?.name).toBe('ScreenPaint');
    // a DOM quad pass is PreUfx's / PostUfx's kind of pass, and nothing about it says Bloom
    expect(
      matchPassOwnerHits({ programNames: ['RawShaderMaterial'], declared: ['u_domXY', 'u_domWH', 'u_position'] }, hint, 1).map((h) => h.name),
    ).not.toContain('Bloom');
    expect(classifyPass({ names: ['RawShaderMaterial'], target: 't79', draws: 1, evidence: { declared: ['u_domXY', 'u_domWH'] } }).role).toBe('dom-sync');
  });

  it('names a bloom pass from the bloom uniforms it binds, not from the material it is constructed as', () => {
    const hits = matchPassOwnerHits({ programNames: ['RawShaderMaterial'], declared: ['u_bloomTexture', 'u_threshold', 'u_texture'] }, hint, 1);
    expect(hits[0]?.name).toBe('Bloom');
    expect(classifyPass({ names: ['RawShaderMaterial'], target: 't70', draws: 1, owners: [hits[0].name] }).role).toBe('bloom');
  });

  it('leaves a pass that draws a scene without a post-effect owner', () => {
    // a mesh pass samples u_screenPaintTexture and u_bloomTexture, but it is the scene's pass, not theirs
    const hits = matchPassOwnerHits(
      { programNames: ['RawShaderMaterial'], declared: ['u_screenPaintTexture', 'u_bloomTexture', 'u_matcap'], reads: ['t65 (1440×900 RGBA8)'] },
      hint,
      35,
    );
    expect(hits).toEqual([]);
  });

  it('reads a mip pyramid from the recorded target sizes', () => {
    const half = (index: number, target: string, from: string, w: number, h: number) => ({
      index,
      target,
      programs: ['p3'],
      programNames: ['RawShaderMaterial'],
      draws: 1,
      inputs: [from],
      targetText: `${target} (${w}×${h} RGBA8)`,
      inputTexts: [`${from} (${w * 2}×${h * 2} RGBA8)`],
    });
    const report = analyzeArchitecture({
      site: 'https://lusion.co',
      passes: [
        { index: 0, target: 't65', programs: ['p30'], programNames: ['RawShaderMaterial'], draws: 35, inputs: [], targetText: 't65 (1440×900 RGBA8)' },
        half(1, 't69', 't65', 720, 450),
        half(2, 't70', 't69', 360, 225),
        half(3, 't71', 't70', 180, 112),
        half(4, 't72', 't71', 90, 56),
        {
          index: 5,
          target: 'screen',
          programs: ['p11'],
          programNames: ['RawShaderMaterial'],
          draws: 1,
          inputs: ['t72'],
          targetText: 'the screen',
          inputTexts: ['t72 (90×56 RGBA8)'],
        },
      ],
      teardown: hint,
    });
    expect(report.postChain.map((p) => p.role)).toEqual(['scene', 'blur', 'blur', 'blur', 'blur', 'post']);
    expect(report.postChain[2].reason).toContain('mip / blur pyramid');
  });
});

describe('teardown folder resolution', () => {
  const classes = [{ name: 'Smaa', extends: 'PostEffect', library: false, start: 10, fields: ['edgesRenderTarget'], methods: [{ name: 'render' }] }];
  const writeTeardownDir = async (dir: string) => {
    await mkdir(join(dir, 'shaders'), { recursive: true });
    await writeFile(join(dir, 'classes.json'), JSON.stringify(classes));
    await writeFile(
      join(dir, 'shaders', 'INDEX.tsv'),
      'file\tstart\tlength\towner\tkind\tuniforms\nsmaaBlendFrag.frag.glsl\t1\t2\tsmaaBlendFrag\tfrag\tu_weightsTexture,u_texture\n',
    );
    await writeFile(join(dir, 'libraries.tsv'), 'name\tstart\tbytes\tevidence\nthree\t1\t5\tdeclares REVISION (line 5)\n');
  };

  it('accepts the code run, its code/teardown folder, and a teardown bundle folder', async () => {
    const run = await mkdtemp(join(tmpdir(), 'dea-run-'));
    const bundle = join(run, 'code', 'teardown', '_astro_hoisted.CUO_IjfL');
    await writeTeardownDir(bundle);
    await writeFile(join(run, 'code.json'), JSON.stringify({ teardown: [{ dir: 'code/teardown/_astro_hoisted.CUO_IjfL' }] }));

    // the documented `--teardown <code/teardown>` folder, whose classes sit one level deeper
    const viaFolder = await loadTeardownHint(join(run, 'code', 'teardown'), 'https://lusion.co');
    expect(viaFolder?.classes?.[0].name).toBe('Smaa');
    // the run folder, through its code.json
    const viaRun = await loadTeardownHint(run, 'https://lusion.co');
    expect(viaRun?.classes?.[0].name).toBe('Smaa');
    // the bundle folder itself
    const viaBundle = await loadTeardownHint(bundle, 'https://lusion.co');
    expect(viaBundle?.classes?.[0].name).toBe('Smaa');
    expect(viaBundle?.shaders?.[0]).toEqual({
      name: 'smaaBlendFrag',
      file: 'smaaBlendFrag.frag.glsl',
      owner: 'smaaBlendFrag',
      kind: 'frag',
      uniforms: ['u_weightsTexture', 'u_texture'],
      // Round 74: the classes that name the shader's variable, and the identifiers that pair it with a recorded program
      usedBy: [],
      tokens: [],
    });
    expect(viaBundle?.libraries?.[0]).toEqual({ name: 'three', start: 1, bytes: 5 });
  });

  it('returns null for a folder with no teardown in it, so the caller can warn', async () => {
    const empty = await mkdtemp(join(tmpdir(), 'dea-empty-td-'));
    expect(await loadTeardownHint(empty, 'https://lusion.co')).toBeNull();
    expect(await loadTeardownHint(join(empty, 'missing'), 'https://lusion.co')).toBeNull();
  });
});

describe('render graph classification', () => {
  it('classifies the passes Lusion runs, each with its reason', () => {
    expect(classifyPassRole(['BloomPass'], 'rt0', 1)).toBe('bloom');
    expect(classifyPassRole(['FinalGrade'], 'rt1', 1)).toBe('grade');
    expect(classifyPassRole(['PreUfx'], 'rt2', 1)).toBe('dom-sync');
    expect(classifyPassRole(['ScreenPaintDistortion'], 'rt3', 1)).toBe('distortion');
    expect(classifyPassRole(['PostUfx'], 'rt4', 1)).toBe('dom-sync');
    expect(classifyPassRole(['SMAA'], 'rt5', 1)).toBe('antialias');
    expect(classifyPassRole(['FSRUpscale'], 'screen', 1)).toBe('upscale');
    const pre = classifyPass({ names: ['Pass17'], target: 'rt2', draws: 1, owners: ['PreUfx'] });
    expect(pre.role).toBe('dom-sync');
    expect(pre.confidence).toBe('verified');
    expect(pre.reason).toContain('PreUfx');
  });

  it('treats a pass that reads the target it writes as a simulation', () => {
    const c = classifyPass({ names: ['Pass8'], target: 'rt6', draws: 1, signals: { feedback: true } });
    expect(c.role).toBe('post');
    expect(c.confidence).toBe('verified');
    expect(c.reason).toContain('ping-pong');
  });

  it('names a pass after the app class that owns its shaders', () => {
    const hint = {
      classes: [
        { name: 'Bloom', extends: 'PostEffect', library: false },
        { name: 'ScreenPaintDistortion', extends: 'PostEffect', library: false },
        { name: 'WebGLRenderer', extends: null, library: true },
      ],
      shaders: [{ name: 'Bloom__highPassFrag', owner: 'Bloom', kind: 'frag' }],
    };
    expect(matchPassOwners(['BloomPass'], hint)).toEqual(['Bloom']);
    const report = analyzeArchitecture({
      site: 'https://lusion.co',
      passes: [
        { index: 0, target: 'rt0', programs: ['p0'], programNames: ['Pass3'], draws: 1, inputs: [] },
        { index: 1, target: 'rt1', programs: ['p1'], programNames: ['Pass9'], draws: 1, inputs: ['rt0'] },
      ],
      teardown: hint,
      network: {
        requests: 126,
        bytes: 1,
        failed: 0,
        byKind: { texture: { count: 84, bytes: 1 } },
        hosts: [],
        largest: [],
        fonts: [
          {
            i: 0,
            url: 'https://lusion.co/a.woff2',
            method: 'GET',
            status: 200,
            mime: 'font/woff2',
            kind: 'font',
            bytes: 1,
            host: 'lusion.co',
            httpVersion: 'h2',
            ms: 1,
          },
        ],
        models: [],
        errors: [],
        documentHeaders: {},
        redactions: 0,
      },
    });
    // the program names say nothing; the teardown's shader ownership names the pass
    expect(report.network?.requests).toBe(126);
    expect(report.network?.textures).toBe(84);
    expect(report.network?.fonts).toBe(1);
  });

  it('keeps the readable pass list when nothing owns a pass', () => {
    const report = analyzeArchitecture({
      site: 'https://x.test',
      passes: [{ index: 0, target: 'rt0', programs: ['p'], programNames: ['FinalComposite'], draws: 1, inputs: [] }],
    });
    expect(report.postChain[0].role).toBe('grade');
    expect(report.postChain[0].confidence).toBe('inferred');
    expect(report.postChain[0].reason).toContain('grade');
  });
});

describe('next.js output types', () => {
  const layout = {
    viewport: { width: 1440, height: 900 },
    background: '#ffffff',
    canvas: null,
    scroll: null,
    boxes: [
      {
        tag: 'h1',
        text: 'Studio',
        x: 40,
        y: 24,
        w: 600,
        h: 120,
        fontSize: 64,
        fontFamily: 'Inter',
        fontWeight: 500,
        lineHeight: '1.1',
        color: '#000',
        textAlign: 'left' as const,
      },
    ],
    graphics: [{ k: 'g1', kind: 'img' as const, src: '/a.jpg', x: 40, y: 200, w: 800, h: 500, fit: 'cover' as const }],
  };
  const files = nextjsFiles({
    title: 'Demo',
    heading: 'Demo',
    three: '^0.158.0',
    hasMotion: true,
    hasShader: true,
    layout: layout as never,
    sceneClientSource: 'export default function Scene(){return null}',
  });

  it('declares every field the emitted SECTIONS carry', () => {
    const page = files['components/PageContent.tsx'];
    const json = /const SECTIONS: LayoutSection\[\] = (\[[\s\S]*?\]);\n/.exec(page)?.[1];
    expect(json).toBeTruthy();
    const sections = JSON.parse(json as string) as Array<Record<string, unknown>>;
    const iface = /interface LayoutItem \{[\s\S]*?\n\}/.exec(page)?.[0] ?? '';
    const sectionIface = /interface LayoutSection \{[\s\S]*?\n\}/.exec(page)?.[0] ?? '';
    const itemKeys = new Set<string>();
    for (const s of sections) {
      for (const k of Object.keys(s)) if (k !== 'items') itemKeys.add(`section.${k}`);
      for (const it of (s.items as Array<Record<string, unknown>>) ?? []) for (const k of Object.keys(it)) itemKeys.add(k);
    }
    const declared = (k: string) =>
      k.startsWith('section.') ? new RegExp(`\\b${k.slice(8)}\\??:`).test(sectionIface) : new RegExp(`\\b${k}\\??:`).test(iface);
    for (const k of itemKeys) expect(declared(k), `${k} is missing from the emitted types`).toBe(true);
    // the fields that made `tsc --noEmit` fail before
    for (const k of ['fixed', 'xPct', 'wPct', 'y', 'h', 'fontSizeClamp', 'yStart', 'yEnd']) expect(page).toContain(`${k}?:`);
  });

  it('ships a strict tsconfig.json that type-checks the generated app', () => {
    const ts = JSON.parse(files['tsconfig.json']) as { compilerOptions: Record<string, unknown>; include: string[] };
    expect(ts.compilerOptions.strict).toBe(true);
    expect(ts.compilerOptions.noEmit).toBe(true);
    expect(ts.compilerOptions.jsx).toBe('preserve');
    expect(ts.include).toContain('**/*.tsx');
  });
});

const png = (pad: number) => Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(pad).fill(1)]);
const html = () => new TextEncoder().encode('<!DOCTYPE html><html><body>404 Not Found</body></html>');

describe('asset validation', () => {
  it('checks magic bytes, JSON, UTF-8 and HTML error pages', () => {
    expect(validateBytes('a.png', png(64)).ok).toBe(true);
    expect(validateBytes('a.png', html()).ok).toBe(false);
    expect(validateBytes('a.jpg', Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2])).ok).toBe(true);
    expect(validateBytes('a.webp', new TextEncoder().encode('RIFF0000WEBPVP8 ')).ok).toBe(true);
    expect(validateBytes('a.ktx2', Uint8Array.from([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a, 0])).ok).toBe(true);
    expect(validateBytes('a.woff2', new TextEncoder().encode('wOF2\0\0\0\0')).ok).toBe(true);
    expect(validateBytes('a.glb', new TextEncoder().encode('glTF')).ok).toBe(false);
    expect(validateBytes('a.glb', new TextEncoder().encode('glTF\x02\x00\x00\x00\x1c\x00\x00\x00')).ok).toBe(true);
    expect(validateBytes('a.json', new TextEncoder().encode('{"a":1}')).ok).toBe(true);
    expect(validateBytes('a.json', new TextEncoder().encode('{"a":')).ok).toBe(false);
    expect(validateBytes('bundle.js', html()).issue).toContain('HTML');
    expect(validateBytes('shader.frag.glsl', new TextEncoder().encode('void main(){gl_FragColor=vec4(1.0);}')).ok).toBe(true);
    expect(validateBytes('empty.buf', new Uint8Array(0)).issue).toBe('0 bytes');
  });

  it('keeps a fetched file name inside the run folder', () => {
    const root = resolve(join(tmpdir(), 'dea-run'));
    expect(safeJoin(root, 'assets/network/001-a.png')).toBe(join(root, 'assets', 'network', '001-a.png'));
    // `..` segments are dropped, so a hostile asset name cannot climb out of the run folder
    expect(safeJoin(root, '../../etc/passwd')).toBe(join(root, 'etc', 'passwd'));
  });

  it('fetches what is missing and repairs what is corrupt, then says a rebuild is needed', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-recover-'));
    await mkdir(join(dir, 'assets', 'network'), { recursive: true });
    await writeFile(join(dir, 'assets/network/001-good.png'), png(400));
    await writeFile(join(dir, 'assets/network/002-bad.png'), html());
    // 003 is over the size cap of its run: no file on disk, but the URL is recorded

    const fetched: string[] = [];
    const report = await inspectAndRecoverAssets({
      dir,
      assets: [
        { url: 'https://x.test/good.png', file: 'assets/network/001-good.png', bytes: 408, kind: 'png' },
        { url: 'https://x.test/bad.png', file: 'assets/network/002-bad.png', bytes: 500, kind: 'png' },
        { url: 'https://x.test/model.glb', file: null, bytes: 12, kind: 'glb' },
        { url: 'https://x.test/gone.bin', file: 'assets/network/004-gone.buf', bytes: 10, kind: 'buf' },
      ],
      fetchBytes: async (url) => {
        fetched.push(url);
        if (url.endsWith('.glb')) return new TextEncoder().encode('glTF\x02\x00\x00\x00\x1c\x00\x00\x00');
        if (url.endsWith('.png')) return png(500);
        throw new Error('HTTP 404');
      },
    });
    expect(report.verified).toBe(1);
    expect(report.recovered).toBe(1);
    expect(report.fetched).toBe(1);
    expect(report.unrecoverable).toBe(1);
    expect(report.changed).toBe(true);
    expect(recoveryNeedsRebuild(report)).toBe(true);
    expect(fetched).toEqual(['https://x.test/bad.png', 'https://x.test/model.glb', 'https://x.test/gone.bin']);
    // the repaired png is a real png on disk now
    const fixed = await readFile(join(dir, 'assets/network/002-bad.png'));
    expect(fixed[0]).toBe(0x89);
    expect(renderRecoveryMd(report)).toContain('| assets/network/002-bad.png | recovered |');
  });

  it('reports a truncated file as corrupt even when its head is right', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-trunc-'));
    await mkdir(join(dir, 'assets'), { recursive: true });
    await writeFile(join(dir, 'assets/short.webp'), new TextEncoder().encode('RIFF0000WEBP'));
    const report = await inspectAndRecoverAssets({
      dir,
      assets: [{ url: 'https://x.test/short.webp', file: 'assets/short.webp', bytes: 9000, kind: 'webp' }],
      fetchBytes: async () => new TextEncoder().encode('RIFFxxxxWEBPlong-enough-body'),
    });
    expect(report.files[0].status).toBe('recovered');
    expect(report.files[0].detail).toContain('truncated');
  });

  it('never throws for a run with nothing to check', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dea-empty-'));
    const report = await inspectAndRecoverAssets({ dir, assets: [], fetchBytes: async () => new Uint8Array(0) });
    expect(report.checked).toBe(0);
    expect(recoveryNeedsRebuild(report)).toBe(false);
  });
});

describe('frame-by-frame self-check', () => {
  it('flags blank, black, failed and stuck frames', () => {
    const report = checkFrames([
      { name: 'kit', mean: 120, spread: 30, hash: '0f0f0f0f0f0f0f0f' },
      { name: '__rebuild', mean: 0.4, spread: 0.2, hash: 'f0f0f0f0f0f0f0f0' },
      { name: '__scene', mean: 255, spread: 0.1, hash: 'f0f0f0f0f0f0f0f0' },
      { name: 'stop-2', error: 'the page threw: WebGL context lost' },
    ]);
    expect(report.ok).toBe(false);
    expect(report.blank).toBe(2);
    expect(report.failed).toBe(1);
    const codes = report.findings.map((f) => f.code);
    expect(codes).toContain('black');
    expect(codes).toContain('white');
    expect(codes).toContain('error');
    expect(renderFrameCheckMd(report)).toContain('| __rebuild | black (error) |');
  });

  it('flags a frame that repeats the one before it while the rest move', () => {
    const report = checkFrames([
      { name: 'a', mean: 100, spread: 20, hash: '0000000000000000' },
      { name: 'b', mean: 100, spread: 20, hash: 'ffffffffffffffff' },
      { name: 'c', mean: 100, spread: 20, hash: 'ffffffffffffffff' },
    ]);
    expect(report.stuck).toBe(1);
    expect(report.ok).toBe(true);
    // a single still page is not a broken sequence
    expect(checkFrames([{ name: 'a', mean: 90, spread: 12, hash: 'abcdef0123456789' }]).stuck).toBe(0);
  });

  it('triggers one rebuild when recovery changed bytes or a frame is not a picture', () => {
    const frames = checkFrames([{ name: '__rebuild', mean: 0.2, spread: 0.1 }]);
    const decided = shouldRebuild({ recovery: { fetched: 2, recovered: 0 }, frames });
    expect(decided.rebuild).toBe(true);
    expect(decided.reasons.join(' ')).toContain('2 asset(s) fetched');
    expect(decided.reasons.join(' ')).toContain('frame problem');
    // never in a quick run, and only once
    expect(shouldRebuild({ recovery: { fetched: 1, recovered: 1 }, quick: true }).rebuild).toBe(false);
    expect(shouldRebuild({ recovery: { fetched: 1, recovered: 1 }, rebuilt: 1 }).rebuild).toBe(false);
    // a clean kit with no recovery is left alone
    expect(
      shouldRebuild({ recovery: { fetched: 0, recovered: 0 }, frames: checkFrames([{ name: 'kit', mean: 100, spread: 20, hash: '00ff00ff00ff00ff' }]) })
        .rebuild,
    ).toBe(false);
  });
});
