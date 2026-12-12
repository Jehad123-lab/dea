import { describe, expect, it } from 'vitest';
import type { DomNode, DomOutline } from '../src/design/dom.ts';
import { liftVersionLine, siteFiles } from '../src/extract/codegen/gen.ts';
import { checkL4 } from '../src/extract/codegen/l4.ts';
import { buildSitePlan, groupComponents, localAssetPlan, measuredCanvas } from '../src/extract/codegen/site.ts';
import { glslSource, type ProgramSource, shaderModule } from '../src/extract/generate.ts';

// Round 97: what a real site showed the Phase-4 emitter was still getting wrong about its WebGL layer.
//
//   1. A WebGL2 shader never compiled. The site's own source starts with `#version 300 es`; three.js's RawShaderMaterial
//      writes two `#define` lines ahead of the source it is handed, so the version line landed on line 3 and every driver
//      refused it (`'version' : #version directive must occur before anything else`), and the site's source also still
//      carried `#define SHADER_TYPE ShaderMaterial`, which three redefines with another value. The kit's module now lifts
//      the version line onto the material (`glslVersion: THREE.GLSL3`) and drops three's two macros from the body; a module
//      saved by an older run is repaired the same way when the site's codebase is written.
//   2. The canvas was written as an empty element. `#threejs-canvas` is the element the site's own renderer appends to, and
//      `Stage` was mounted at the top of the page, fixed, behind a white section: the rebuild had a canvas that painted
//      nothing, and the DOM the page keeps behind it (its eighteen card anchors) showed through as a grid over its header.
//      The stage now mounts in that element, with the measured id, classes and inline style kept.
//   3. A sampler's path (`/textures/1-t9.png`) 404'd: the bytes the run kept were never copied into the codebase. They are
//      now carried byte for byte, and a path the run does not hold is a named gap.
//   4. A landmark's own inline style was dropped while its wrappers kept theirs, so the page's gallery container lost
//      `width:100%;height:100%;min-height:100%`.

const node = (o: Partial<DomNode> & { i: number; p: number; tag: string }): DomNode => ({
  d: 1,
  id: '',
  cls: [],
  role: '',
  label: '',
  rect: [0, 0, 100, 40],
  text: '',
  href: '',
  src: '',
  alt: '',
  ...o,
});

function outline(elements: DomNode[]): DomOutline {
  return {
    schema: 'dea.dom/1',
    url: 'https://example.test/',
    viewport: { width: 1440, height: 900 },
    document: { width: 1440, height: 900 },
    elements,
    truncated: false,
    counts: {
      elements: elements.length,
      sections: elements.filter((e) => /^(header|nav|main|footer|section|article|aside)$/.test(e.tag)).length,
      links: elements.filter((e) => e.tag === 'a').length,
      images: elements.filter((e) => e.tag === 'img').length,
    },
  };
}

/**
 * The measured page: a page whose hero section holds the site's own `<canvas>`, its type layer, and eighteen card anchors the
 * page's JavaScript positions every frame (measured as one column, 309 px apart, which is the frame the read caught).
 */
const PAGE = outline([
  node({ i: 0, p: -1, tag: 'html', rect: [0, 0, 1440, 900] }),
  node({ i: 1, p: 0, tag: 'body', rect: [0, 0, 1440, 900] }),
  node({ i: 2, p: 1, tag: 'div', id: 'main', rect: [0, 0, 1440, 900] }),
  node({ i: 3, p: 2, tag: 'div', cls: ['page-root'], style: 'min-height:100vh', rect: [0, 0, 1440, 900] }),
  node({ i: 4, p: 3, tag: 'header', cls: ['site-header'], rect: [0, 0, 1440, 162] }),
  node({ i: 5, p: 4, tag: 'p', cls: ['framer-text'], text: 'WEB DESIGN', rect: [20, 18, 467, 17] }),
  node({ i: 6, p: 3, tag: 'main', cls: ['page-main'], rect: [0, 0, 1440, 900] }),
  node({ i: 7, p: 6, tag: 'section', cls: ['hero'], rect: [0, 0, 1440, 900] }),
  node({ i: 8, p: 7, tag: 'div', cls: ['hero-container'], rect: [0, 0, 1440, 900] }),
  node({
    i: 9,
    p: 8,
    tag: 'div',
    id: 'fluid-gallery-container',
    cls: ['bg-white', 'overflow-hidden', 'relative'],
    style: 'width:100%;height:100%;min-height:100%',
    rect: [0, 0, 1440, 900],
  }),
  node({
    i: 10,
    p: 9,
    tag: 'canvas',
    id: 'threejs-canvas',
    cls: ['block'],
    style: 'position: absolute; top: 0px; left: 0px; width: 100%; height: 100%;',
    rect: [0, 0, 1440, 900],
  }),
  node({ i: 11, p: 9, tag: 'div', id: 'fluid-text-layer', style: 'position: absolute; inset: 0px; z-index: 10;', rect: [0, 0, 1440, 900] }),
  node({ i: 12, p: 9, tag: 'a', href: '/one', rect: [-1, 269, 360, 38] }),
  node({ i: 13, p: 12, tag: 'img', src: 'https://cdn.example.test/1.png', alt: 'One', rect: [-1, -1, 360, 280] }),
  node({ i: 14, p: 9, tag: 'a', href: '/two', rect: [-1, 578, 360, 38] }),
  node({ i: 15, p: 14, tag: 'img', src: 'https://cdn.example.test/2.png', alt: 'Two', rect: [-1, 308, 360, 280] }),
  node({ i: 16, p: 9, tag: 'a', href: '/three', rect: [-1, 887, 360, 38] }),
  node({ i: 17, p: 16, tag: 'img', src: 'https://cdn.example.test/3.png', alt: 'Three', rect: [-1, 617, 360, 280] }),
  node({ i: 18, p: 3, tag: 'section', cls: ['contact'], rect: [0, 724, 1440, 176] }),
]);

const vert =
  '#version 300 es\n#define SHADER_TYPE ShaderMaterial\n#define SHADER_NAME \nprecision highp float;\nin vec3 position;\nin vec2 uv;\nout vec2 vUv;\nvoid main(){ vUv = uv; gl_Position = vec4(position, 1.0); }';
const frag =
  '#version 300 es\n#define SHADER_TYPE ShaderMaterial\nprecision highp float;\nuniform sampler2D uTexture;\nin vec2 vUv;\nout vec4 outColor;\nvoid main(){ outColor = texture(uTexture, vUv); }';
const prog: ProgramSource = {
  id: 'p1',
  name: 'ShaderMaterial with uTexture',
  shaders: [vert, frag],
  samplers: [
    {
      sampler: 'uTexture',
      texture: 't1',
      file: 'assets/network/001-map.png',
      renderTarget: false,
      width: 256,
      height: 256,
      wrap: 'CLAMP_TO_EDGE / CLAMP_TO_EDGE',
      filter: 'LINEAR / LINEAR',
    },
  ],
};

const shaderInput = [
  {
    file: 'shaders/MapShader.js',
    name: 'MapShader',
    fullscreen: true,
    points: false,
    code: "export const textures = {\n  uTexture: { file: '/textures/1-t9.png', wrap: 'ClampToEdgeWrapping' },\n};\n",
  },
];

async function planFiles(): Promise<Record<string, string>> {
  const plan = await buildSitePlan({
    site: 'https://example.test/',
    sheets: [{ url: 'https://example.test/app.css', inline: false, text: '.hero { position: relative; }\n.deck { background: url(/textures/1-t9.png); }\n' }],
    dom: PAGE,
    routes: null,
    fonts: [],
    shaderModules: shaderInput,
    localAssets: ['textures/1-t9.png'],
    assetRoot: '/run',
    target: 'next',
  });
  return siteFiles(plan).files;
}

describe('Round 97: the site’s own GLSL compiles as a RawShaderMaterial', () => {
  it('lifts `#version 300 es` out of the source and drops the macros three writes itself', () => {
    expect(glslSource(vert)).toMatchObject({ glsl3: true });
    expect(glslSource(vert).code.startsWith('precision highp float;')).toBe(true);
    expect(glslSource(vert).code).not.toContain('#version');
    expect(glslSource(vert).code).not.toContain('SHADER_TYPE');
    // a GLSL1 source is carried untouched
    const glsl1 = 'precision mediump float;\nvoid main(){}';
    expect(glslSource(glsl1)).toEqual({ code: glsl1, glsl3: false });
  });

  it('writes the version line on the material, not in the body', () => {
    const m = shaderModule(prog, { last: {}, textureDir: '/textures', ownAssets: false, textureName: () => 'map.png' });
    expect(m.code).toContain('glslVersion: THREE.GLSL3,');
    // the source the module exports carries no version line and none of three's own macros
    expect(m.code).not.toContain('glsl */ `#version');
    expect(m.code).not.toContain('#define SHADER_TYPE');
    expect(m.vertex.startsWith('precision highp float;')).toBe(true);
    expect(m.fragment.startsWith('precision highp float;')).toBe(true);
  });

  it('repairs a module an older run saved, and leaves a repaired one alone', () => {
    const broken = [
      'export const vertexShader = /* glsl */ `#version 300 es\n#define SHADER_TYPE ShaderMaterial\nprecision highp float;\n`;',
      'export function createMaterial(o = {}) {',
      '  return new THREE.RawShaderMaterial({',
      '    vertexShader,',
      '    fragmentShader,',
      '    transparent: true,',
      '  });',
      '}',
    ].join('\n');
    const fixed = liftVersionLine(broken);
    expect(fixed).not.toContain('`#version');
    expect(fixed).not.toContain('#define SHADER_TYPE');
    expect(fixed).toContain('glslVersion: THREE.GLSL3,');
    // the material's own options keep their order
    expect(fixed.indexOf('fragmentShader,')).toBeLessThan(fixed.indexOf('glslVersion'));
    expect(fixed.indexOf('glslVersion')).toBeLessThan(fixed.indexOf('transparent: true'));
    // a second pass, and a module with no version line, are unchanged
    expect(liftVersionLine(fixed)).toBe(fixed);
    const glsl1 = 'export const vertexShader = /* glsl */ `precision highp float;\n`;\n';
    expect(liftVersionLine(glsl1)).toBe(glsl1);
  });
});

describe('Round 97: the stage mounts in the page’s own canvas', () => {
  it('finds the measured canvas and the element it hangs from', () => {
    expect(measuredCanvas(PAGE)).toMatchObject({ index: 10, id: 'threejs-canvas' });
    expect(measuredCanvas(outline([node({ i: 0, p: -1, tag: 'div' })]))).toBeNull();
  });

  it('mounts the stage at the measured canvas, and not a second time at the top of the page', async () => {
    const files = await planFiles();
    const tree = files['site/components/Tree.tsx'];
    expect(tree).toContain("import Stage from '../gl/Stage';");
    expect(tree).toContain("if (node.tag === 'canvas') return createElement('div', props, createElement(Stage));");
    const page = files['site/app/page.tsx'];
    expect(page).not.toContain('<Stage />');
    expect(page).toContain('the page has its own WebGL canvas, so the stage is mounted in that element’s place');
    // the mount keeps the measured attributes, and the canvas element's own inline size
    const dom = JSON.parse(files['site/content/dom.json']) as { trees: Record<string, { i: number; style?: string }[]> };
    const canvasNode = Object.values(dom.trees)
      .flatMap((t) => t)
      .find((n) => n.i === 10);
    expect(canvasNode?.style).toContain('position: absolute');
  });

  it('mounts the stage at the top of the page when the page measured no canvas', async () => {
    const noCanvas = outline(PAGE.elements.filter((e) => e.tag !== 'canvas'));
    const plan = await buildSitePlan({
      site: 'https://example.test/',
      sheets: [],
      dom: noCanvas,
      routes: null,
      fonts: [],
      shaderModules: shaderInput,
      target: 'next',
    });
    const files = siteFiles(plan).files;
    expect(files['site/app/page.tsx']).toContain('<Stage />');
    expect(files['site/app/page.tsx']).toContain("position: 'fixed'");
    expect(files['site/components/Tree.tsx']).not.toContain('import Stage from');
  });

  it('draws a full-screen pass over the whole canvas, not 80% of its height', async () => {
    const files = await planFiles();
    expect(files['site/gl/Stage.tsx']).toContain('<Canvas orthographic camera={{ position: [0, 0, 1], zoom: 1 }}');
    const pass = files['site/gl/passes/MapShaderPlane.tsx'];
    expect(pass).toContain('const scale: [number, number, number] = [viewport.width / 2, viewport.height / 2, 1];');
    expect(pass).toContain('<mesh material={material} scale={scale}>');
  });
});

describe('Round 97: the paths a sampler names travel with the codebase', () => {
  it('carries a texture the run holds, byte for byte, at the path the site asks for', async () => {
    const plan = await buildSitePlan({
      site: 'https://example.test/',
      sheets: [{ url: 'https://example.test/app.css', inline: false, text: '.deck { background: url(/textures/1-t9.png); }\n' }],
      dom: PAGE,
      routes: null,
      fonts: [],
      shaderModules: shaderInput,
      localAssets: ['textures/1-t9.png'],
      assetRoot: '/run',
      target: 'next',
    });
    expect(plan.textures.map((t) => [t.url, t.path, t.carried])).toEqual([['/textures/1-t9.png', 'public/textures/1-t9.png', true]]);
    // named by both the shader module and the page's own sheet, copied from the run
    expect(plan.textureAssets[0]).toMatchObject({ kind: 'texture', path: 'public/textures/1-t9.png', source: '/run/textures/1-t9.png' });
    // the same file under public/ is found too
    const under = localAssetPlan({
      shaderModules: shaderInput,
      sheets: [],
      dom: null,
      localAssets: ['public/textures/1-t9.png'],
      assetRoot: '/run',
    });
    expect(under.assets[0].source).toBe('/run/public/textures/1-t9.png');
  });

  it('names a path the run does not hold instead of inventing one', async () => {
    const plan = await buildSitePlan({
      site: 'https://example.test/',
      sheets: [],
      dom: PAGE,
      routes: null,
      fonts: [],
      shaderModules: shaderInput,
      localAssets: [],
      target: 'next',
    });
    expect(plan.textureAssets).toEqual([]);
    expect(plan.textures[0]).toMatchObject({ url: '/textures/1-t9.png', carried: false });
    expect(plan.gaps.some((g) => g.includes('/textures/1-t9.png') && g.includes('404'))).toBe(true);
  });
});

describe('Round 97: the strip and the landmark’s own style', () => {
  it('keeps the page’s card run on the one line the page shows it on', () => {
    const components = groupComponents(PAGE);
    const hero = components.find((c) => c.id === 'fluid-gallery-container');
    expect(hero?.style).toBe('width:100%;height:100%;min-height:100%; white-space: nowrap;');
    // a container that holds no canvas keeps its measured style exactly
    const other = groupComponents(
      outline([
        node({ i: 0, p: -1, tag: 'div', id: 'x', style: 'display:grid' }),
        node({ i: 1, p: 0, tag: 'a' }),
        node({ i: 2, p: 0, tag: 'a' }),
        node({ i: 3, p: 0, tag: 'a' }),
      ]),
    ).find((c) => c.id === 'x');
    expect(other?.style).toBe('display:grid');
  });

  it('writes the landmark’s own inline style into its component', async () => {
    const files = await planFiles();
    const component = files['site/components/FluidGalleryContainer.tsx'];
    expect(component).toContain('style={{"width":"100%","height":"100%","minHeight":"100%","whiteSpace":"nowrap"}}');
  });

  it('passes L4 over the generated codebase', async () => {
    const files = await planFiles();
    const l4 = checkL4(files);
    expect(l4.rules.filter((r) => r.status === 'fail').map((r) => r.rule)).toEqual([]);
  });
});
