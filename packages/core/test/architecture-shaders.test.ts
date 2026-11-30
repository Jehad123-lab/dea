import { describe, expect, it } from 'vitest';
import { summarizeScrollProbe } from '../src/extract/scrollprobe.ts';
import { analyzeArchitecture, detectDomSync, glslTokens, matchProgramShaders, ownerOfShaderMatch, type TeardownHint } from '../src/index.ts';

/** a GLSL source the way the teardown writes it: an identifier set of its own, plus three.js's prefix */
const frag = (body: string) => `precision highp float;\nuniform vec2 u_resolution;\n${body}`;

const teardown: TeardownHint = {
  classes: [
    { name: 'ScreenPaint', start: 100, extends: 'PostEffect', library: false },
    { name: 'Bloom', start: 900, extends: 'PostEffect', library: false },
    { name: 'Smaa', start: 1700, extends: null, library: false },
    { name: 'ScrollDomRange', start: 2400, extends: null, library: false },
    { name: 'Material', start: 3000, extends: 'EventDispatcher', library: false },
  ],
  shaders: [
    {
      name: 'fragSn',
      file: 'fragSn.frag.glsl',
      owner: 'HomeSection',
      kind: 'frag',
      uniforms: ['u_screenPaintTexture', 'u_amount', 'u_rgbShift'],
      usedBy: ['ScreenPaint'],
      tokens: glslTokens(
        frag(
          'uniform sampler2D u_screenPaintTexture;\nuniform float u_rgbShift;\nvoid main(){ vec2 uv = gl_FragCoord.xy / u_resolution; gl_FragColor = texture2D(u_screenPaintTexture, uv + u_rgbShift); }',
        ),
      ),
    },
    {
      name: 'highPassFrag',
      file: 'highPassFrag.frag.glsl',
      owner: 'Bloom',
      kind: 'frag',
      uniforms: ['u_luminosityThreshold', 'u_smoothWidth'],
      usedBy: [],
      tokens: glslTokens(
        frag(
          'uniform sampler2D u_input;\nuniform float u_luminosityThreshold;\nuniform float u_smoothWidth;\nvoid main(){ vec3 c = texture2D(u_input, gl_FragCoord.xy / u_resolution).rgb; float l = dot(c, vec3(0.2)); gl_FragColor = vec4(c * smoothstep(u_luminosityThreshold, u_luminosityThreshold + u_smoothWidth, l), 1.0); }',
        ),
      ),
    },
    {
      name: 'smaaWeightsFrag',
      file: 'smaaWeightsFrag.frag.glsl',
      owner: 'Smaa',
      kind: 'frag',
      uniforms: ['u_areaTexture', 'u_searchTexture'],
      usedBy: ['Smaa'],
      tokens: glslTokens(
        frag(
          'uniform sampler2D u_areaTexture;\nuniform sampler2D u_searchTexture;\nvoid main(){ vec3 area = texture2D(u_areaTexture, gl_FragCoord.xy / u_resolution).rgb; vec3 search = texture2D(u_searchTexture, gl_FragCoord.xy / u_resolution).rgb; gl_FragColor = vec4(area * search, 1.0); }',
        ),
      ),
    },
    {
      name: 'fragmentPrefix',
      file: 'fragmentPrefix.chunk.glsl',
      owner: null,
      kind: 'chunk',
      uniforms: ['u_domXY', 'u_domWH'],
      usedBy: [],
      tokens: glslTokens('uniform vec2 u_domXY;\nuniform vec2 u_domWH;\nvec2 ufxRect(vec2 p){ return u_domXY + p * u_domWH; }'),
    },
  ],
  libraries: [{ name: 'three', start: 5000, bytes: 4000 }],
};

/** a recorded program's compiled GLSL: the site's shader body with three.js's prefix glued on */
const program = (body: string) => ({ shaders: [`#define SHADER_TYPE ShaderMaterial\n${frag(body)}`] });
const paintSrc = teardown.shaders?.[0].tokens ?? [];
const bloomSrc = teardown.shaders?.[1].tokens ?? [];
const smaaSrc = teardown.shaders?.[2].tokens ?? [];
const body = (tokens: string[]) => tokens.map((t) => `float ${t};`).join('\n');

describe('GLSL fingerprints pair a recorded program with the shader it runs', () => {
  it('keeps only the identifiers a shader owns', () => {
    const t = glslTokens('uniform vec2 u_resolution;\nprecision highp float;\nvoid main(){ gl_FragColor = vec4(1.0); }');
    expect(t).not.toContain('uniform');
    expect(t).not.toContain('resolution');
    expect(t).toContain('u_resolution');
  });

  it('names the class that uses the shader, not the class the literal sat in', () => {
    const programs = [
      { id: 'p1', ...program(body(paintSrc)) },
      { id: 'p2', ...program(body(bloomSrc)) },
      { id: 'p3', ...program(body(smaaSrc)) },
    ];
    const m = matchProgramShaders(
      programs.map((p) => ({ id: p.id, source: p.shaders.join('\n') })),
      teardown,
    );
    expect(m.get('p1')?.file).toBe('fragSn.frag.glsl');
    expect(ownerOfShaderMatch(m.get('p1'), teardown)?.name).toBe('ScreenPaint');
    expect(ownerOfShaderMatch(m.get('p2'), teardown)?.name).toBe('Bloom');
    expect(ownerOfShaderMatch(m.get('p3'), teardown)?.name).toBe('Smaa');
  });

  it('never lets a shader shared by every program name an owner', () => {
    const shared = {
      name: 'fragmentPrefix',
      file: 'fragmentPrefix.chunk.glsl',
      kind: 'frag' as const,
      uniforms: ['u_domXY', 'u_domWH'],
      usedBy: [],
      tokens: glslTokens('uniform vec2 u_domXY;\nuniform vec2 u_domWH;'),
    };
    const hint: TeardownHint = { classes: teardown.classes, shaders: [shared] };
    const m = matchProgramShaders(
      [
        { id: 'a', source: 'uniform vec2 u_domXY;\nuniform vec2 u_domWH;' },
        { id: 'b', source: 'uniform vec2 u_domXY;\nuniform vec2 u_domWH;' },
      ],
      hint,
    );
    expect(m.size).toBe(0);
  });
});

describe('DOM-to-WebGL detection is evidence, not a sampler name that happens to match', () => {
  const glslOf = (src: string) => new Map([['p', src]]);

  it('does not call a page with a plain texture a DOM-sync site', () => {
    const e = detectDomSync({
      passes: [{ index: 0, programs: ['p'], draws: 1 }],
      glslOf: glslOf('uniform sampler2D u_texture;\nuniform sampler2D u_texture0;\nuniform float u_time;'),
      hint: { classes: [], shaders: [] },
      samplers: ['u_texture', 'u_texture0', 'u_texture1'],
    });
    expect(e.detected).toBe(false);
  });

  it('sees the rectangle a quad is placed from', () => {
    const e = detectDomSync({
      passes: [{ index: 2, programs: ['p'], draws: 1 }],
      glslOf: glslOf('uniform vec2 u_domXY;\nuniform vec2 u_domWH;\nuniform vec2 u_domPivot;'),
      hint: null,
    });
    expect(e.detected).toBe(true);
    expect(e.quads).toBe(1);
    expect(e.signals[0]).toMatch(/places its quad from a DOM rectangle/);
  });

  it('sees Ufx classes with the shader chunk they share, and the page sampler the site named', () => {
    const e = detectDomSync({
      passes: [],
      glslOf: new Map(),
      hint: {
        classes: [
          { name: 'Ufx', library: false },
          { name: 'ScrollDomRange', library: false },
        ],
        shaders: teardown.shaders,
      },
      samplers: ['u_ufxTexture'],
    });
    expect(e.detected).toBe(true);
    expect(e.signals.join(' ')).toMatch(/ScrollDomRange/);
    expect(e.signals.join(' ')).toMatch(/page texture/);
  });

  it('takes a pass already read as a DOM quad as the same fact', () => {
    const e = detectDomSync({
      passes: [{ index: 4, programs: ['UfxQuad'], draws: 1, role: 'dom-sync' }],
      glslOf: new Map(),
      hint: null,
    });
    expect(e.detected).toBe(true);
    expect(e.quads).toBe(1);
  });
});

describe('passes come back with the class that owns them', () => {
  it('names three of four passes from their shaders, and none of them "Material"', () => {
    const passes = [
      { index: 0, target: 't1', programs: ['p1'], programNames: ['RawShaderMaterial'], draws: 1, inputs: [] },
      { index: 1, target: 't2', programs: ['p2'], programNames: ['ShaderMaterial'], draws: 1, inputs: ['t1'] },
      { index: 2, target: 't3', programs: ['p3'], programNames: ['ShaderMaterial'], draws: 1, inputs: ['t2'] },
      { index: 3, target: 'screen', programs: ['p4'], programNames: ['RawShaderMaterial'], draws: 4, inputs: ['t3'] },
    ];
    const programs = [
      { id: 'p1', shaders: [frag(body(paintSrc))], name: 'RawShaderMaterial', vertex: '' },
      { id: 'p2', shaders: [frag(body(bloomSrc))], name: 'ShaderMaterial', vertex: '' },
      { id: 'p3', shaders: [frag(body(smaaSrc))], name: 'ShaderMaterial', vertex: '' },
      { id: 'p4', shaders: ['uniform vec2 u_nothingHere;'], name: 'RawShaderMaterial', vertex: '' },
    ];
    const report = analyzeArchitecture({
      site: 'https://lusion.test',
      stack: ['three.js 0.170.0'],
      passes,
      programs: programs as unknown as Parameters<typeof analyzeArchitecture>[0]['programs'],
      mods: [],
      teardown,
    });
    const owners = report.postChain.map((p) => p.owner);
    expect(owners).toEqual(['ScreenPaint', 'Bloom', 'Smaa', null]);
    expect(owners).not.toContain('Material');
    expect(report.postChain[0]?.shader).toBe('fragSn.frag.glsl');
    expect(report.postChain[0]?.role).toBe('distortion');
    expect(report.postChain[1]?.role).toBe('bloom');
    expect(report.postChain[2]?.role).toBe('antialias');
    expect(report.postChain.filter((p) => p.confidence === 'verified').length).toBeGreaterThan(0);
  });
});

describe('the scroll probe says which mechanism moved', () => {
  const base = { viewport: { width: 1440, height: 900 }, wheel: 400, docHeight: 4000, fixedCount: 2, elements: 40 };

  it('a window that scrolls is a native scroll', () => {
    const v = summarizeScrollProbe({ ...base, scrolledTo: 900, afterWheel: 400, moved: null, movedCount: 0 });
    expect(v.mechanism).toBe('native');
    expect(v.wheelRatio).toBeCloseTo(1, 2);
  });

  it('a window that stays and an element that moves is a virtual scroll', () => {
    const v = summarizeScrollProbe({ ...base, scrolledTo: 0, afterWheel: 0, moved: { what: 'div.content', dy: -300, kind: 'transform' }, movedCount: 3 });
    expect(v.mechanism).toBe('wheel');
    expect(v.wheelRatio).toBeCloseTo(0.75, 2);
    expect(v.evidence.join(' ')).toMatch(/virtual scroll/);
  });

  it('does not read a ratio from a scroll that had barely started', () => {
    const v = summarizeScrollProbe({
      ...base,
      scrolledTo: 0,
      afterWheel: 0,
      moved: { what: 'div.preloader-percent-digit', dy: -15, kind: 'transform' },
      movedCount: 3,
    });
    expect(v.mechanism).toBe('wheel');
    expect(v.wheelRatio).toBeNull();
    expect(v.evidence.join(' ')).toMatch(/too little to read a ratio/);
  });

  it('says unknown only when nothing answered', () => {
    const v = summarizeScrollProbe({ ...base, scrolledTo: 0, afterWheel: 0, moved: null, movedCount: 0 });
    expect(v.mechanism).toBe('unknown');
    expect(v.evidence.join(' ')).toMatch(/could not be read/);
  });
});
