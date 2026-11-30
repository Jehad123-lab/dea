// Static bundle teardown: the five passes of a client-side reverse engineering study, done on the bytes DEA already
// downloaded (handbook 11/12 of the Lusion study, re-implemented so it needs no browser):
//   1. find the library boundaries (three, fflate, splittype, gsap, lenis, normalizeWheel, EXRLoader, dayjs, vimeo)
//   2. split the app code at every top-level class / function into numbered module files
//   3. inventory every class (parent, fields, methods with parameters and byte size)
//   4. pull out every GLSL string, named after the class property or variable it is assigned to
//   5. write the indexes (modules/INDEX.tsv, shaders/INDEX.tsv) so a quote can be traced back to a byte offset
// Everything here is a pure function over source text plus one writer that drops the result on disk.

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from '@babel/parser';

/** A library the bundle carries, in bundle order. */
export interface LibrarySpan {
  /** short name: three, fflate, splittype, gsap, lenis, normalizeWheel, EXRLoader, dayjs, vimeo */
  name: string;
  /** the evidence that put this span here (a signature, a license header, a class it declares) */
  evidence: string;
  start: number;
  end: number;
  bytes: number;
}

/** One readable module file cut out of the bundle. */
export interface TeardownModule {
  /** 001_Bloom.js; prelude for the statements before the first class */
  name: string;
  start: number;
  length: number;
  /** app (the site's own code) or library (inside a library span) */
  kind: 'app' | 'library' | 'prelude';
  /** the library this module belongs to, when kind is library */
  library?: string;
  /** the code of the module, header included */
  code: string;
}

export interface InventoryMethod {
  name: string;
  kind: 'constructor' | 'method' | 'get' | 'set' | 'static';
  params: string[];
  bytes: number;
}

export interface InventoryClass {
  name: string;
  extends: string | null;
  start: number;
  bytes: number;
  /** defined inside a library span (three's WebGLRenderer, EXRLoader, ...) */
  library: boolean;
  fields: string[];
  methods: InventoryMethod[];
}

export interface ShaderSource {
  /** Owner.property, Owner.variable or the bare variable name */
  name: string;
  owner: string | null;
  property: string | null;
  kind: 'vert' | 'frag' | 'chunk';
  start: number;
  length: number;
  uniforms: string[];
  /** the app classes whose code names this shader's variable (`ScreenPaint` passes `frag$n` as its fragmentShader): the class that uses the shader, even when the literal sits in another module */
  usedBy: string[];
  file: string;
  code: string;
}

export interface BundleTeardown {
  /** bytes of the bundle this teardown read */
  bytes: number;
  /** where the site's own code starts (after the libraries at the top of the bundle) */
  appStart: number;
  libraries: LibrarySpan[];
  modules: TeardownModule[];
  classes: InventoryClass[];
  shaders: ShaderSource[];
  /** modules/INDEX.tsv: name, start, length */
  modulesIndex: string;
  /** shaders/INDEX.tsv: file, start, length, owner, kind, uniforms, usedBy */
  shadersIndex: string;
  /** class_inventory.txt, in the handbook's reading order (bundle order) */
  inventoryText: string;
  warnings: string[];
  ms: number;
}

interface AstNode {
  type: string;
  start: number;
  end: number;
  [key: string]: any;
}

export interface TeardownOptions {
  /** name of the file the bytes came from, for the module headers */
  label?: string;
  /** parse only this many bytes (a hostile bundle) */
  maxBytes?: number;
  /** skip shader extraction */
  shaders?: boolean;
  /** stop after this many modules (default 400) */
  maxModules?: number;
  /** stop after this many shaders (default 400) */
  maxShaders?: number;
  /** the code before this byte is library code even when no signature matched (a caller that knows the boundary) */
  appStart?: number;
}

/** A signature that names a library from inside its own bytes. */
interface LibSignature {
  name: string;
  /** identifiers a bundle of this library defines (a match on a declaration is strong) */
  declares?: RegExp;
  /** strings only this library carries */
  markers: RegExp[];
  /** how many markers a whole statement needs before it is that library's code (default 2) */
  need?: number;
}

export const LIBRARY_SIGNATURES: LibSignature[] = [
  {
    name: 'three',
    declares:
      /^(WebGLRenderer|WebGLProgram|ShaderMaterial|BufferGeometry|BoxGeometry|MeshPhysicalMaterial|PerspectiveCamera|Scene|Object3D|Texture|Vector3|Matrix4|REVISION|EXRLoader)$/,
    markers: [/REVISION\s*[:=]\s*["']1\d{2}/, /\bWebGLRenderer\b/, /\bShaderMaterial\b/, /\bBufferGeometry\b/, /\bMeshPhysicalMaterial\b/],
  },
  {
    name: 'fflate',
    declares: /^(unzlibSync|unzipSync|inflateSync|deflateSync|Inflate|Deflate|Zip)$/,
    markers: [/\bunzlibSync\b/, /\bInflate\b[\s\S]{0,4000}\bDeflate\b/, /\bzlibSync\b/],
  },
  { name: 'splittype', declares: /^SplitType$/, markers: [/\bSplitType\b/, /split\s*\(\s*\{[^}]{0,80}types\s*:/] },
  {
    name: 'gsap',
    declares: /^(gsap|TweenLite|TimelineLite|ScrollTrigger|Draggable|MotionPathPlugin)$/,
    markers: [/_gsap\b/, /gsap\.version/, /\bScrollTrigger\b/, /_ptLookup/],
  },
  { name: 'lenis', declares: /^Lenis$/, markers: [/\bLenis\b/, /lenis\.raf/, /smoothWheel/] },
  { name: 'normalizeWheel', declares: /^(normalizeWheel|isEventSupported)$/, markers: [/normalizeWheel/, /PIXEL_STEP\s*=\s*\d+/] },
  { name: 'EXRLoader', declares: /^EXRLoader$/, markers: [/EXRLoader/, /EXRHeader/, /parseEXRHeader/] },
  { name: 'dayjs', declares: /^dayjs$/, markers: [/\bdayjs\b/, /\$locale\b/, /M\]\[D\]/] },
  { name: 'vimeo', declares: /^(Player|VimeoPlayer)$/, markers: [/player\.vimeo\.com/, /\bVimeo\b/, /vimeo\.com\/video/] },
];

/** Classes every three.js build declares; a class with one of these names is three's, not the site's. */
const LIBRARY_CLASS_NAMES = new Set(
  [
    'WebGLRenderer',
    'WebGLProgram',
    'WebGL1Renderer',
    'ShaderMaterial',
    'RawShaderMaterial',
    'MeshPhysicalMaterial',
    'MeshStandardMaterial',
    'BufferGeometry',
    'InstancedBufferGeometry',
    'BoxGeometry',
    'PlaneGeometry',
    'SphereGeometry',
    'PerspectiveCamera',
    'OrthographicCamera',
    'Object3D',
    'Group',
    'Scene',
    'Texture',
    'DataTexture',
    'CompressedTexture',
    'WebGLRenderTarget',
    'Vector2',
    'Vector3',
    'Vector4',
    'Matrix3',
    'Matrix4',
    'Quaternion',
    'Euler',
    'Clock',
    'Raycaster',
    'Loader',
    'FileLoader',
    'TextureLoader',
    'EXRLoader',
    'GLTFLoader',
    'KTX2Loader',
    'CompressedTextureLoader',
    'BufferAttribute',
    'InstancedBufferAttribute',
    'Curve',
    'CatmullRomCurve3',
    'Path',
    'Shape',
    'Frustum',
    'Box3',
    'Sphere',
    'Color',
    'Timer',
    'SplitType',
    'Lenis',
    'Player',
    'TimingSrcConnector',
  ].slice(0, 200),
);

const GLSL_ANY = /(void\s+main|gl_FragColor|gl_Position|uniform\s+\w+|varying\s+\w+|#include|precision\s+\w+p)/;
const GLSL_VERT = /gl_Position/;
const GLSL_FRAG = /gl_FragColor|gl_FragData|pc_fragColor|out\s+vec[34]|discard/;

function lineOf(source: string, at: number): number {
  let n = 1;
  for (let i = 0; i < at && i < source.length; i++) if (source.charCodeAt(i) === 10) n++;
  return n;
}

function declaredNames(node: AstNode): string[] {
  const out: string[] = [];
  if ((node.type === 'ClassDeclaration' || node.type === 'FunctionDeclaration') && node.id?.name) out.push(node.id.name);
  if (node.type === 'VariableDeclaration') {
    for (const d of node.declarations ?? []) {
      if (d.id?.name) out.push(d.id.name);
      else if (d.id?.properties) for (const p of d.id.properties) if (p.value?.name) out.push(p.value.name);
    }
  }
  if (node.type === 'ExportNamedDeclaration' || node.type === 'ExportDefaultDeclaration') {
    const d = node.declaration;
    if (d) out.push(...declaredNames(d));
  }
  return out;
}

/** The license header a bundled library keeps (a `three.js r158` banner, `@license`, `Copyright ... GSAP`). */
function licenseLibrary(text: string): { name: string; evidence: string } | null {
  const head = text.slice(0, 1200);
  const m = /(?:\/\*!?|\/\/)[\s\S]{0,200}(?:three\.js|@license|Copyright)[\s\S]{0,200}/i.exec(head);
  if (!m) return null;
  const h = m[0];
  const known: Array<[RegExp, string]> = [
    [/\bthree(\.js)?\b/i, 'three'],
    [/\bgsap\b|GreenSock/i, 'gsap'],
    [/\blenis\b/i, 'lenis'],
    [/\bfflate\b/i, 'fflate'],
    [/\bsplittype\b|\bsplit-?type\b/i, 'splittype'],
    [/\bdayjs\b/i, 'dayjs'],
    [/\bvimeo\b/i, 'vimeo'],
  ];
  for (const [re, name] of known) if (re.test(h)) return { name, evidence: `license header: ${h.replace(/\s+/g, ' ').trim().slice(0, 120)}` };
  return null;
}

/**
 * Where the bundled libraries sit. A statement is library code when it declares one of the library's own classes or
 * functions, carries the library's license header, or matches enough of its signatures at once. Consecutive
 * statements of the same library merge into one span.
 */
export function detectLibraryBoundaries(source: string, body: AstNode[]): LibrarySpan[] {
  const spans: LibrarySpan[] = [];
  let cur: LibrarySpan | null = null;
  for (const node of body) {
    const text = source.slice(node.start, node.end);
    const names = declaredNames(node);
    let hit: { name: string; evidence: string } | null = null;

    // 1. a declared class/function this library owns
    for (const sig of LIBRARY_SIGNATURES) {
      if (!sig.declares) continue;
      const n = names.find((x) => sig.declares?.test(x));
      if (n) {
        hit = { name: sig.name, evidence: `declares ${n}` };
        break;
      }
    }
    // 2. a license header kept in the bundle
    if (!hit) hit = licenseLibrary(text);
    // 3. enough distinctive signatures in a statement large enough not to be a call site
    if (!hit) {
      for (const sig of LIBRARY_SIGNATURES) {
        const matched = sig.markers.filter((re) => re.test(text));
        const need = sig.need ?? 2;
        if (matched.length >= need && text.length > 500) {
          hit = { name: sig.name, evidence: `${matched.length} signature(s): ${matched.map((r) => String(r).slice(1, 28)).join(', ')}` };
          break;
        }
      }
    }
    // a large statement that is mostly three.js core (many markers) is three even when it declares nothing
    if (!hit && node.end - node.start > 20_000) {
      const three = LIBRARY_SIGNATURES[0].markers.filter((re) => re.test(text)).length;
      if (three >= 4) hit = { name: 'three', evidence: `${three} three.js core signatures in one ${Math.round((node.end - node.start) / 1024)} KB statement` };
    }

    if (hit) {
      const evidence = `${hit.evidence} (line ${lineOf(source, node.start)})`;
      if (cur && cur.name === hit.name && node.start - cur.end < 2)
        cur = { ...(cur as LibrarySpan), end: node.end, bytes: node.end - cur.start, evidence: `${cur.evidence.split('; ')[0]}; ${evidence}` };
      else {
        if (cur) spans.push(cur);
        cur = { name: hit.name, evidence, start: node.start, end: node.end, bytes: node.end - node.start };
      }
      // keep the merged one; push only when a different library starts
      continue;
    }
    if (cur) {
      spans.push(cur);
      cur = null;
    }
  }
  if (cur) spans.push(cur);
  return spans;
}

/** True when the byte position is inside a library span. */
function inSpan(spans: LibrarySpan[], at: number): LibrarySpan | null {
  for (const s of spans) if (at >= s.start && at < s.end) return s;
  return null;
}

/** Walk the AST with the chain of ancestors, for shader naming. */
function walk(node: AstNode, visit: (n: AstNode, ancestors: AstNode[]) => void, ancestors: AstNode[] = []): void {
  visit(node, ancestors);
  const next = [...ancestors, node];
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments' || key === 'innerComments') continue;
    const v = (node as any)[key];
    if (Array.isArray(v)) {
      for (const c of v) if (c && typeof c === 'object' && typeof c.type === 'string') walk(c as AstNode, visit, next);
    } else if (v && typeof v === 'object' && typeof (v as any).type === 'string') walk(v as AstNode, visit, next);
  }
}

const safeName = (s: string) => s.replace(/[^\w.$-]/g, '_').replace(/\$/g, 'S');

function uniformNames(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/uniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(\w+)/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

interface PendingShader {
  name: string;
  owner: string | null;
  property: string | null;
  kind: ShaderSource['kind'];
  start: number;
  code: string;
}

/** The nearest class, and the property/variable the literal is assigned to, from its ancestors. */
function ownerOf(ancestors: AstNode[], source: string): { name: string; owner: string | null; property: string | null } {
  let cls: string | null = null;
  for (const a of ancestors) if ((a.type === 'ClassDeclaration' || a.type === 'ClassExpression') && a.id?.name) cls = a.id.name;
  const withClass = (k: string) => (cls ? `${cls}.${k}` : k);
  const keyName = (k: any): string | null => (k?.name ? k.name : k?.value != null ? String(k.value) : null);
  // nearest first: a local const inside a method is that variable, a class field is Class.field
  for (let i = ancestors.length - 1; i >= 0; i--) {
    const a = ancestors[i];
    if (a.type === 'VariableDeclarator' && a.id?.name) return { name: withClass(a.id.name), owner: cls, property: a.id.name };
    if (a.type === 'AssignmentExpression') {
      const left = a.left;
      const member = left?.type === 'MemberExpression' && left.property ? keyName(left.property) : null;
      const key = member ?? source.slice(left.start, left.end).slice(0, 60);
      return { name: withClass(key), owner: cls, property: key };
    }
    if (a.type === 'ClassProperty' || a.type === 'PropertyDefinition' || a.type === 'ClassPrivateProperty') {
      const k = keyName(a.key);
      if (k) return { name: withClass(k), owner: cls, property: k };
    }
    if (a.type === 'ObjectProperty' || a.type === 'Property') {
      const k = keyName(a.key);
      if (k && !/^\d+$/.test(k)) return { name: withClass(k), owner: cls, property: k };
    }
    if (a.type === 'ClassMethod' || a.type === 'MethodDefinition') {
      const k = keyName(a.key);
      if (k) return { name: withClass(k), owner: cls, property: k };
    }
  }
  return { name: 'anon', owner: null, property: null };
}

/**
 * Tear a shipped bundle apart: library spans, app modules in bundle order, the class/method inventory, and every
 * GLSL source the app carries. Returns text only; `writeTeardown` puts it on disk.
 */
export function teardownBundle(source: string, opts: TeardownOptions = {}): BundleTeardown {
  const t0 = Date.now();
  const warnings: string[] = [];
  const bytes = source.length;
  const maxBytes = opts.maxBytes ?? 4_000_000;
  const text = bytes > maxBytes ? source.slice(0, maxBytes) : source;
  if (text.length < source.length) warnings.push(`read the first ${(maxBytes / 1e6).toFixed(1)} MB of ${(bytes / 1e6).toFixed(1)} MB`);
  const label = opts.label ?? 'bundle';

  let body: AstNode[] = [];
  try {
    const ast = parse(text, {
      sourceType: 'unambiguous',
      errorRecovery: true,
      allowReturnOutsideFunction: true,
      allowAwaitOutsideFunction: true,
      allowSuperOutsideMethod: true,
      allowUndeclaredExports: true,
      plugins: [
        'classProperties',
        'classPrivateProperties',
        'classPrivateMethods',
        'dynamicImport',
        'topLevelAwait',
        'jsx',
        'optionalChaining',
        'nullishCoalescingOperator',
      ],
    }) as unknown as { program: { body: AstNode[] } };
    body = ast.program.body ?? [];
  } catch (e) {
    warnings.push(
      `could not parse: ${String((e as Error).message)
        .split('\n')[0]
        .slice(0, 160)}`,
    );
    return {
      bytes,
      appStart: 0,
      libraries: [],
      modules: [],
      classes: [],
      shaders: [],
      modulesIndex: '',
      shadersIndex: '',
      inventoryText: '',
      warnings,
      ms: Date.now() - t0,
    };
  }

  // ---------- 1. library boundaries
  const libraries = detectLibraryBoundaries(text, body);
  // the site's own code starts after the libraries that open the bundle; a library bundled late (fflate, EXRLoader)
  // does not move it, so modules stay in reading order
  let appStart = opts.appStart ?? 0;
  if (opts.appStart === undefined) {
    // the libraries that open the bundle (a license banner may sit in front of the first one), not one bundled late
    for (const [i, l] of libraries.entries()) {
      if (i === 0 ? l.start <= 3000 : l.start <= appStart + 8) appStart = Math.max(appStart, l.end);
      else break;
    }
  }

  // ---------- 2. modules: a new file at every top-level class / named function of the site's own code
  const maxModules = opts.maxModules ?? 400;
  interface Group {
    name: string;
    start: number;
    end: number;
    kind: TeardownModule['kind'];
    library?: string;
  }
  const groups: Group[] = [];
  let cur: Group | null = null;
  let seq = 1;
  const startGroup = (name: string, at: number, kind: TeardownModule['kind'], library?: string) => {
    if (cur) groups.push(cur);
    // only the site's own code is numbered: the libraries keep their name, so 001 is the first app module
    const label = kind === 'library' ? `lib_${library ?? name}` : `${String(seq++).padStart(3, '0')}_${name}`;
    cur = { name: label, start: at, end: at, kind, library };
  };
  for (const node of body) {
    const span = inSpan(libraries, node.start);
    const isApp = !span && node.start >= appStart;
    if (span) {
      // a bundled library that sits after app code starts its own module group
      if (!cur || cur.kind !== 'library' || cur.library !== span.name) startGroup(`lib_${span.name}`, node.start, 'library', span.name);
    } else if (isApp) {
      let cname: string | null = null;
      if (node.type === 'ClassDeclaration' && node.id?.name) cname = node.id.name;
      else if (node.type === 'FunctionDeclaration' && node.id?.name) cname = node.id.name;
      else if (node.type === 'VariableDeclaration' && node.declarations?.length === 1) {
        const d = node.declarations[0];
        if (d.id?.name && (d.init?.type === 'ClassExpression' || d.init?.type === 'FunctionExpression')) cname = d.id.name;
      }
      if (cname && groups.length + (cur ? 1 : 0) < maxModules) startGroup(cname, node.start, 'app');
    }
    if (!cur) startGroup('prelude', node.start, 'prelude');
    if (cur) cur = { ...(cur as Group), end: node.end };
  }
  if (cur) groups.push(cur);

  const modules: TeardownModule[] = groups
    .filter((g) => g.end > g.start)
    .slice(0, maxModules)
    .map((g) => {
      const library = inSpan(libraries, g.start);
      const kind: TeardownModule['kind'] = library ? 'library' : g.kind === 'app' ? 'app' : 'prelude';
      return {
        name: `${g.name}.js`,
        start: g.start,
        length: g.end - g.start,
        kind,
        ...(library ? { library: library.name } : {}),
        code: `// bytes ${g.start}-${g.end} of ${label} (module ${g.name}, ${kind})\n${text.slice(g.start, g.end)}`,
      };
    });
  const modulesIndex = [
    'name\tstart\tlength\tkind\tlibrary',
    ...modules.map((m) => `${m.name}\t${m.start}\t${m.length}\t${m.kind}${m.library ? `\t${m.library}` : ''}`),
  ].join('\n');

  // ---------- 3. class + method inventory
  const classes: InventoryClass[] = [];
  const seenClass = new Set<string>();
  walk({ type: 'File', start: 0, end: text.length, program: { type: 'Program', start: 0, end: text.length, body } } as AstNode, (n, anc) => {
    if (n.type !== 'ClassDeclaration' && n.type !== 'ClassExpression') return;
    const name = n.id?.name ?? '(anonymous)';
    const key = `${n.start}:${name}`;
    if (seenClass.has(key)) return;
    seenClass.add(key);
    const span = inSpan(libraries, n.start);
    const library = Boolean(span) || LIBRARY_CLASS_NAMES.has(name);
    const fields: string[] = [];
    const methods: InventoryMethod[] = [];
    for (const m of n.body?.body ?? []) {
      const k = m.key?.name ?? (m.key?.value != null ? String(m.key.value) : '?');
      if (m.type === 'ClassProperty' || m.type === 'PropertyDefinition' || m.type === 'ClassPrivateProperty') {
        const v = m.value ? text.slice(m.value.start, Math.min(m.value.end, m.value.start + 50)).replace(/\s+/g, ' ') : '';
        fields.push(`${m.static ? 'static ' : ''}${k}${v ? ` = ${v}` : ''}`);
      } else if (m.type === 'ClassMethod' || m.type === 'MethodDefinition' || m.type === 'TSDeclareMethod') {
        const params = (m.params ?? []).map((p: AstNode) => text.slice(p.start, p.end).replace(/\s+/g, ''));
        methods.push({
          name: k,
          kind: m.kind === 'constructor' ? 'constructor' : m.static ? 'static' : m.kind === 'get' ? 'get' : m.kind === 'set' ? 'set' : 'method',
          params,
          bytes: m.end - m.start,
        });
        // instance fields written in the constructor (`this.uTime = 0`): a bundled ES2017 class keeps its state here
        if (m.kind === 'constructor' && m.body) {
          const found: string[] = [];
          walk(m.body, (x) => {
            if (x.type !== 'AssignmentExpression') return;
            const left = x.left;
            if (left?.type !== 'MemberExpression' || left.object?.type !== 'ThisExpression' || !left.property?.name || left.computed) return;
            const v = x.right ? text.slice(x.right.start, Math.min(x.right.end, x.right.start + 40)).replace(/\s+/g, ' ') : '';
            found.push(`${left.property.name}${v ? ` = ${v}` : ''}`);
          });
          for (const f of found.slice(0, 60)) if (!fields.some((x) => x.split(' = ')[0] === f.split(' = ')[0])) fields.push(f);
        }
      }
    }
    classes.push({
      name,
      extends: n.superClass ? text.slice(n.superClass.start, n.superClass.end).slice(0, 80) : null,
      start: n.start,
      bytes: n.end - n.start,
      library,
      fields,
      methods,
    });
    void anc;
  });
  classes.sort((a, b) => a.start - b.start);

  // ---------- 4. shaders
  const shaders: ShaderSource[] = [];
  const maxShaders = opts.maxShaders ?? 400;
  if (opts.shaders !== false) {
    const pending: PendingShader[] = [];
    const seen = new Set<number>();
    walk({ type: 'File', start: 0, end: text.length, program: { type: 'Program', start: 0, end: text.length, body } } as AstNode, (n, anc) => {
      if (n.start < appStart || inSpan(libraries, n.start)) return;
      let s: string | null = null;
      if (n.type === 'TemplateLiteral') s = (n.quasis ?? []).map((q: any) => q.value?.cooked ?? q.value?.raw ?? '').join('${...}');
      else if (n.type === 'StringLiteral' && typeof n.value === 'string') s = n.value;
      if (!s || s.length < 60 || !GLSL_ANY.test(s)) return;
      if (seen.has(n.start)) return;
      seen.add(n.start);
      if (pending.length >= maxShaders) return;
      const o = ownerOf(anc, text);
      const kind: ShaderSource['kind'] = GLSL_VERT.test(s) ? 'vert' : GLSL_FRAG.test(s) ? 'frag' : 'chunk';
      pending.push({ name: o.name, owner: o.owner, property: o.property, kind, start: n.start, code: s });
    });
    const used = new Map<string, number>();
    for (const p of pending) {
      const base = `${safeName(p.name) || 'anon'}.${p.kind}.glsl`;
      const n = (used.get(base) ?? 0) + 1;
      used.set(base, n);
      const file = n === 1 ? base : base.replace(/\.glsl$/, `_${n}.glsl`);
      shaders.push({
        name: p.name,
        owner: p.owner,
        property: p.property,
        kind: p.kind,
        start: p.start,
        length: p.code.length,
        uniforms: uniformNames(p.code),
        usedBy: [],
        file,
        code: `// extracted from ${label} at byte ${p.start} (${p.name}, ${p.kind})\n${p.code}`,
      });
    }
    // which class uses each shader: the literal often sits in one module (`frag$n`) and the class that hands it to a
    // material in another (`ScreenPaint`), so the enclosing class of the literal says nothing. The reference does.
    const users = shaderUsers(text, shaders, classes);
    for (const s of shaders) s.usedBy = users.get(s.property ?? s.name) ?? [];
  }
  const shadersIndex = [
    'file\tstart\tlength\towner\tkind\tuniforms\tusedBy',
    ...shaders.map((s) => `${s.file}\t${s.start}\t${s.length}\t${s.owner ?? s.name}\t${s.kind}\t${s.uniforms.join(',')}\t${s.usedBy.join(',')}`),
  ].join('\n');

  // ---------- 5. the inventory text, in the handbook's format
  const inventoryText = classInventoryText(classes);

  return {
    bytes,
    appStart,
    libraries,
    modules,
    classes,
    shaders,
    modulesIndex,
    shadersIndex,
    inventoryText,
    warnings,
    ms: Date.now() - t0,
  };
}

/**
 * The classes that name each shader variable. Every reference to the variable outside the literal itself
 * (`fragmentShader:frag$n`) is looked up against the class spans, and the innermost app class that encloses it is the
 * class that uses the shader. One pass over the text with the names in one alternation, so a 400-shader bundle is read once.
 */
function shaderUsers(
  text: string,
  shaders: Array<{ name: string; property: string | null; start: number; length: number }>,
  classes: InventoryClass[],
): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const props = [...new Set(shaders.map((s) => s.property).filter((p): p is string => Boolean(p && p.length > 2)))];
  // `fragmentShader`, `vertexShader` and the like name a slot, not a shader: a class naming one says nothing
  const skip = new Set(['fragmentShader', 'vertexShader', 'uniforms', 'defines', 'material', 'shader', 'code', 'source']);
  const wanted = props.filter((p) => !skip.has(p));
  if (!wanted.length) return out;
  const spans = classes
    .filter((c) => !c.library)
    .map((c) => ({ name: c.name, from: c.start, to: c.start + c.bytes }))
    .sort((a, b) => a.from - b.from);
  const starts = spans.map((s) => s.from);
  const enclosing = (at: number): string | null => {
    // class spans nest, so the innermost holder is the nearest span that starts at or before the reference and contains it
    let i = starts.length - 1;
    while (i >= 0 && starts[i] > at) i--;
    for (let k = 0; k < 64 && i >= 0; k++, i--) {
      const s = spans[i] as { name: string; from: number; to: number };
      if (at < s.to) return s.name;
    }
    return null;
  };
  // the literal's own bytes hold the variable only in the definition, which is that module's, not a class's use
  const isDefinition = (p: string, at: number) => shaders.some((s) => s.property === p && at >= s.start && at < s.start + s.length);
  const rx = new RegExp(`(?<![\\w$])(${wanted.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w$])`, 'g');
  for (const m of text.matchAll(rx)) {
    const p = m[1] as string;
    const at = m.index ?? 0;
    if (isDefinition(p, at)) continue;
    const cls = enclosing(at);
    if (!cls) continue;
    const list = out.get(p) ?? [];
    if (!list.includes(cls)) list.push(cls);
    out.set(p, list);
  }
  return out;
}

/** `## Name extends Parent  (byte 120, 4000 bytes, third-party)` then fields and `- method(params)  [120b]`. */
export function classInventoryText(classes: InventoryClass[]): string {
  const L: string[] = [];
  for (const c of classes) {
    L.push(`\n## ${c.name}${c.extends ? ` extends ${c.extends}` : ''}  (byte ${c.start}, ${c.bytes} bytes${c.library ? ', third-party' : ''})`);
    if (c.fields.length) L.push(`fields: ${c.fields.join('; ')}`);
    for (const m of c.methods)
      L.push(
        `  - ${m.kind === 'static' ? 'static ' : m.kind === 'get' ? 'get ' : m.kind === 'set' ? 'set ' : ''}${m.name}(${m.params.join(', ')})  [${m.bytes}b]`,
      );
  }
  return `${L.join('\n')}\n`;
}

/** Counts and the biggest methods: the reading guide the teardown gives a rebuild. */
export function teardownSummary(td: BundleTeardown): string {
  const app = td.classes.filter((c) => !c.library);
  const methods = app.reduce((n, c) => n + c.methods.length, 0);
  const biggest = app
    .flatMap((c) => c.methods.map((m) => ({ where: `${c.name}.${m.name}`, bytes: m.bytes })))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 8);
  const L = [
    `modules: ${td.modules.filter((m) => m.kind !== 'library').length} app of ${td.modules.length} (app code starts at byte ${td.appStart})`,
    `libraries: ${td.libraries.length ? td.libraries.map((l) => `${l.name} ${(l.bytes / 1024).toFixed(0)} KB`).join(', ') : 'none recognised'}`,
    `classes: ${app.length} app, ${td.classes.length - app.length} third-party; ${methods} app methods`,
    `shaders: ${td.shaders.length} (${td.shaders.filter((s) => s.kind === 'vert').length} vert, ${td.shaders.filter((s) => s.kind === 'frag').length} frag, ${td.shaders.filter((s) => s.kind === 'chunk').length} chunk)`,
  ];
  if (biggest.length) L.push(`largest methods: ${biggest.map((b) => `${b.where} [${b.bytes}b]`).join(', ')}`);
  return L.join('\n');
}

export interface TeardownFiles {
  dir: string;
  files: string[];
  bytes: number;
  summary: string;
}

/**
 * Write a teardown to `dir`: numbered modules, class_inventory.txt + classes.json, the GLSL sources, the indexes and a
 * README that says what the site's own code looks like.
 */
export async function writeTeardown(dir: string, td: BundleTeardown, opts: { maxModules?: number; maxShaders?: number } = {}): Promise<TeardownFiles> {
  const files: string[] = [];
  let bytes = 0;
  const write = async (rel: string, body: string | Uint8Array) => {
    const full = join(dir, rel);
    await mkdir(join(full, '..'), { recursive: true });
    await writeFile(full, body);
    files.push(rel);
    bytes += typeof body === 'string' ? body.length : body.length;
  };
  await write('modules/INDEX.tsv', `${td.modulesIndex}\n`);
  for (const m of td.modules.slice(0, opts.maxModules ?? 400)) await write(`modules/${m.name}`, m.code);
  await write('libraries.tsv', `name\tstart\tbytes\tevidence\n${td.libraries.map((l) => `${l.name}\t${l.start}\t${l.bytes}\t${l.evidence}`).join('\n')}\n`);
  await write('class_inventory.txt', td.inventoryText);
  await write('classes.json', `${JSON.stringify(td.classes, null, 2)}\n`);
  await write('shaders/INDEX.tsv', `${td.shadersIndex}\n`);
  for (const s of td.shaders.slice(0, opts.maxShaders ?? 400)) await write(`shaders/${s.file}`, s.code);
  await write(
    'teardown.md',
    [
      `# Bundle teardown`,
      '',
      teardownSummary(td),
      '',
      'Reading order: the modules are numbered in bundle order (roughly dependency order), so 001 is the lowest level.',
      'Every module starts with `// bytes start-end`, so a quote traces back to the shipped file.',
      '',
      td.warnings.length ? `Warnings: ${td.warnings.join('; ')}` : '',
    ].join('\n'),
  );
  return { dir, files, bytes, summary: teardownSummary(td) };
}
