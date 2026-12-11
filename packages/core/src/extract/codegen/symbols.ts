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

/**
 * three.js's *example* modules, by the export name the site's code reads. A three example is not one of three's core exports
 * (`const { SVGLoader } = THREE` is `undefined`), and three publishes it at a stable subpath, so a name from this set is imported
 * from `three/examples/jsm/…` at the kit's revision — the same subpath the kit's own import map already maps.
 *
 * Round 91, and the evidence for each line: lusion.co's `SVGParser` is three's `SVGLoader` inlined and renamed, and one static
 * call survived the rename — `SVGLoader.pointsToStrokeWithBuffers(…)` — to a class the bundle no longer declares. The name is
 * resolved here only when nothing in the bundle declares it (a bundle's own copy is always carried first), so this list can never
 * shadow the site's own code; it only says where a name went when the bundle left it behind. The example subpaths are three's
 * own published layout (`three/examples/jsm/<folder>/<File>.js`), which the kit's import map prefixes already point at.
 */
export const THREE_EXAMPLES: Record<string, string> = {
  SVGLoader: 'three/examples/jsm/loaders/SVGLoader.js',
  OrbitControls: 'three/examples/jsm/controls/OrbitControls.js',
  PointerLockControls: 'three/examples/jsm/controls/PointerLockControls.js',
  DeviceOrientationControls: 'three/examples/jsm/controls/DeviceOrientationControls.js',
  DRACOLoader: 'three/examples/jsm/loaders/DRACOLoader.js',
  GLTFLoader: 'three/examples/jsm/loaders/GLTFLoader.js',
  RGBELoader: 'three/examples/jsm/loaders/RGBELoader.js',
  EffectComposer: 'three/examples/jsm/postprocessing/EffectComposer.js',
  RenderPass: 'three/examples/jsm/postprocessing/RenderPass.js',
  ShaderPass: 'three/examples/jsm/postprocessing/ShaderPass.js',
  UnrealBloomPass: 'three/examples/jsm/postprocessing/UnrealBloomPass.js',
};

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
  // Round 91: the standard globals a decoded class reads that this list was missing. The error constructors are ECMAScript's
  // own (`_classCallCheck` throws `TypeError`, SVGParser catches `SyntaxError`), and the rest are the Web APIs the app's own
  // DOM half reads: `FormData` is the one that refused lusion.co's footer section, and with it the goal section's ranges and
  // every tunnel that reads them. A global is not carried and not stubbed: the browser has it, and that is the whole claim.
  'TypeError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'EvalError',
  'URIError',
  'AggregateError',
  'FormData',
  'Headers',
  'Request',
  'Response',
  'XMLHttpRequest',
  'MutationObserver',
  'structuredClone',
  // the window's own objects a router and a section read by name (`history.pushState`, `location.href`, `screen.width`)
  'history',
  'location',
  'screen',
  'globalThis',
  'EventTarget',
  'Event',
]);

export interface BundleIndex {
  /** every top-level declaration a module may carry, by the name it binds */
  decls: Map<string, DecodedDecl>;
  /** the classes the bundle declares, by name (app and library alike) */
  classDecls: Map<string, DecodedDecl>;
  /** names declared inside a `three` library span: three.js's own API, imported rather than copied */
  three: Set<string>;
  /**
   * names declared inside another library span (gsap, splittype, vimeo, …), with the library the teardown's span names. These
   * *are* carried — see `indexBundle` — but the report says which declaration came from which library, so a reader can tell the
   * site's own code from the code the site shipped beside it.
   */
  libraries: Map<string, string>;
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
 *
 * Round 91: what a library span means. A `three` span is the renderer library, and a name inside it is three's own API —
 * imported by name at the kit's revision, never copied out of the bundle (400 KB of it, and the kit already pins the same
 * library). Another library's span (`splittype`, `vimeo`, `normalizeWheel`, `dayjs`, `fflate`) is a statement about where the
 * code came from, not about whether the bundle can carry it: the bundle *contains* that declaration, and its helpers sit in the
 * app region beside it, so the site's own copy of `SplitType` is carried like any other decoded declaration — the exact bytes
 * the site shipped, at the version it shipped, with no CDN and no import map. A library declaration whose own closure cannot
 * resolve is still refused by name like any other; nothing is stubbed and nothing is guessed.
 */
export function indexBundle(bundle: DecodedBundle): BundleIndex {
  const decls = new Map<string, DecodedDecl>();
  const classDecls = new Map<string, DecodedDecl>();
  const three = new Set<string>(THREE_EXPORTS);
  const libraries = new Map<string, string>();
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
      // another library's own code (splittype, vimeo, …): carried from the bundle's own bytes, and marked with the span it sits
      // in so the report can name the library it came from
      if (span) libraries.set(name, span);
      const decl: DecodedDecl = { name, file, code: clip, start, end, kind, methods, ...(span ? { library: span } : {}) };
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

/**
 * The site's own presence test for a name nothing in the bundle declares — or null when the code never tests for it.
 *
 * Round 91: a bundled library asks the environment first. The vimeo player the bundle carries reads `window.jQuery && e instanceof
 * jQuery`, `typeof setImmediate < "u" ? setImmediate : setTimeout`, `"XDomainRequest" in window ? new XDomainRequest : …`, and
 * its own polyfill picks a global with `typeof global < "u" ? global : …`. None of those names is a symbol the bundle is
 * missing: they are the browser's own optional APIs, and the code that reads them tests for them first. A name with such a test
 * is bound to `undefined` — exactly the value an absent global has — with the test quoted as the evidence, so the branch that
 * would have used it throws the way it would in the browser and the audit trail says why. A name with no such test stays
 * unresolved: nothing is stubbed on a guess.
 */
export function probeEvidence(node: any, name: string): string | null {
  let found: string | null = null;
  const walk = (n: any) => {
    if (found || !n || typeof n !== 'object') return;
    if (Array.isArray(n)) {
      for (const c of n) walk(c);
      return;
    }
    if (n.type === 'UnaryExpression' && n.operator === 'typeof' && n.argument?.type === 'Identifier' && n.argument.name === name) {
      found = `typeof ${name}`;
      return;
    }
    if (
      n.type === 'BinaryExpression' &&
      n.operator === 'in' &&
      n.left?.type === 'StringLiteral' &&
      n.left.value === name &&
      n.right?.type === 'Identifier' &&
      ['window', 'self', 'globalThis'].includes(n.right.name)
    ) {
      found = `"${name}" in ${n.right.name}`;
      return;
    }
    if (
      (n.type === 'MemberExpression' || n.type === 'OptionalMemberExpression') &&
      !n.computed &&
      n.object?.type === 'Identifier' &&
      ['window', 'self', 'globalThis'].includes(n.object.name) &&
      n.property?.type === 'Identifier' &&
      n.property.name === name
    ) {
      found = `${n.object.name}.${name}`;
      return;
    }
    for (const k of Object.keys(n)) {
      if (['type', 'start', 'end', 'loc', 'range', 'leadingComments', 'trailingComments', 'innerComments', 'extra'].includes(k)) continue;
      walk(n[k]);
    }
  };
  walk(node);
  return found;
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
  // `Object.hasOwn`, not a bare lookup: `BUS_ADAPTERS['toString']` would otherwise answer with `Object.prototype.toString` and
  // a class that reads a name like `toString`/`valueOf`/`constructor` would be bound to a bus field the kit never measures
  const adapter = Object.hasOwn(BUS_ADAPTERS, name) ? BUS_ADAPTERS[name] : null;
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
  // a three.js example module (SVGLoader, EffectComposer, …): imported from three's own subpath, and only after the bundle's own
  // copy has been ruled out, so the site's own code always wins over the library's. `Object.hasOwn` again: `THREE_EXAMPLES['toString']`
  // would otherwise answer with `Object.prototype.toString` and resolve a name nothing declares.
  const example = Object.hasOwn(THREE_EXAMPLES, name) ? THREE_EXAMPLES[name] : null;
  if (example) return { kind: 'three-example', name, from: example };
  return { kind: 'unresolved' };
}
