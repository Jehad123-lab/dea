// Site architecture breakdown and online technique research:
// 1. Maps the ordered render & post-processing chain, groups shaders by owner/role, and summarizes DOM-to-WebGL sync,
//    scroll physics, and motion systems from decoded runtime data.
// 2. When custom/minified techniques need external explanation, queries online sources (Codrops, GitHub, Shadertoy, docs)
//    via DEA's web/research module and records source URLs + synthesis notes for building a cleaner, scalable version.

import type { NetworkSummary } from '../see/network.ts';
import { type Passage, type ResearchOptions, research as researchWeb } from '../web/research.ts';
import type { PipelinePass, ProgramSource, ShaderModule } from './generate.ts';
import type { PageLayer } from './pagelayer.ts';

export type PassRole = 'scene' | 'bloom' | 'grade' | 'dom-sync' | 'distortion' | 'antialias' | 'upscale' | 'blur' | 'post';

export interface OrderedPass {
  index: number;
  target: string;
  programs: string[];
  programNames: string[];
  draws: number;
  inputs: string[];
  /** the recorder's words for the target and for each thing the pass reads (targetText / inputTexts of the recorded pass) */
  targetText?: string;
  inputTexts?: string[];
  role: PassRole;
  /** the app class that owns the pass, when the bundle teardown matched one (Bloom, FinalGrade, ScreenPaint, ...) */
  owner?: string | null;
  /** the teardown GLSL source the pass's program runs, when the fingerprint matched one (ScreenPaint's fragSn, Smaa's smaaWeightsFrag) */
  shader?: string;
  /** why this role, in words a reader can check */
  reason?: string;
  /** verified: a recorded pass signal or the owning class says so; inferred: a name or a shape suggests it */
  confidence?: 'verified' | 'inferred';
}

export interface ShaderGroup {
  owner: string;
  role: PassRole;
  fullscreen: boolean;
  points: boolean;
  uniforms: string[];
  drivers: string[];
  samplers: string[];
}

export interface ScrollArchitecture {
  mechanism: 'native' | 'wheel' | 'unknown';
  wheelRatio: number | null;
  documentHeight: number | null;
  fixedCount: number;
  movingCount: number;
  staticCount: number;
  hasBackgroundTransitions: boolean;
  /** how it was read: the page layer (every stop) or a scroll probe (one wheel step, in a quick run) */
  evidence?: string[];
}

export interface TechniqueSignal {
  id: string;
  label: string;
  evidence: string;
  query: string;
  passages: Passage[];
}

export interface PassSignals {
  /** the pass reads a target it also writes: a simulation ping-pong (feedback) */
  feedback?: boolean;
  /** the pipeline marks the pass as post-processing (it runs after the scene into a target) */
  post?: boolean;
}

/** What a bundle teardown knows about the site's own classes, for naming a pass after its owner. */
export interface TeardownHint {
  classes?: Array<{ name: string; extends?: string | null; library?: boolean; methods?: string[]; fields?: string[]; start?: number }>;
  /** GLSL sources by owner (HomeBalloons__fragSp, Bloom__highPassFrag, ScreenPaintDistortion__fragS1, ...), with the samplers each declares */
  shaders?: Array<{
    name: string;
    owner?: string | null;
    kind?: string;
    uniforms?: string[];
    /** the file the source was written to under `shaders/` */
    file?: string;
    /** the app classes whose code names this shader's variable (see shaderUsers in the teardown) */
    usedBy?: string[];
    /** the identifiers the shader's own source carries, for matching a recorded program against it */
    tokens?: string[];
  }>;
  /** the library boundaries the teardown found (three.js spans), so a class inside one is never taken for the site's own */
  libraries?: Array<{ name: string; start: number; bytes: number }>;
}

/**
 * What one recorded pass says about itself, kept apart by where each fact came from so a match can name the fact it used.
 * A program's constructor name (`RawShaderMaterial`) says nothing about ownership; its sampler, uniform and #define names
 * (`u_areaTexture`, `SMAA_MAX_SEARCH_STEPS`) and the texture files it reads (`smaa-area.png`) say everything.
 */
export interface PassEvidence {
  /** the program names the recorder saw (RawShaderMaterial, ShaderMaterial) */
  programNames?: string[];
  /** the sampler, uniform and #define names the pass's GLSL declares */
  declared?: string[];
  /** the textures and targets the pass reads, in the recorder's words ("t82 (160×560 RGBA8 smaa-area.png)") */
  reads?: string[];
}

/**
 * three.js's own classes. Their names turn up in program names (`RawShaderMaterial`, `ShaderMaterial`) and in material
 * code of every three site, so they must never be taken for the site's own class that owns a pass.
 */
const THREE_BASE_CLASSES = new Set([
  'Object3D',
  'EventDispatcher',
  'Material',
  'ShaderMaterial',
  'RawShaderMaterial',
  'MeshBasicMaterial',
  'MeshStandardMaterial',
  'MeshPhysicalMaterial',
  'MeshNormalMaterial',
  'MeshDepthMaterial',
  'MeshPhongMaterial',
  'MeshLambertMaterial',
  'MeshMatcapMaterial',
  'MeshToonMaterial',
  'PointsMaterial',
  'LineBasicMaterial',
  'LineDashedMaterial',
  'SpriteMaterial',
  'BufferGeometry',
  'BufferAttribute',
  'InstancedBufferAttribute',
  'Mesh',
  'InstancedMesh',
  'SkinnedMesh',
  'Points',
  'Line',
  'LineSegments',
  'Sprite',
  'Group',
  'Scene',
  'Camera',
  'PerspectiveCamera',
  'OrthographicCamera',
  'WebGLRenderer',
  'WebGLProgram',
  'Texture',
  'DepthTexture',
  'FramebufferTexture',
  'Source',
  'DataTexture',
  'VideoTexture',
  'CanvasTexture',
  'CubeTexture',
  'WebGLRenderTarget',
  'Vector2',
  'Vector3',
  'Vector4',
  'Matrix3',
  'Matrix4',
  'Quaternion',
  'Euler',
  'Color',
  'Clock',
  'Box3',
  'Sphere',
  'Raycaster',
  'Layers',
  'BoxGeometry',
  'PlaneGeometry',
  'SphereGeometry',
  'CylinderGeometry',
  'TorusGeometry',
  'IcosahedronGeometry',
  'Loader',
  'FileLoader',
  'TextureLoader',
  'Light',
  'AmbientLight',
  'DirectionalLight',
  'PointLight',
  'SpotLight',
]);

/** camelCase / snake_case text as lowercase words: `u_screenPaintTexture` holds `screen paint texture`, `RawShaderMaterial` holds `raw shader material` */
function wordsOf(text: string): string[] {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** true when `needle` appears as consecutive whole words in `hay` (so a class name is never found in the middle of another word) */
function hasWordRun(hay: string[], needle: string[]): boolean {
  if (!needle.length || needle.length > hay.length) return false;
  for (let i = 0; i + needle.length <= hay.length; i++) {
    let k = 0;
    while (k < needle.length && hay[i + k] === needle[k]) k++;
    if (k === needle.length) return true;
  }
  return false;
}

/** a name with the shader's own prefixes and naming noise taken off (`u_rgbShift` and `rgbShift` are the same knob) */
const bareName = (name: string): string =>
  wordsOf(name)
    .filter((w) => w !== 'u' && w !== 'a' && w !== 's' && w !== 'v')
    .join('');

/** sampler names every pass has, which say nothing about what it is for (`u_texture` must never read as DOM sync) */
const GENERIC_DECLARATIONS =
  /^(texture|tex|texelSize|textureSize|resolution|time|delta|uv|dpr|flipY|opacity|color|aspect|scale|position|projectionMatrix|modelViewMatrix|normalMatrix|pixelRatio|devicePixelRatio)$/i;

/** words too common to name a class by on their own (`ScreenPaint` may claim `paint`, `ScreenView` may not claim `screen`) */
const COMMON_WORDS = new Set([
  'screen',
  'scene',
  'view',
  'main',
  'data',
  'size',
  'value',
  'group',
  'layer',
  'texture',
  'render',
  'pixel',
  'color',
  'world',
  'image',
  'video',
  'post',
  'effect',
  'pass',
  'filter',
  'object',
  'element',
  'page',
  'home',
]);

/** three.js's own class, or a class sitting inside a three.js library span: neither can own a site's pass */
function isThreeInternal(c: { name: string; start?: number }, libraries?: Array<{ name: string; start: number; bytes: number }>): boolean {
  if (THREE_BASE_CLASSES.has(c.name)) return true;
  if (c.start == null || !libraries?.length) return false;
  return libraries.some((l) => l.name === 'three' && (c.start as number) >= l.start && (c.start as number) < l.start + l.bytes);
}

/** a class that extends a post-processing base is a pass even when its name says nothing */
const extendsPostBase = (base?: string | null): boolean => Boolean(base && /post|effect|pass|composer|quad|ufx|filter/i.test(base));

/** The role the pass's own declarations and the textures it reads suggest, with the fact that named it. */
function roleFromEvidence(evidence: PassEvidence): { role: PassRole; reason: string; hit: string } | null {
  for (const name of [...(evidence.declared ?? []), ...(evidence.reads ?? [])]) {
    if (GENERIC_DECLARATIONS.test(bareName(name))) continue;
    const r = roleFromWords(name);
    if (r) return { ...r, hit: name };
  }
  return null;
}

export interface PassClassification {
  role: PassRole;
  confidence: 'verified' | 'inferred';
  reason: string;
  owner: string | null;
}

export interface ArchitectureReport {
  site: string;
  stack: string[];
  postChain: OrderedPass[];
  shaderGroups: ShaderGroup[];
  domSyncDetected: boolean;
  /** why the DOM-to-WebGL answer is what it is: the rectangle uniforms, the Ufx classes, the shared shader chunk */
  domSync: DomSyncEvidence;
  scroll: ScrollArchitecture;
  network: {
    requests: number;
    models: number;
    textures: number;
    fonts: number;
  } | null;
  techniques: TechniqueSignal[];
  synthesisNotes: string[];
}

/**
 * three.js's prefix lines and GLSL's own vocabulary: words every program carries, which say nothing about which shader
 * a program is, so they never count as a shader's fingerprint.
 */
const GLSL_NOISE = new Set(
  `
  uniform varying attribute precision highp mediump lowp const struct return if else for while break continue in out inout
  float int bool void vec2 vec3 vec4 ivec2 ivec3 ivec4 bvec2 bvec3 bvec4 mat2 mat3 mat4 sampler2D samplerCube sampler3D
  sampler2DArray texture texture2D textureCube texture2DLodEXT texture2DProj textureCubeLodEXT texture2DGradEXT
  texture2DLod texture2DProjLodEXT texture2DProjGradEXT textureCubeGradEXT gl_FragColor gl_FragCoord gl_FragDepthEXT
  gl_Position gl_PointSize gl_PointCoord main discard define defineBool include endif ifdef ifndef pragma precision
  pc_fragColor is_webgl2 IS_WEBGL2 GLSLIFY SHADER_TYPE SHADER_NAME RAW_SHADER precisionMatrix modelViewMatrix
  projectionMatrix normalMatrix viewMatrix cameraPosition isOrthographic toneMappingExposure
  `
    .trim()
    .split(/\s+/),
);

/**
 * The identifiers a GLSL source carries that belong to it: long enough to be a name of its own, and not one of the words
 * every shader has (three.js's prefix, GLSL's vocabulary). Two sources that fingerprint alike are the same shader.
 */
export function glslTokens(source: string): string[] {
  const out = new Set<string>();
  for (const m of source.matchAll(/[A-Za-z_][A-Za-z0-9_]{3,}/g)) {
    const word = m[0];
    if (word.length < 4 || GLSL_NOISE.has(word) || GLSL_NOISE.has(word.toLowerCase())) continue;
    out.add(word);
  }
  return [...out];
}

/** A recorded program paired with the teardown shader it runs, and the class the teardown says uses that shader. */
export interface ShaderMatch {
  /** the shader's file under the teardown's `shaders/` (fragSn.frag.glsl) */
  file: string;
  /** the class (or classes) whose code names this shader's variable */
  usedBy: string[];
  /** the class the literal itself sat in, when it sat inside one */
  owner: string | null;
  /** share of the smaller identifier set that the two sources share (0..1) */
  score: number;
  /** how many of the recorded programs fingerprint this shader: more than one means it is an include, not an owner */
  shared: number;
  /** the identifiers both sources carry, for a reason a reader can check */
  common: string[];
}

/**
 * Pair each recorded program with the teardown GLSL it runs, by fingerprint: the identifiers the pass's compiled source
 * carries that belong to it, against the ones each GLSL source the teardown found carries. A source shared by several
 * programs is an include (`FboHelper.fragmentPrefix` is in almost every shader here), so it never names an owner; the
 * one that only this program runs is the shader, and the teardown's `usedBy` (or `owner`) then names the class.
 */
export function matchProgramShaders(programs: Array<{ id: string; source: string }>, hint?: TeardownHint | null): Map<string, ShaderMatch> {
  const out = new Map<string, ShaderMatch>();
  const shaders = (hint?.shaders ?? []).filter((s) => (s.tokens ?? []).length >= 2 && s.kind !== 'chunk');
  if (!programs.length || !shaders.length) return out;
  const sets = new Map(programs.map((p) => [p.id, new Set(glslTokens(p.source))]));
  const shared = new Map<string, number>();
  for (const s of shaders) {
    const need = s.tokens as string[];
    let n = 0;
    for (const set of sets.values()) if (need.filter((t) => set.has(t)).length / need.length >= 0.9) n++;
    shared.set(s.file ?? s.name, n);
  }
  for (const [id, set] of sets) {
    let best: ShaderMatch | null = null;
    for (const s of shaders) {
      const tokens = s.tokens as string[];
      const key = s.file ?? s.name;
      // an include is in several programs: it cannot name the one that owns a pass
      if ((shared.get(key) ?? 0) > 1) continue;
      const common = tokens.filter((t) => set.has(t));
      if (common.length < 2) continue;
      const score = common.length / Math.min(tokens.length, set.size);
      if (score < 0.6) continue;
      const cand: ShaderMatch = {
        file: key,
        usedBy: s.usedBy ?? [],
        owner: s.owner ?? null,
        score,
        shared: shared.get(key) ?? 0,
        common,
      };
      // the closest fingerprint wins; then the more identifiers it proves, then the one a class is known to use
      if (
        !best ||
        cand.score > best.score + 1e-9 ||
        (Math.abs(cand.score - best.score) < 1e-9 &&
          (cand.common.length > best.common.length || (cand.common.length === best.common.length && cand.usedBy.length > best.usedBy.length)))
      )
        best = cand;
    }
    if (best) out.set(id, best);
  }
  return out;
}

/** The class that owns a matched shader: the class that names it, else the class its literal sat in. */
export function ownerOfShaderMatch(m: ShaderMatch | null | undefined, hint?: TeardownHint | null): { name: string; why: string } | null {
  if (!m) return null;
  const known = new Set((hint?.classes ?? []).filter((c) => !c.library).map((c) => c.name));
  const users = m.usedBy.filter((u) => !known.size || known.has(u));
  const name = users[0] ?? (m.owner && (!known.size || known.has(m.owner)) ? m.owner : null);
  if (!name) return null;
  return {
    name,
    why: users.length
      ? `runs \`${m.file}\`, the GLSL the teardown found in its code (${m.common.slice(0, 3).join(', ')})`
      : `runs \`${m.file}\`, the shader the teardown found in ${name} (${m.common.slice(0, 3).join(', ')})`,
  };
}

export interface DomSyncEvidence {
  detected: boolean;
  /** the facts that decided it, in words a reader can check */
  signals: string[];
  /** the passes that place a quad from a DOM rectangle */
  quads: number;
}

/** the uniforms that carry a DOM element's rectangle into GLSL (Lusion's Ufx chunk: u_domXY, u_domWH, u_domPivot, u_domPadding) */
const RECT_UNIFORMS = new Set([
  'u_domxy',
  'u_domwh',
  'u_dompivot',
  'u_dompadding',
  'u_ufxrect',
  'u_ufxxy',
  'u_ufxwh',
  'u_domrect',
  'u_ufxrectxy',
  'u_ufxrectwh',
]);
/**
 * Is this sampler a page texture (the HTML drawn into GLSL before the quad shows it)? The word `ufx` in a sampler name is
 * Lusion's own, so it decides on its own; `dom` must be a word of the name (`u_domTexture`, not `u_dominoes`). `u_texture`
 * and `u_texture0` carry neither word — the old `/dom|text|ufx/` test called every site with a plain texture a DOM-sync
 * site, because `u_texture` contains `text`.
 */
function isPageSampler(name: string): boolean {
  const words = wordsOf(name);
  return words.includes('ufx') || words.includes('dom');
}

/**
 * Is the page's HTML really mirrored by WebGL quads? A sampler named like text or DOM is not evidence: every second site
 * has `u_texture`. The evidence is the rectangle a quad is placed from (`u_domXY` and `u_domWH` together, `u_ufxRect`),
 * the class that does it (`Ufx`, `UfxMesh`, `ScrollDomRange`, `PreUfx`, `PostUfx`), and the shader chunk those classes share.
 */
export function detectDomSync(input: {
  passes: Array<{ index: number; programs: string[]; draws: number; role?: PassRole }>;
  /** each recorded program's compiled GLSL */
  glslOf: Map<string, string>;
  hint?: TeardownHint | null;
  /** sampler names the extracted shader modules declare */
  samplers?: string[];
}): DomSyncEvidence {
  const signals: string[] = [];
  const quadPasses: number[] = [];
  for (const p of input.passes) {
    const src = p.programs.map((id) => input.glslOf.get(id) ?? '').join('\n');
    if (!src) {
      // no GLSL was recorded for this pass, so its own name is all there is; the role reader has already had its say below
      if (p.role === 'dom-sync') {
        quadPasses.push(p.index);
        if (signals.length < 4) signals.push(`pass ${p.index + 1} is a DOM quad by what it is called (${p.programs.join(', ') || 'its program'})`);
      }
      continue;
    }
    const uniformNames = new Set([...src.matchAll(/uniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+([A-Za-z_][\w]*)/g)].map((m) => m[1].toLowerCase()));
    const rect = [...uniformNames].filter((u) => RECT_UNIFORMS.has(u));
    const places =
      (uniformNames.has('u_domxy') && uniformNames.has('u_domwh')) ||
      uniformNames.has('u_ufxrect') ||
      (uniformNames.has('u_ufxxy') && uniformNames.has('u_ufxwh'));
    if (places) {
      quadPasses.push(p.index);
      if (signals.length < 4)
        signals.push(`pass ${p.index + 1} places its quad from a DOM rectangle (${rect.slice(0, 4).join(', ') || 'the u_dom/uniform set'})`);
    } else if (p.role === 'dom-sync' && !quadPasses.includes(p.index)) {
      // the pass was already read as a DOM quad from its own name or owner (`UfxQuad`, `PreUfx`): the same fact, said once
      quadPasses.push(p.index);
      if (signals.length < 4) signals.push(`pass ${p.index + 1} is a DOM quad by what it is called (${p.programs.join(', ') || 'its program'})`);
    }
  }
  const classes = (input.hint?.classes ?? []).filter((c) => !c.library).map((c) => c.name);
  const ufxClasses = classes.filter((c) => /^(Ufx|UfxMesh|UfxTextMesh|PreUfx|PostUfx|ScrollDomRange|DomQuad|DomRange)$/i.test(c));
  if (ufxClasses.length) signals.push(`the bundle has ${ufxClasses.slice(0, 5).join(', ')}`);
  const ufxShader = (input.hint?.shaders ?? []).find(
    (s) => s.kind !== 'chunk' && (s.uniforms ?? []).some((u) => u.toLowerCase() === 'u_domxy') && (s.uniforms ?? []).some((u) => u.toLowerCase() === 'u_domwh'),
  );
  const chunk = (input.hint?.shaders ?? []).find(
    (s) => s.kind === 'chunk' && (s.uniforms ?? []).some((u) => u.toLowerCase() === 'u_domxy') && (s.uniforms ?? []).some((u) => u.toLowerCase() === 'u_domwh'),
  );
  if (ufxShader)
    signals.push(`the shader ${ufxShader.file ?? ufxShader.name} carries u_domXY / u_domWH${chunk ? ` (from the chunk ${chunk.file ?? chunk.name})` : ''}`);
  const domSamplers = (input.samplers ?? []).filter(isPageSampler);
  if (domSamplers.length) signals.push(`a shader samples a page texture (${[...new Set(domSamplers)].slice(0, 3).join(', ')})`);
  // a rectangle a quad is placed from, the Ufx classes plus the shader they share, or a sampler the site named for the page
  // it draws: never a generic texture name, and never a class name on its own
  const detected = quadPasses.length > 0 || (ufxClasses.length > 0 && Boolean(ufxShader || chunk)) || domSamplers.length > 0;
  return { detected, signals, quads: quadPasses.length };
}

/** The role a name suggests, or null: shared by passes, shader owners and teardown class names. */
function roleFromWords(text: string): { role: PassRole; reason: string } | null {
  const s = text.toLowerCase();
  const w = new Set(wordsOf(text));
  const has = (...names: string[]) => names.some((n) => w.has(n));
  if (has('smaa', 'fxaa', 'msaa') || s.includes('antialias') || s.includes('anti-alias'))
    return { role: 'antialias', reason: 'anti-aliasing pass (SMAA/FXAA/MSAA)' };
  if (has('fsr', 'cas') || s.includes('upscal') || s.includes('sharpen') || s.includes('superres'))
    return { role: 'upscale', reason: 'upscaling / sharpening pass (FSR, CAS)' };
  if (has('bloom', 'glow', 'halo', 'luminance', 'threshold')) return { role: 'bloom', reason: 'bloom / glow threshold pass' };
  if (s.includes('preufx') || (has('pre') && has('ufx'))) return { role: 'dom-sync', reason: 'pre-pass that renders the page content into a texture (PreUfx)' };
  if (s.includes('postufx') || has('ufx')) return { role: 'dom-sync', reason: 'the effect applied over the DOM layer (Ufx)' };
  if (s.includes('paint') || has('distort', 'distortion', 'warp', 'fluid', 'ripple', 'velocity', 'trail', 'cursor'))
    return { role: 'distortion', reason: 'screen paint / pointer distortion pass' };
  // whole words only: `AboutHeroFaces` is not a tone map because its name ends in `aces`
  if (has('grade', 'grading', 'lut', 'aces', 'filmic', 'final') || s.includes('tonemap')) return { role: 'grade', reason: 'final grade / tone mapping pass' };
  if (has('blur', 'kawase', 'gaussian', 'bokeh', 'dof', 'mip', 'downsample') || s.includes('downsampl'))
    return { role: 'blur', reason: 'blur / mip chain pass' };
  if (has('quad', 'fullscreen', 'overlay', 'dom', 'page', 'text', 'plane', 'billboard'))
    return { role: 'dom-sync', reason: 'quad pass that carries DOM content into WebGL' };
  return null;
}

/**
 * Classify one pass from everything the run knows: its program names, where it draws, whether it reads its own target,
 * how many draws it makes, and (from the bundle teardown) the app class that owns its shaders. The reason says which of
 * those decided it, so a reader can check the claim instead of trusting the label.
 */
export function classifyPass(input: {
  names: string[];
  target: string;
  draws: number;
  signals?: PassSignals;
  /** owning class names, best first (the teardown's match) */
  owners?: Array<string | null | undefined>;
  /** per-class hints from the teardown: what the class extends and the methods it has */
  ownerInfo?: Record<string, { extends?: string | null } | undefined>;
  /** why each owner owns it, in words a reader can check ("binds u_areaTexture, u_searchTexture") */
  ownerReasons?: Record<string, string | undefined>;
  /** what the pass itself declares and reads, when the owner cannot name it */
  evidence?: PassEvidence;
}): PassClassification {
  const owners = (input.owners ?? []).filter((o): o is string => Boolean(o));
  const owner = owners[0] ?? null;
  const ownerWhy = owner ? input.ownerReasons?.[owner] : null;
  const owned = (reason: string) => (ownerWhy ? `${reason} — it ${ownerWhy}` : reason);
  // 1. a recorded signal beats a name
  if (input.signals?.feedback) return { role: 'post', confidence: 'verified', reason: owned('reads the target it writes (a simulation ping-pong)'), owner };
  // 2. the owner class and its shaders: static code says what the pass is for
  const byOwner = owners.map((o) => roleFromWords(o)).find(Boolean);
  if (byOwner) return { role: byOwner.role, confidence: 'verified', reason: owned(`the class that owns it: ${owner} (${byOwner.reason})`), owner };
  // a class that extends a post-processing base is a pass even when its name says nothing
  const base = owner ? (input.ownerInfo?.[owner]?.extends ?? null) : null;
  if (extendsPostBase(base)) return { role: 'post', confidence: 'inferred', reason: owned(`it extends ${base}, a post-processing base class`), owner };
  // 3. what the pass's own shaders declare and the textures they read (a quad pass only: a mesh pass samples these too)
  const byEvidence = input.draws <= 4 ? roleFromEvidence(input.evidence ?? {}) : null;
  if (byEvidence) return { role: byEvidence.role, confidence: 'inferred', reason: `${byEvidence.reason} — it reads ${byEvidence.hit}`, owner };
  // 4. the program names
  const byName = roleFromWords(input.names.join(' '));
  if (byName) {
    // a quad-shaped name with many draws is a scene pass, not a DOM quad
    if (byName.role === 'dom-sync' && input.draws > 4 && !/ufx|dom|overlay/i.test(input.names.join(' '))) {
      return { role: 'scene', confidence: 'inferred', reason: `${byName.reason}, but ${input.draws} draws: a scene, not a single quad`, owner };
    }
    return { role: byName.role, confidence: 'inferred', reason: byName.reason, owner };
  }
  // 5. the shape of the pass
  if (input.signals?.post && input.draws <= 2)
    return { role: 'post', confidence: 'inferred', reason: 'runs after the scene into a render target with one draw', owner };
  if (input.draws > 2 || input.target !== 'screen')
    return { role: 'scene', confidence: 'inferred', reason: `${input.draws} draw(s) into ${input.target}: a scene pass`, owner };
  return { role: 'post', confidence: 'inferred', reason: 'one draw to the screen at the end of the chain', owner };
}

/** The role alone, for callers that only need the label. */
export function classifyPassRole(names: string[], target: string, draws: number, signals?: PassSignals): PassRole {
  return classifyPass({ names, target, draws, signals }).role;
}

/** A class that owns a pass, with the fact that named it and how strong that fact is. */
export interface OwnerHit {
  name: string;
  /** 4: three or more of the class's own fields are the pass's uniforms; 3: the class name is in the pass's declarations, programs or reads; 1: a shader named after it whose uniforms the pass binds, or one distinctive word of its name */
  strength: number;
  /** the fact, in words a reader can check */
  why: string;
}

/**
 * Pair a pass with the app class that owns it (Bloom, Smaa, ScreenPaint, ScreenPaintDistortion, PreUfx), from what the pass
 * itself proves: the samplers and uniforms its GLSL declares, the texture files it reads, the names of its programs, the
 * fields of the class, and the teardown's own shaders whose uniforms it binds. A class is only a candidate when it can say
 * what a pass is for (its name names a role, or it extends a post-processing base), and three.js's own classes are never
 * candidates, so a `RawShaderMaterial` program name cannot hand every pass to `Material`.
 */
export function matchPassOwnerHits(evidence: string[] | PassEvidence, hint?: TeardownHint | null, draws = 1): OwnerHit[] {
  const ev: PassEvidence = Array.isArray(evidence) ? { programNames: evidence } : evidence;
  const programNames = ev.programNames ?? [];
  const declared = (ev.declared ?? []).filter((n) => !GENERIC_DECLARATIONS.test(bareName(n)));
  const reads = ev.reads ?? [];
  if (!programNames.length && !declared.length && !reads.length) return [];
  const programWords = programNames.flatMap(wordsOf);
  const readWords = reads.flatMap(wordsOf);
  const declaredBare = new Set(declared.map(bareName));
  const hits: OwnerHit[] = [];
  for (const c of hint?.classes ?? []) {
    if (c.library || c.name.length < 4 || isThreeInternal(c, hint?.libraries)) continue;
    const seq = wordsOf(c.name);
    const byOwner = roleFromWords(c.name);
    if (!byOwner && !extendsPostBase(c.extends)) continue;
    // a pass that draws a scene is the scene's, not a post effect's
    if (byOwner && draws > 3) continue;
    let strength = 0;
    let why = '';
    const declaredHit = declared.filter((n) => hasWordRun(wordsOf(n), seq));
    if (declaredHit.length) {
      strength = 3;
      why = `binds ${declaredHit.slice(0, 4).join(', ')}`;
    } else if (hasWordRun(programWords, seq)) {
      strength = 3;
      why = `runs the program ${programNames.find((n) => hasWordRun(wordsOf(n), seq))}`;
    } else if (hasWordRun(readWords, seq)) {
      strength = 3;
      why = `reads ${reads.find((t) => hasWordRun(wordsOf(t), seq))}`;
    }
    // the class's own knobs as the pass's uniforms: ScreenPaintDistortion keeps amount, rgbShift, multiplier, colorMultiplier, shade
    const fieldHit = (c.fields ?? []).filter((f) => f.length >= 5 && declaredBare.has(bareName(f)));
    if (fieldHit.length >= 3) {
      strength = 4;
      why = `sets ${fieldHit.slice(0, 5).join(', ')}, its own fields`;
    }
    if (!strength) {
      // a teardown shader named after the class, whose uniforms this pass binds: the pass runs that shader
      for (const s of hint?.shaders ?? []) {
        const bound = (s.uniforms ?? []).filter((u) => declaredBare.has(bareName(u)));
        if (!bound.length || !hasWordRun(wordsOf(s.name), seq)) continue;
        strength = 1;
        why = `runs \`${s.name}\`, a shader named after it (binds ${bound.slice(0, 3).join(', ')})`;
        break;
      }
    }
    if (!strength && seq.length > 1) {
      // one distinctive word of the name is enough for the weakest evidence (u_lowPaintTexture ⇒ ScreenPaint)
      const word = declared.find((n) => wordsOf(n).some((w) => w.length >= 5 && !COMMON_WORDS.has(w) && seq.includes(w)));
      if (word) {
        strength = 1;
        why = `binds ${word}`;
      }
    }
    if (strength) hits.push({ name: c.name, strength, why });
  }
  // strongest fact first, then the longest name (`ScreenPaintDistortion` is a better owner than `Paint`)
  return hits.sort((a, b) => b.strength - a.strength || b.name.length - a.name.length || a.name.localeCompare(b.name));
}

/** The owning class names alone, best first. */
export function matchPassOwners(evidence: string[] | PassEvidence, hint?: TeardownHint | null, draws = 1): string[] {
  return matchPassOwnerHits(evidence, hint, draws).map((h) => h.name);
}

/** The sampler, uniform and #define names one program's GLSL declares, minus the ones every shader has. */
function declarationsIn(source: string): string[] {
  const names = new Set<string>();
  for (const m of source.matchAll(/uniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+([A-Za-z_][\w]*)/g)) names.add(m[1]);
  for (const m of source.matchAll(/#define\s+([A-Za-z_][A-Za-z0-9_]*)/g)) names.add(m[1]);
  // three.js's own prefix lines and the recorder's program header are not the site's doing
  for (const n of [...names])
    if (/^(gl_|pc_|texture(2D|Cube)|SHADER_(TYPE|NAME|INFO)|IS_WEBGL2|GLSLIFY|attribute|varying|HIGH_PRECISION|webgl)/i.test(n)) names.delete(n);
  return [...names];
}

/** What one recorded pass proves about itself: its programs' names, what their GLSL declares, and the textures it reads. */
function passEvidenceOf(p: PipelinePass, glslOf: Map<string, string>): PassEvidence {
  const source = p.programs.map((id) => glslOf.get(id) ?? '').join('\n');
  return {
    programNames: p.programNames,
    declared: source ? declarationsIn(source) : [],
    reads: p.inputTexts ?? p.inputs,
  };
}

/** the pixel size in the recorder's words for a target or a texture ("t81 (1440×900 RGBA8)") */
function sizeOfText(text: string | undefined): [number, number] | null {
  const m = /(\d+)\s*[×x]\s*(\d+)/.exec(text ?? '');
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/**
 * A run of consecutive passes that never upscales — each writes a target no bigger than the image it reads — and takes the
 * picture down to half its width or less is a downscale chain (the mip pyramid behind a bloom or a blur). The sizes are
 * recorded facts, so the role improves from a bare `post` without naming a guess. Only passes whose role is still a shape
 * guess are touched, and an owned pass keeps its owner's role.
 */
function markDownscaleChains(chain: OrderedPass[]): void {
  const outSize = chain.map((p) => sizeOfText(p.targetText ?? p.target));
  const inSize = chain.map((p) => {
    const sizes = (p.inputTexts ?? []).map(sizeOfText).filter((s): s is [number, number] => Boolean(s));
    // the biggest thing it reads is the picture it works on
    return sizes.sort((a, b) => b[0] * b[1] - a[0] * a[1])[0] ?? null;
  });
  const descends = chain.map((p, i) => {
    const from = inSize[i];
    const to = outSize[i];
    if (!from || !to || p.target === 'screen') return false;
    return to[0] <= from[0] && to[1] <= from[1];
  });
  for (let i = 0; i < chain.length; i++) {
    if (!descends[i]) continue;
    let end = i;
    while (end + 1 < chain.length && descends[end + 1]) end++;
    const run = end - i + 1;
    const widest = Math.max(
      ...inSize
        .slice(i, end + 1)
        .filter((s): s is [number, number] => Boolean(s))
        .map((s) => s[0]),
    );
    const narrowest = Math.min(
      ...outSize
        .slice(i, end + 1)
        .filter((s): s is [number, number] => Boolean(s))
        .map((s) => s[0]),
    );
    if (run >= 3 && narrowest <= widest * 0.5) {
      // the chain proper starts at the first pass that is actually smaller than the frame it came from
      let start = i;
      while (start < end && (outSize[start]?.[0] ?? widest) > widest * 0.8) start++;
      const marked = end - start + 1;
      const to = Math.min(
        ...outSize
          .slice(start, end + 1)
          .filter((s): s is [number, number] => Boolean(s))
          .map((s) => s[0]),
      );
      for (let k = start; k <= end; k++) {
        const p = chain[k];
        if (p.owner || p.confidence === 'verified') continue;
        p.role = 'blur';
        p.confidence = 'inferred';
        p.reason = `one of ${marked} consecutive passes that never upscale, ${widest}px → ${to}px: a mip / blur pyramid`;
      }
    }
    i = end;
  }
}

export function analyzeArchitecture(input: {
  site: string;
  stack?: string[];
  passes?: PipelinePass[];
  programs?: ProgramSource[];
  mods?: ShaderModule[];
  pageLayer?: PageLayer | null;
  network?: NetworkSummary | null;
  /** static class/shader inventory from the bundle teardown, so a pass is named after the code that builds it */
  teardown?: TeardownHint | null;
  /** a scroll reading taken when the page layer is absent (a --quick run probes the scroll instead of reading every stop) */
  scroll?: (ScrollArchitecture & { evidence?: string[] }) | null;
}): ArchitectureReport {
  const passes = input.passes ?? [];
  const mods = input.mods ?? [];
  const stack = [...new Set((input.stack ?? []).filter(Boolean))];
  const hint = input.teardown ?? null;
  const ownerInfo: Record<string, { extends?: string | null } | undefined> = {};
  for (const c of hint?.classes ?? []) ownerInfo[c.name] = { extends: c.extends ?? null };
  // each pass's own GLSL, so a sampler or uniform name it declares is evidence of what it does
  const glslOf = new Map<string, string>((input.programs ?? []).map((p) => [p.id, p.shaders.join('\n')]));
  // which of the teardown's GLSL sources each recorded program runs: the strongest fact a pass carries about its owner
  const shaderOf = matchProgramShaders(
    (input.programs ?? []).map((p) => ({ id: p.id, source: p.shaders.join('\n') })),
    hint,
  );

  const postChain: OrderedPass[] = passes.map((p) => {
    // a pass that reads a target it also wrote is a simulation (ping-pong), and that is a recorded fact
    const feedback = p.inputs.includes(p.target);
    const evidence = passEvidenceOf(p, glslOf);
    const hits = matchPassOwnerHits(evidence, hint, p.draws);
    // the shader a program runs, and the class that uses it: named first, because a GLSL fingerprint is not a guess
    const shaderHits: OwnerHit[] = [];
    let shaderFile: string | undefined;
    for (const id of p.programs) {
      const m = shaderOf.get(id);
      const who = ownerOfShaderMatch(m, hint);
      if (m && !shaderFile) shaderFile = m.file;
      if (!who) continue;
      if (hits.some((h) => h.name === who.name)) continue;
      // a pass that draws a scene is the scene's: a post-effect class is not its owner, whatever its program runs
      if (p.draws > 3 && roleFromWords(who.name) && !extendsPostBase(ownerInfo[who.name]?.extends)) continue;
      shaderHits.push({ name: who.name, strength: 5, why: who.why });
    }
    const all = [...shaderHits, ...hits];
    const cls = classifyPass({
      names: p.programNames,
      target: p.target,
      draws: p.draws,
      signals: { feedback, post: p.target !== 'screen' },
      owners: all.map((h) => h.name),
      ownerReasons: Object.fromEntries(all.map((h) => [h.name, h.why])),
      ownerInfo,
      evidence,
    });
    return { ...p, role: cls.role, owner: cls.owner, reason: cls.reason, confidence: cls.confidence, ...(shaderFile ? { shader: shaderFile } : {}) };
  });

  markDownscaleChains(postChain);

  const shaderGroups: ShaderGroup[] = mods.map((m) => {
    const cls = classifyPass({
      names: [m.name],
      target: m.fullscreen ? 'screen' : 'rt',
      draws: 1,
      owners: matchPassOwners([m.name, m.file ?? ''], hint),
      ownerInfo,
    });
    return {
      owner: m.name,
      role: cls.role,
      fullscreen: m.fullscreen,
      points: m.points,
      uniforms: m.uniforms.map((u) => u.name),
      drivers: [...new Set(m.uniforms.map((u) => (u.driver ? String(u.driver.kind) : '')).filter(Boolean))],
      samplers: m.textures.map((t) => t.sampler),
    };
  });

  const domSync = detectDomSync({
    passes: postChain,
    glslOf,
    hint,
    samplers: shaderGroups.flatMap((g) => g.samplers),
  });
  const domSyncDetected = domSync.detected;

  const pl = input.pageLayer ?? null;
  const scroll: ScrollArchitecture = input.scroll
    ? { ...input.scroll }
    : {
        mechanism: pl ? pl.mechanism : 'unknown',
        wheelRatio: pl?.wheelRatio ?? null,
        documentHeight: pl?.documentHeight ?? null,
        fixedCount: pl?.counts.fixed ?? 0,
        movingCount: pl?.counts.moving ?? 0,
        staticCount: pl?.counts.static ?? 0,
        hasBackgroundTransitions: (pl?.backgrounds.length ?? 0) > 1,
      };

  const techniques: TechniqueSignal[] = [];
  if (postChain.length >= 3) {
    const chainSummary = postChain
      .slice(0, 8)
      .map((p) => `${p.programNames[0] ?? p.role} (${p.role})`)
      .join(' → ');
    techniques.push({
      id: 'post-chain',
      label: 'Ordered WebGL post-processing pipeline',
      evidence: `${postChain.length} passes detected: ${chainSummary}`,
      query: 'three.js custom postprocessing EffectComposer multi pass bloom tone mapping SMAA',
      passages: [],
    });
  }
  if (domSyncDetected) {
    techniques.push({
      id: 'dom-webgl-sync',
      label: 'DOM-to-WebGL quad synchronization',
      evidence: domSync.signals.join('; ') || 'quads placed from DOM rectangles',
      query: 'sync DOM elements with WebGL Three.js quads scroll shader Codrops',
      passages: [],
    });
  }
  if (scroll.mechanism === 'wheel' || (scroll.wheelRatio !== null && Math.abs(scroll.wheelRatio - 1) > 0.1)) {
    techniques.push({
      id: 'virtual-scroll',
      label: 'Virtual / damped scroll physics',
      evidence: `mechanism=${scroll.mechanism}, wheelRatio=${scroll.wheelRatio ?? 'n/a'}, moving=${scroll.movingCount}`,
      query: 'Lenis smooth scroll React Three Fiber useScroll motion/react architecture',
      passages: [],
    });
  }
  if (shaderGroups.some((g) => g.points)) {
    techniques.push({
      id: 'gpu-particles',
      label: 'GPU particle / point-cloud simulation',
      evidence: `Point-cloud shader(s): ${shaderGroups
        .filter((g) => g.points)
        .map((g) => g.owner)
        .join(', ')}`,
      query: 'Three.js FBO GPGPU particles ping pong render target tutorial',
      passages: [],
    });
  }
  if (shaderGroups.some((g) => g.role === 'distortion')) {
    techniques.push({
      id: 'screen-distortion',
      label: 'Pointer / fluid screen distortion pass',
      evidence: `Distortion shader(s): ${shaderGroups
        .filter((g) => g.role === 'distortion')
        .map((g) => g.owner)
        .join(', ')}`,
      query: 'WebGL screen paint fluid velocity pointer distortion shader Three.js',
      passages: [],
    });
  }

  const synthesisNotes: string[] = [];
  if (scroll.mechanism === 'wheel' || scroll.movingCount > 0) {
    synthesisNotes.push('Use Lenis for smooth wheel damping paired with motion/react useScroll + useTransform instead of fixed-pixel absolute positioning.');
  }
  if (postChain.length > 0) {
    synthesisNotes.push(
      `Preserve pass order (${postChain
        .slice(0, 6)
        .map((p) => p.role)
        .join(' → ')}) in modular R3F / Three.js render targets.`,
    );
  }
  if (domSyncDetected) {
    synthesisNotes.push(
      'Keep text/layout semantic in React/Next.js HTML for accessibility and responsiveness, and bind WebGL planes via ResizeObserver/getBoundingClientRect.',
    );
  }

  return {
    site: input.site,
    stack,
    postChain,
    shaderGroups,
    domSyncDetected,
    domSync,
    scroll,
    network: input.network
      ? {
          requests: input.network.requests,
          models: input.network.models.length,
          textures: input.network.byKind.texture?.count ?? 0,
          fonts: input.network.fonts.length,
        }
      : null,
    techniques,
    synthesisNotes,
  };
}

/**
 * Enrich an ArchitectureReport by searching online for how each detected technique is built.
 * Returns a new report with top passages attached to each technique.
 */
export async function researchArchitecture(
  report: ArchitectureReport,
  options: Omit<ResearchOptions, 'urls'> & { maxTechniques?: number } = {},
): Promise<ArchitectureReport> {
  const limit = options.maxTechniques ?? 3;
  const enriched: TechniqueSignal[] = [];
  for (let i = 0; i < report.techniques.length; i++) {
    const t = report.techniques[i];
    if (i >= limit) {
      enriched.push(t);
      continue;
    }
    try {
      const res = await researchWeb(t.query, {
        ...options,
        pages: options.pages ?? 2,
        passages: options.passages ?? 3,
        timeoutMs: options.timeoutMs ?? 20_000,
      });
      enriched.push({ ...t, passages: res.passages });
    } catch {
      enriched.push(t);
    }
  }
  return { ...report, techniques: enriched };
}

export function renderArchitectureMd(report: ArchitectureReport): string {
  const L: string[] = [
    `# Architecture & Technique Breakdown: ${report.site}`,
    '',
    `- **Stack**: ${report.stack.length ? report.stack.join(', ') : 'none detected'}`,
    `- **DOM-to-WebGL sync**: ${report.domSyncDetected ? 'yes' : 'no'}${report.domSync.signals.length ? ` (${report.domSync.signals.slice(0, 2).join('; ')})` : ''}`,
    `- **Scroll**: ${report.scroll.mechanism}${report.scroll.wheelRatio ? ` (wheelRatio ${report.scroll.wheelRatio})` : ''} · static ${report.scroll.staticCount}, moving ${report.scroll.movingCount}, fixed ${report.scroll.fixedCount}${report.scroll.evidence?.length ? ` · ${report.scroll.evidence.slice(0, 2).join('; ')}` : ''}`,
  ];
  if (report.network) {
    L.push(
      `- **Network**: ${report.network.requests} requests · ${report.network.models} 3D models · ${report.network.textures} textures · ${report.network.fonts} fonts`,
    );
  }
  L.push('', '## Ordered Render & Post-Processing Chain', '');
  if (report.postChain.length === 0) {
    L.push('_No multi-pass render graph recorded._', '');
  } else {
    for (const p of report.postChain.slice(0, 30)) {
      L.push(
        `${p.index + 1}. **${p.role}** → \`${p.target}\` (${p.draws} draw${p.draws === 1 ? '' : 's'}): ${p.programNames.join(', ') || 'program'}${p.owner ? ` — owner \`${p.owner}\`` : ''}${p.shader ? ` running \`${p.shader}\`` : ''}${p.reason ? ` (${p.reason})${p.confidence === 'inferred' ? ' ≈' : ''}` : ''}`,
      );
    }
    L.push('');
  }
  L.push('## Shaders by Owner / Pass', '');
  if (report.shaderGroups.length === 0) {
    L.push('_No custom shader modules extracted._', '');
  } else {
    for (const g of report.shaderGroups) {
      L.push(
        `- **${g.owner}** (${g.role}${g.fullscreen ? ', fullscreen' : ''}${g.points ? ', points' : ''}): drivers=[${g.drivers.join(', ') || 'none'}], samplers=[${g.samplers.join(', ') || 'none'}]`,
      );
    }
    L.push('');
  }
  L.push('## Techniques & Online Research', '');
  if (report.techniques.length === 0) {
    L.push('_No advanced techniques flagged._', '');
  } else {
    for (const t of report.techniques) {
      L.push(`### ${t.label}`, `- **Evidence**: ${t.evidence}`, `- **Search query**: \`${t.query}\``);
      if (t.passages.length) {
        L.push('- **References**:');
        for (const p of t.passages) L.push(`  - [${p.title || p.url}](${p.url}): ${p.text.slice(0, 200).replace(/\s+/g, ' ')}...`);
      }
      L.push('');
    }
  }
  if (report.synthesisNotes.length) {
    L.push('## Scalable Synthesis Notes', '');
    for (const n of report.synthesisNotes) L.push(`- ${n}`);
    L.push('');
  }
  return L.join('\n');
}
