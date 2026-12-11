// Phase C: the decoded bundle as the translator reads it — one index of every declaration a module can carry, and the rule
// that decides what a free name is. Everything here comes from the bytes of the site's own bundle (a `dea code` teardown:
// modules/, classes.json, shaders/INDEX.tsv, libraries.tsv), never from a name that merely looks like something.

import { generate } from '@babel/generator';
import { parse } from '@babel/parser';
import type { DecodedDecl, Resolution } from './types.ts';

/** What a `dea code` teardown folder holds, read into memory. */
export interface DecodedBundle {
  site: string;
  /** the three.js revision the bundle carries, when its library span names one */
  threeRev: string | null;
  /**
   * The bundle's own bytes, when the run kept the script file beside the teardown. With them a class is read by its recorded
   * range, so a teardown that stopped writing module files at its cap still has every class the inventory lists.
   */
  source?: string | null;
  modules: Array<{ name: string; start: number; length: number; code: string; kind: string }>;
  classes: Array<{ name: string; extends: string | null; library: boolean; start: number; bytes: number; methods: Array<{ name: string; kind: string }> }>;
  shaders: Array<{ name: string; file: string; owner: string | null; kind: string; uniforms: string[]; usedBy: string[] }>;
  /** the library boundaries: a declaration inside a `three` span is three.js's own name, not the site's */
  libraries: Array<{ name: string; start: number; bytes: number }>;
}

/**
 * The page singletons a kit can supply from its input bus, and the fields of each it can supply. A decoded class that reads
 * anything else on one of them is refused: the value is not evidence the kit holds, and inventing it is what Phase B stopped.
 *
 * The field lists are the bus's own vocabulary (kit/bus.source.ts: pointer x/y/px/py/vx/vy/inside, scroll y/max/progress/
 * wheel, viewport w/h/dpr), plus the two ratios the recording measures. They are named per site vocabulary below, so a read
 * like `input.mouseXY` is `bus.pointer`, and `properties.screenPaintOffsetRatio` is the one ratio the run measured.
 */
export const BUS_ADAPTERS: Record<string, { from: string; fields: string[] }> = {
  input: {
    from: 'bus.pointer',
    fields: [
      'mouseXY',
      'prevMouseXY',
      'mousePixelXY',
      'prevMousePixelXY',
      'mouseDeltaXY',
      'hadMoved',
      'isDown',
      'wasDown',
      'lastScrollYDirection',
      'lastScrollY',
    ],
  },
  scrollManager: {
    from: 'bus.scroll',
    fields: ['scrollPixel', 'scrollViewDelta', 'scrollRatio', 'isVertical', 'scrollRatioDirection'],
  },
  properties: {
    from: 'bus.viewport + the run’s measured constants',
    fields: ['viewportWidth', 'viewportHeight', 'devicePixelRatio', 'screenPaintOffsetRatio', 'useMobileLayout'],
  },
};

/**
 * three.js's public exports, at the revision the bundle declares (three's own `REVISION` constant, read from the bundle). A
 * decoded name in this set is three.js's, imported by name instead of copied out of the bundled library: one mapping per
 * name, no behaviour, and the kit pins the revision its own import map names.
 */
export const THREE_EXPORTS = new Set(
  `
  Vector2 Vector3 Vector4 Color Matrix3 Matrix4 Quaternion Euler Object3D Group Scene Mesh InstancedMesh SkinnedMesh Points Line
  LineSegments LineLoop Sprite BufferGeometry InstancedBufferGeometry BufferAttribute InstancedBufferAttribute InterleavedBuffer
  InterleavedBufferAttribute Float32BufferAttribute Uint16BufferAttribute Uint32BufferAttribute Float16BufferAttribute
  Texture DataTexture VideoTexture CanvasTexture CubeTexture CompressedTexture WebGLRenderTarget WebGLCubeRenderTarget DepthTexture
  PerspectiveCamera OrthographicCamera CubeCamera ArrayCamera Material ShaderMaterial RawShaderMaterial MeshBasicMaterial
  MeshStandardMaterial MeshPhysicalMaterial MeshNormalMaterial MeshDepthMaterial MeshDistanceMaterial MeshLambertMaterial
  MeshPhongMaterial MeshToonMaterial MeshMatcapMaterial PointsMaterial LineBasicMaterial LineDashedMaterial SpriteMaterial
  PlaneGeometry BoxGeometry SphereGeometry CylinderGeometry TorusGeometry IcosahedronGeometry CircleGeometry RingGeometry
  LatheGeometry ExtrudeGeometry ShapeGeometry EdgesGeometry WireframeGeometry Clock Layers Raycaster Box2 Box3 Sphere Plane Line3
  Triangle Frustum Spherical Shape Path Curve CatmullRomCurve3 QuadraticBezierCurve QuadraticBezierCurve3 CubicBezierCurve
  CubicBezierCurve3 LineCurve LineCurve3 SplineCurve ShapePath MathUtils PMREMGenerator AnimationMixer AnimationClip Fog FogExp2
  AmbientLight DirectionalLight PointLight SpotLight HemisphereLight RectAreaLight Light UniformsUtils UniformsLib
  RepeatWrapping ClampToEdgeWrapping MirroredRepeatWrapping LinearFilter NearestFilter LinearMipmapLinearFilter
  LinearMipmapNearestFilter NearestMipmapLinearFilter NearestMipmapNearestFilter UnsignedByteType ByteType ShortType IntType
  UnsignedIntType FloatType HalfFloatType RGBAFormat RGBFormat RedFormat RGFormat AlphaFormat LuminanceFormat LuminanceAlphaFormat
  CustomBlending NormalBlending AdditiveBlending SubtractiveBlending MultiplyBlending NoBlending AddEquation SubtractEquation
  ReverseSubtractEquation MinEquation MaxEquation ZeroFactor OneFactor SrcAlphaFactor OneMinusSrcAlphaFactor DstAlphaFactor
  OneMinusDstAlphaFactor SrcColorFactor OneMinusSrcColorFactor DstColorFactor OneMinusDstColorFactor SrcAlphaSaturateFactor
  DoubleSide FrontSide BackSide DynamicDrawUsage StaticDrawUsage StreamDrawUsage NoColorSpace SRGBColorSpace LinearSRGBColorSpace
  EquirectangularReflectionMapping CubeReflectionMapping TextureLoader CubeTextureLoader FileLoader ImageLoader LoadingManager
  `
    .trim()
    .split(/\s+/),
);

/** Browser globals a decoded method may read without the kit supplying anything. */
const GLOBALS = new Set([
  'Math',
  'Number',
  'String',
  'Boolean',
  'Object',
  'Array',
  'JSON',
  'Date',
  'RegExp',
  'Error',
  'Map',
  'Set',
  'WeakMap',
  'WeakSet',
  'Promise',
  'Symbol',
  'BigInt',
  'Infinity',
  'NaN',
  'undefined',
  'isNaN',
  'isFinite',
  'parseFloat',
  'parseInt',
  'encodeURIComponent',
  'decodeURIComponent',
  'Float32Array',
  'Float64Array',
  'Int32Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'Uint16Array',
  'Uint32Array',
  'Int8Array',
  'Int16Array',
  'ArrayBuffer',
  'DataView',
  'performance',
  'console',
  'window',
  'document',
  'navigator',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'addEventListener',
  'removeEventListener',
  'dispatchEvent',
  'getComputedStyle',
  'matchMedia',
  'devicePixelRatio',
  'innerWidth',
  'innerHeight',
  'Image',
  'URL',
  'URLSearchParams',
  'TextDecoder',
  'TextEncoder',
  'OffscreenCanvas',
  'ImageData',
  'DOMParser',
  'IntersectionObserver',
  'ResizeObserver',
  'CustomEvent',
  'fetch',
  'localStorage',
  'crypto',
  'Blob',
]);

export interface BundleIndex {
  /** every top-level declaration a module may carry, by the name it binds */
  decls: Map<string, DecodedDecl>;
  /** the classes the bundle declares, by name (app and library alike) */
  classDecls: Map<string, DecodedDecl>;
  /** names declared inside a `three` library span: three.js's own API, imported rather than copied */
  three: Set<string>;
  /** names declared inside another library span (gsap, lenis, …): not translated, not guessed */
  libraries: Set<string>;
}

const parseOpts = { sourceType: 'module' as const, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, errorRecovery: true };

function parseCode(code: string): any | null {
  try {
    return parse(code, parseOpts);
  } catch {
    return null;
  }
}

/**
 * Index the decoded modules. A module file is one cut of the bundle at a top-level class or function (plus the statements
 * before the first one), so its top-level statements are the declarations a module can carry.
 */
export function indexBundle(bundle: DecodedBundle): BundleIndex {
  const decls = new Map<string, DecodedDecl>();
  const classDecls = new Map<string, DecodedDecl>();
  const three = new Set<string>(THREE_EXPORTS);
  const libraries = new Set<string>();
  const inSpan = (start: number): string | null => {
    for (const l of bundle.libraries) if (start >= l.start && start < l.start + l.bytes) return l.name;
    return null;
  };
  /** which module cut a bundle offset sits in, for the evidence tag */
  const moduleAt = (start: number): string => {
    for (const m of bundle.modules) if (start >= m.start && start < m.start + m.length) return m.name;
    return bundle.source ? `bundle byte ${start}` : 'bundle';
  };

  /** read one top-level statement, wherever it was found */
  const take = (stmt: any, at: number, code: string) => {
    const start = at + (stmt.start ?? 0);
    const end = at + (stmt.end ?? 0);
    const clip = code.slice(stmt.start ?? 0, stmt.end ?? code.length);
    const file = moduleAt(start);
    const add = (name: string, kind: DecodedDecl['kind'], methods?: string[]) => {
      const span = inSpan(start);
      if (span === 'three') {
        three.add(name);
        return;
      }
      if (span) {
        // another library's own code (gsap, lenis, an editor): never translated, never guessed at
        libraries.add(name);
        return;
      }
      const decl: DecodedDecl = { name, file, code: clip, start, end, kind, methods };
      if (!decls.has(name)) decls.set(name, decl);
      if (kind === 'class' && !classDecls.has(name)) classDecls.set(name, decl);
    };
    if (stmt.type === 'ClassDeclaration' && stmt.id?.name) {
      const methods = (stmt.body?.body ?? []).filter((x: any) => x.key?.name).map((x: any) => x.key.name);
      add(stmt.id.name, 'class', methods);
    } else if (stmt.type === 'FunctionDeclaration' && stmt.id?.name) {
      add(stmt.id.name, 'function');
    } else if (stmt.type === 'VariableDeclaration') {
      for (const d of stmt.declarations ?? []) if (d.id?.type === 'Identifier') add(d.id.name, stmt.kind as DecodedDecl['kind']);
    }
  };

  // the bundle's own bytes when the run kept them: every top-level declaration, whatever the teardown's module cap was
  if (bundle.source) {
    const ast = parseCode(bundle.source);
    if (ast) for (const stmt of ast.program.body) take(stmt, 0, bundle.source);
  }
  // the module cuts: a class or function per file, plus the statements before the first one
  if (!decls.size || !bundle.source) {
    for (const m of bundle.modules) {
      const ast = parseCode(m.code);
      if (!ast) continue;
      for (const stmt of ast.program.body) take(stmt, m.start, m.code);
    }
  }
  return { decls, classDecls, three, libraries };
}

/** The body of a decoded class declaration, parsed. */
export function classNodeOf(decl: DecodedDecl): any | null {
  const ast = parseCode(decl.code);
  return ast?.program?.body?.find((s: any) => s.type === 'ClassDeclaration' && s.id?.name === decl.name) ?? null;
}

/**
 * The AST node of a decoded declaration, narrowed to the one name it binds.
 *
 * A teardown cuts a bundle at top-level statements, and a minified bundle writes many bindings in one statement:
 * `const a=1,b=shaderString,c={…}`. A declaration's `code` is that whole statement, so reading it whole makes any one of the
 * names drag its siblings — which is how one shader string once pulled three's whole shader-chunk table into a module. This is
 * the same statement with only the declarator that binds `decl.name`, so a reader sees exactly what the name reads.
 */
export function declNodeOf(decl: DecodedDecl): any | null {
  const ast = parseCode(decl.code);
  if (!ast) return null;
  for (const s of ast.program.body) {
    if ((s.type === 'ClassDeclaration' || s.type === 'FunctionDeclaration') && s.id?.name === decl.name) return s;
  }
  for (const s of ast.program.body) {
    if (s.type !== 'VariableDeclaration') continue;
    const d = (s.declarations ?? []).find((x: any) => x.id?.type === 'Identifier' && x.id.name === decl.name);
    if (d) return { ...s, declarations: [d] };
  }
  return ast.program.body[0] ?? null;
}

/** the declaration's own source, narrowed to the name it binds (the whole statement for a class or a function) */
export function declCodeOf(decl: DecodedDecl): string {
  if (decl.kind === 'class' || decl.kind === 'function') return decl.code;
  const node = declNodeOf(decl);
  if (!node) return decl.code;
  try {
    return generate(node).code;
  } catch {
    return decl.code;
  }
}

/** The shaders a pass's program runs, by the owner/or usedBy name the teardown recorded. */
export function shadersOfOwner(bundle: DecodedBundle, owner: string): DecodedBundle['shaders'] {
  return bundle.shaders.filter((s) => s.owner === owner || s.usedBy.includes(owner));
}

export interface ResolveContext {
  index: BundleIndex;
  /** the class being translated: its own members are not free names */
  self: { name: string; fields: Set<string> };
  /** the names the class declares for its own uniforms (`u_*` keys in its source) */
  uniforms: Set<string>;
  /**
   * The app's own singletons (`fboHelper`, `browser$1`, `math`, …), by name. A name in here is a reference the layer carries:
   * the module imports it, and the translator never walks into its class (Phase D).
   */
  singletons?: ReadonlyMap<string, { className: string }>;
  /** whether a singleton's own class declares a member — the field behind a read like `properties.postprocessing` */
  memberOf?: (singleton: string, member: string) => boolean;
}

/** What a name means, in the order the evidence is strongest: the class itself, a uniform, the bus, three.js, the bundle. */
export function resolveName(name: string, ctx: ResolveContext): Resolution {
  if (name === ctx.self.name) return { kind: 'self' };
  if (ctx.uniforms.has(name)) return { kind: 'uniform', name };
  const adapter = BUS_ADAPTERS[name];
  if (adapter) return { kind: 'adapter', name, from: adapter.from };
  if (GLOBALS.has(name)) return { kind: 'global', name };
  // three.js's own API first: a name three exports is imported, never copied out of the bundled library, even when the
  // bundle's library-span reader missed the bytes it sits in
  if (ctx.index.three.has(name)) return { kind: 'three', name };
  // the app's own singleton, before the declaration it binds: the layer carries one instance for the whole kit, and copying
  // the `const fboHelper = new FboHelper` into every module would build a second one
  if (ctx.singletons?.has(name)) return { kind: 'singleton', name };
  const decl = ctx.index.decls.get(name);
  if (decl) return { kind: 'decoded', decl };
  // last, and only when nothing outside the class binds the name: a bare identifier is never a field reference in JavaScript
  // (`this.PI2` is the field), so a top-level `let CDN_PATH` wins over a `CDN_PATH` field of the same name — which is exactly
  // how the site's own Settings constructor reads it.
  if (ctx.self.fields.has(name)) return { kind: 'self' };
  return { kind: 'unresolved' };
}
