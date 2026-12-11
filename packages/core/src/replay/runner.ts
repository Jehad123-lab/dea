// The editable-rebuild runner written into every kit that has a recording (rebuild/rebuild.js): builds the recorded
// render graph from pipeline.json as three.js objects. Plain JavaScript; three.js is its only dependency.

import { MATRIX_RUNTIME } from './matrices.ts';
import { SCROLL_RUNTIME } from './scrolltape.ts';
import { TAPE_RUNTIME } from './tape.ts';

export const REBUILD_RUNNER = String.raw`// DEA editable rebuild (three.js). Builds the site's render graph from pipeline.json as three.js objects: one
// RawShaderMaterial per program and draw state (the GLSL is in shaders/, edit it), a BufferGeometry per draw, cameras
// and model matrices as three.js matrices, and a WebGLRenderTarget per framebuffer. The passes run in the site's order.
// Steps marked "gl" are WebGL calls three.js has no word for (uploads during the frame, blits, mipmaps), run as
// recorded. Geometry and texture bytes come from the recording (named "recorded" in pipeline.json): they belong to
// the site's owner unless you made the kit with --own-assets.
//
//   const data = await loadPipeline('/rebuild/');
//   const rb = createRebuild(canvas, data);         // or mountRebuild(element)
//   rb.renderFrames();                              // the recorded frames once (the picture DEA scored)
//   rb.start();                                     // live: the simulation runs on from the recorded moment, clock
//                                                   // uniforms follow real time, cameras and model matrices follow the
//                                                   // matrix time tape, pointer / scroll / window-size uniforms follow live input
//   rb.skipIntro();                                 // Round 87: drop to the recorded moment (a kit with an intro tape plays
//                                                   // the page's own intro first, once DEA's boot gate has cleared)
//   rb.setInput({ x: 0.7, y: 0.4 });                // drive the input yourself (x, y in 0..1, scroll in px, width, height)
//   rb.resize(1280, 720);                           // drawing buffer, screen-sized render targets and camera aspect
//   rb.materials[3].uniforms.uIntensity.value = 2;  // any uniform; blend, depth and side are material properties
//   rb.setPassEnabled(5, false);                    // switch a pass off
//   rb.cameras[0]                                   // the site's camera (matrixWorld / projectionMatrix)

import * as THREE_NS from 'three';
${TAPE_RUNTIME}
${SCROLL_RUNTIME}
${MATRIX_RUNTIME}

export async function loadPipeline(base = './rebuild/') {
  const root = new URL(base, location.href);
  const pipeline = await fetch(new URL('pipeline.json', root)).then((r) => r.json());
  // Round 89 (Phase C): the hero plan beside it, when the run wrote one (a kit without it has no module and plays the tape)
  const hero = await fetch(new URL('hero.json', root)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const files = [];
  for (const m of pipeline.materials) files.push(m.vertex, m.fragment);
  const uniq = [...new Set(files)];
  const [bin, ...texts] = await Promise.all([
    fetch(new URL(pipeline.data, root)).then((r) => r.arrayBuffer()),
    ...uniq.map((f) => fetch(new URL(f, root)).then((r) => r.text())),
  ]);
  const shaders = {};
  uniq.forEach((f, i) => { shaders[f] = texts[i]; });
  // Round 89: where this rebuild folder is, so a hero module is imported from beside rebuild.js (no module URL needed)
  return { pipeline, bin, shaders, hero, root: root.href };
}

const FACTOR = { 0: 200, 1: 201, 768: 202, 769: 203, 770: 204, 771: 205, 772: 206, 773: 207, 774: 208, 775: 209, 776: 210, 32769: 211, 32770: 212, 32771: 213, 32772: 214 };
const EQUATION = { 32774: 100, 32778: 101, 32779: 102, 32775: 103, 32776: 104 };
const DEPTH = { 512: 0, 519: 1, 513: 2, 515: 3, 514: 4, 518: 5, 516: 6, 517: 7 };
const TYPED = { 5126: Float32Array, 5131: Uint16Array, 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5124: Int32Array, 5125: Uint32Array };

// P1 (the Playback plan's input bus): every kit ships runtime/bus.ts, which owns the clock, the pointer, the scroll, the
// viewport and the live DOM rectangles, and puts itself on window.__deaBus. The runner reads them there instead of
// registering wheel/scroll/pointer listeners of its own: one page, one reading of its inputs, so the scene, the page scroll
// and the DOM quads cannot disagree. A page without a bus (a Framer component carries this file alone) keeps the
// runner's own listeners below, which the bus then makes unnecessary.
const deaBus = () => (typeof window === 'undefined' ? null : window.__deaBus || null);


export function createRebuild(canvas, data, options = {}) {
  const THREE = options.THREE || THREE_NS;
  const p = data.pipeline;
  // Round 48: frames after the first are stored as changes to frame 0's steps (pipeline.json "framesCompact"): expanded here
  if (p.framesCompact) {
    const base0 = p.frames[0].steps;
    for (const fr of p.frames.slice(1))
      fr.steps = fr.steps.map((d) => {
        if (d.$from == null) return d;
        const out = JSON.parse(JSON.stringify(base0[d.$from]));
        for (const k of Object.keys(d)) if (k !== '$from' && k !== '$uni' && k !== '$del') out[k] = d[k];
        if (d.$uni) out.uniforms = Object.assign(out.uniforms || {}, d.$uni);
        for (const k of d.$del || []) delete out[k];
        return out;
      });
    delete p.framesCompact;
  }
  const bin = data.bin;
  // Round 64: a stand-in array, either JSON numbers or an { o, n } run in data.bin
  const proxyArr = (x, T) => {
    if (Array.isArray(x)) return new T(x);
    const ab = bin instanceof ArrayBuffer ? bin : bin.buffer;
    const base = bin instanceof ArrayBuffer ? 0 : bin.byteOffset;
    // a view when aligned (data.bin is 4-byte aligned by packProxies), a copy otherwise
    return (base + x.o) % 4 === 0 ? new T(ab, base + x.o, x.n) : new T(ab.slice(base + x.o, base + x.o + x.n * 4));
  };
  const errors = [];
  // Round 75: an error is said out loud once, not only collected (the plan's chapter 3.5: fail() only pushed into a list).
  // console.warn once per distinct message, so the console stays readable, and the whole list on window.__deaKit when the kit
  // runs on a dev server. No backslashes here: this file is a String.raw template (see the note at the top of runner.ts).
  const dev =
    options.dev != null
      ? Boolean(options.dev)
      : typeof location !== 'undefined' &&
        (location.hostname === 'localhost' || location.hostname === '0.0.0.0' || location.hostname === '[::1]' ||
          location.hostname.indexOf('127.') === 0 || (location.search || '').indexOf('deadev') >= 0);
  const said = new Set();
  let kitApi = null;
  const publish = () => {
    if (dev && typeof window !== 'undefined' && kitApi) {
      try { window.__deaKit = kitApi; } catch (e) {}
    }
  };
  const fail = (m) => {
    if (errors.length < 50) errors.push(m);
    if (!said.has(m)) {
      said.add(m);
      try { console.warn('[dea kit] ' + m); } catch (e) {}
    }
    publish();
  };
  const at = p.attrs || {};
  canvas.width = p.canvas.w;
  canvas.height = p.canvas.h;
  // three.js (r163 on) always asks the browser for an alpha canvas; a site that drew into an opaque canvas
  // (alpha: false) writes alpha values the page would then show through, so the context is made here as recorded
  const context = canvas.getContext('webgl2', {
    alpha: at.alpha !== false,
    antialias: !!at.antialias,
    premultipliedAlpha: at.premultipliedAlpha !== false,
    preserveDrawingBuffer: !!options.preserveDrawingBuffer,
    depth: at.depth !== false,
    stencil: !!at.stencil,
    powerPreference: at.powerPreference || 'default',
  }) || undefined;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context,
    alpha: at.alpha !== false,
    antialias: !!at.antialias,
    premultipliedAlpha: at.premultipliedAlpha !== false,
    preserveDrawingBuffer: !!options.preserveDrawingBuffer,
    depth: at.depth !== false,
    stencil: !!at.stencil,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(p.canvas.w, p.canvas.h, false);
  renderer.autoClear = false;
  renderer.sortObjects = false;
  if (p.toneMappingExposure != null) renderer.toneMappingExposure = p.toneMappingExposure;
  const gl = renderer.getContext();
  for (const n of (p.extensions || []).concat(['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear'])) gl.getExtension(n);
  const webgl1 = p.glVersion === 1;

  // ---- the recorded GPU objects (textures, renderbuffers, framebuffers), created as the recording met them --------
  const objs = new Map();
  const key = (k, id) => k + ':' + id;
  const get = (k, id) => (id ? objs.get(key(k, id)) || null : null);
  const view = (o, l, t) => {
    const C = globalThis[t] && globalThis[t].BYTES_PER_ELEMENT ? globalThis[t] : Uint8Array;
    return new C(bin, o, l / C.BYTES_PER_ELEMENT);
  };
  const arg = (a) => {
    if (a === null || typeof a !== 'object') return a;
    if (Array.isArray(a)) return a.map(arg);
    if (a.$ === 'bin') return view(a.o, a.l, a.t);
    if (a.$ === 'img') return new ImageData(new Uint8ClampedArray(bin.slice(a.o, a.o + a.l)), a.w, a.h);
    return get(a.$, a.id);
  };
  // a WebGL1 recording in this WebGL2 context: unsized float formats become sized ones
  const sized = (ifmt, fmt, type) => {
    if (!webgl1) return [ifmt, fmt, type];
    if (type === 0x8d61) type = 0x140b;
    if (type === 0x1406 && ifmt === 0x1908) return [0x8814, fmt, type];
    if (type === 0x1406 && ifmt === 0x1907) return [0x8815, fmt, type];
    if (type === 0x140b && ifmt === 0x1908) return [0x881a, fmt, type];
    if (type === 0x140b && ifmt === 0x1907) return [0x881b, fmt, type];
    return [ifmt, fmt, type];
  };
  const resetUnpack = () => {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    for (const q of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_IMAGE_HEIGHT, gl.UNPACK_SKIP_PIXELS, gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_IMAGES]) gl.pixelStorei(q, 0);
  };
  const R = p.resources;
  gl.bindVertexArray(null);
  resetUnpack();
  gl.activeTexture(gl.TEXTURE0);
  const FLOATP = new Set([0x813a, 0x813b, 0x84fe]);
  const IS_COMPRESSED = (f) => (f >= 0x83f0 && f <= 0x83f3) || (f >= 0x8c48 && f <= 0x8c4f) || (f >= 0x8c00 && f <= 0x8c03) || f === 0x8d64 || (f >= 0x8dbb && f <= 0x8dbe) || (f >= 0x8e8c && f <= 0x8e8f) || (f >= 0x9270 && f <= 0x9279) || (f >= 0x93b0 && f <= 0x93dd);
  for (const T of R.textures) {
    if (T.missing) continue;
    const t = gl.createTexture();
    gl.bindTexture(T.target, t);
    // compressed formats cannot be allocated with texImage*: a texture the site filled with compressedTexSubImage* was
    // allocated with texStorage* (immutable, the whole mip chain at once), so it is allocated that way here, before the uploads
    const cLv = T.levels.filter((L) => (L.skipped || L.alloc) && IS_COMPRESSED(L.ifmt));
    let stored = false;
    if (cLv.length && !(T.comp || []).some((c) => /^compressedTexImage/.test(c.fn))) {
      const L0 = cLv.reduce((a, b) => (b.level < a.level ? b : a));
      const nl = T.levels.reduce((m, L) => Math.max(m, L.level + 1), 1);
      try {
        if (T.target === 0x806f || T.target === 0x8c1a) gl.texStorage3D(T.target, nl, L0.ifmt, L0.w, L0.h, L0.d);
        else gl.texStorage2D(T.target, nl, L0.ifmt, L0.w, L0.h);
        stored = true;
      } catch (e) { fail('compressed texture ' + T.id + ': ' + e.message); }
    }
    for (const c of T.comp || []) { try { gl[c.fn](...c.args.map(arg)); } catch (e) { fail('compressed upload: ' + e.message); } }
    let hasMips = false;
    for (const L of T.levels) {
      const target = T.target === 0x8513 ? 0x8515 + L.face : T.target;
      const three3 = T.target === 0x806f || T.target === 0x8c1a;
      if (L.level > 0) hasMips = true;
      if ((L.skipped || L.alloc) && IS_COMPRESSED(L.ifmt)) continue;
      if (L.skipped || L.alloc) {
        const al = L.alloc || [L.upFmt, L.upType];
        if (al[0]) {
          const [i, f, ty] = sized(L.ifmt, al[0], al[1]);
          try {
            if (three3) gl.texImage3D(target, L.level, i, L.w, L.h, L.d, 0, f, ty, null);
            else gl.texImage2D(target, L.level, i, L.w, L.h, 0, f, ty, null);
          } catch (e) { fail('texture ' + T.id + ': ' + e.message); }
        }
        continue;
      }
      if (L.upload) {
        const st = L.upload.store || {};
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!st.flip);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!st.premul);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, st.align || 4);
        try { gl[L.upload.fn](...L.upload.args.map(arg)); } catch (e) { fail('upload: ' + e.message); }
        resetUnpack();
        continue;
      }
      const C = L.upType === 0x1406 ? 'Float32Array' : L.upType === 0x140b ? 'Uint16Array' : L.upType === 0x1404 ? 'Int32Array' : L.upType === 0x1405 ? 'Uint32Array' : 'Uint8Array';
      const px = view(L.o, L.l, C);
      const [i, f, ty] = sized(L.ifmt, L.upFmt, L.upType);
      try {
        if (three3) gl.texImage3D(target, L.level, i, L.w, L.h, L.d, 0, f, ty, px);
        else gl.texImage2D(target, L.level, i, L.w, L.h, 0, f, ty, px);
      } catch (e) { fail('texture ' + T.id + ': ' + e.message); }
    }
    for (const [k, v] of Object.entries(T.params || {})) { if (FLOATP.has(+k)) gl.texParameterf(T.target, +k, v); else gl.texParameteri(T.target, +k, v); }
    const minf = (T.params || {})[0x2801];
    if (!hasMips && !(T.comp && T.comp.length) && minf >= 0x2700 && minf <= 0x2703) { try { gl.generateMipmap(T.target); } catch (e) {} }
    objs.set(key('tex', T.id), t);
  }
  for (const Rb of R.renderbuffers) {
    const r = gl.createRenderbuffer();
    if (Rb.w) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      if (Rb.samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Rb.samples, Rb.internalformat, Rb.w, Rb.h);
      else gl.renderbufferStorage(gl.RENDERBUFFER, Rb.internalformat, Rb.w, Rb.h);
    }
    objs.set(key('rb', Rb.id), r);
  }
  const fbColors = new Map();
  for (const F of R.framebuffers) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (const a of F.atts) {
      if (a.tex) {
        const t = get('tex', a.tex);
        if (a.texTarget === 0x806f || a.texTarget === 0x8c1a) gl.framebufferTextureLayer(gl.FRAMEBUFFER, a.a, t, a.level || 0, a.layer || 0);
        else gl.framebufferTexture2D(gl.FRAMEBUFFER, a.a, a.face || a.texTarget || gl.TEXTURE_2D, t, a.level || 0);
      } else if (a.rb) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a.a, gl.RENDERBUFFER, get('rb', a.rb));
    }
    if (F.draw && F.draw.length) { gl.drawBuffers(F.draw); if (F.read) gl.readBuffer(F.read); }
    fbColors.set(F.id, F.atts.filter((a) => a.a >= 0x8ce0 && a.a <= 0x8cef).length || 1);
    objs.set(key('fb', F.id), f);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  renderer.resetState();

  // ---- three.js objects ----------------------------------------------------------------------------------------------
  // textures: three.js Texture objects that point at the recorded GPU textures
  const texWraps = new Map();
  const texOf = (id, kind) => {
    const k = kind + ':' + id;
    if (texWraps.has(k)) return texWraps.get(k);
    const T = kind === 'cube' ? new THREE.CubeTexture() : kind === '3d' ? new THREE.Data3DTexture() : kind === 'array' ? new THREE.DataArrayTexture() : new THREE.Texture();
    T.name = 'recorded texture ' + id;
    const pr = renderer.properties.get(T);
    pr.__webglTexture = get('tex', id) || undefined;
    pr.__webglInit = true;
    texWraps.set(k, T);
    return T;
  };
  const value = (v) => {
    if (v && typeof v === 'object' && !Array.isArray(v) && 'tex' in v) return texOf(v.tex, v.kind);
    if (Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object' && 'tex' in v[0]) return v.map((x) => texOf(x.tex, x.kind));
    return Array.isArray(v) ? v.slice() : v;
  };
  // "light.color" / "lights[1].color" become the nested values three.js expects
  const setUniform = (uniforms, name, v) => {
    const parts = name.replace(/\[(\d+)\]/g, '.$1').split('.');
    if (parts.length === 1) {
      if (uniforms[name]) uniforms[name].value = value(v);
      else uniforms[name] = { value: value(v) };
      return;
    }
    const top = uniforms[parts[0]] || (uniforms[parts[0]] = { value: {} });
    let o = top.value;
    for (let i = 1; i < parts.length - 1; i++) o = o[parts[i]] || (o[parts[i]] = {});
    o[parts[parts.length - 1]] = value(v);
  };

  // materials: one per program and draw state, the site's GLSL as written
  const uniformSets = p.materials.map((m) => {
    const u = {};
    for (const [k, v] of Object.entries(m.uniforms)) setUniform(u, k, v);
    return u;
  });
  const dirty = p.materials.map(() => new Set());
  const materialVariants = new Map();
  const materialOf = (mi, side) => {
    const k = mi + ':' + side;
    if (materialVariants.has(k)) return materialVariants.get(k);
    const m = p.materials[mi];
    const s = m.state;
    // three.js writes its own #version and SHADER_NAME lines first: move the shader's #version to glslVersion and drop
    // its SHADER_NAME/SHADER_TYPE defines (the files on disk stay as the site wrote them)
    const prep = (src) => (src || '').replace(/^[ \t]*#define[ \t]+SHADER_(NAME|TYPE)\b.*$/gm, '').replace(/^\s*#version[ \t]+300[ \t]+es[ \t]*$/m, '');
    const glsl3 = /^\s*#version[ \t]+300[ \t]+es/m.test(data.shaders[m.vertex] || '');
    const mat = new THREE.RawShaderMaterial({ vertexShader: prep(data.shaders[m.vertex]), fragmentShader: prep(data.shaders[m.fragment]) });
    if (glsl3) mat.glslVersion = THREE.GLSL3;
    mat.uniforms = uniformSets[mi];
    mat.name = m.name;
    mat.side = side;
    mat.transparent = false;
    mat.premultipliedAlpha = false;
    if (s.blend) {
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = FACTOR[s.blend.src];
      mat.blendDst = FACTOR[s.blend.dst];
      mat.blendSrcAlpha = FACTOR[s.blend.srcA];
      mat.blendDstAlpha = FACTOR[s.blend.dstA];
      mat.blendEquation = EQUATION[s.blend.eq];
      mat.blendEquationAlpha = EQUATION[s.blend.eqA];
      if (mat.blendColor) mat.blendColor.setRGB(s.blend.color[0], s.blend.color[1], s.blend.color[2], THREE.LinearSRGBColorSpace);
      mat.blendAlpha = s.blend.color[3];
    } else mat.blending = THREE.NoBlending;
    mat.depthTest = s.depth.test;
    mat.depthWrite = s.depth.write;
    mat.depthFunc = DEPTH[s.depth.func] ?? THREE.LessEqualDepth;
    mat.colorWrite = s.colorMask.some(Boolean);
    if (s.stencil) {
      mat.stencilWrite = true;
      mat.stencilFunc = s.stencil.func;
      mat.stencilRef = s.stencil.ref;
      mat.stencilFuncMask = s.stencil.mask;
      mat.stencilFail = s.stencil.fail;
      mat.stencilZFail = s.stencil.zfail;
      mat.stencilZPass = s.stencil.zpass;
      mat.stencilWriteMask = s.stencil.write;
    }
    if (s.polygonOffset) {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = s.polygonOffset[0];
      mat.polygonOffsetUnits = s.polygonOffset[1];
    }
    mat.alphaToCoverage = !!s.alphaToCoverage;
    mat.userData.dea = { program: m.program, material: mi };
    materialVariants.set(k, mat);
    return mat;
  };
  // three.js writes all four colour channels or none; a per-channel mask from the site goes through this hook
  let maskOverride = null;
  const cb = renderer.state.buffers.color;
  const setMask = cb.setMask.bind(cb);
  cb.setMask = (m) => {
    if (maskOverride) { gl.colorMask(maskOverride[0], maskOverride[1], maskOverride[2], maskOverride[3]); cb.reset(); } else setMask(m);
  };

  // cameras: the site's view and projection matrices as three.js cameras
  const cameras = p.cameras.map((c) => {
    const cam = c.orthographic ? new THREE.OrthographicCamera() : new THREE.PerspectiveCamera();
    cam.matrixAutoUpdate = false;
    cam.matrixWorldAutoUpdate = false;
    cam.matrixWorldInverse.fromArray(c.view);
    cam.matrixWorld.copy(cam.matrixWorldInverse).invert();
    cam.matrix.copy(cam.matrixWorld);
    cam.projectionMatrix.fromArray(c.projection);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    return cam;
  });
  const plainCamera = new THREE.Camera();
  plainCamera.matrixAutoUpdate = false;
  plainCamera.matrixWorldAutoUpdate = false;

  // geometry: each attribute read out of the recorded vertex buffers
  const raw = new Map();
  for (const B of R.buffers) raw.set(B.id, B.l ? new Uint8Array(bin, B.o, B.l).slice() : new Uint8Array(0));
  const attrCache = new Map();
  // uniform blocks (std140): the site's buffers feed its blocks. three.js links each program on its own, so the block
  // bindings are set the first time three.js uses a program for a draw, and each draw binds the buffers it saw.
  const UB = 0x8a11;
  let curBlocks = null;
  const blocksDone = new WeakSet();
  const useProgram0 = gl.useProgram.bind(gl);
  gl.useProgram = (pr) => {
    if (pr && curBlocks && curBlocks.length && !blocksDone.has(pr)) {
      blocksDone.add(pr);
      try { for (const b of curBlocks) { const i = gl.getUniformBlockIndex(pr, b.name); if (i !== gl.INVALID_INDEX) gl.uniformBlockBinding(pr, i, b.binding); } } catch (e) { fail('uniform blocks: ' + e.message); }
    }
    return useProgram0(pr);
  };
  const uboGl = new Map();
  const uboDirty = new Set();
  const uboOf = (id) => {
    let g = uboGl.get(id);
    if (!g) { g = gl.createBuffer(); uboGl.set(id, g); uboDirty.add(id); }
    if (uboDirty.has(id)) {
      uboDirty.delete(id);
      const cur = raw.get(id) || new Uint8Array(0);
      gl.bindBuffer(UB, g);
      gl.bufferData(UB, cur, gl.DYNAMIC_DRAW);
      gl.bindBuffer(UB, null);
    }
    return g;
  };
  const bindUbos = (step) => {
    for (const u of step.ubos || []) {
      const g = uboOf(u.buf);
      if (u.size) gl.bindBufferRange(UB, u.i, g, u.start, u.size); else gl.bindBufferBase(UB, u.i, g);
    }
  };
  const unpack = (a) => {
    const src = raw.get(a.buf) || new Uint8Array(0);
    const C = TYPED[a.type] || Float32Array;
    const item = a.size * C.BYTES_PER_ELEMENT;
    const stride = a.stride || item;
    const n = src.byteLength >= a.off + item ? Math.floor((src.byteLength - a.off - item) / stride) + 1 : 0;
    const out = new C(n * a.size);
    const ob = new Uint8Array(out.buffer);
    if (stride === item) ob.set(src.subarray(a.off, a.off + n * item));
    else for (let i = 0; i < n; i++) ob.set(src.subarray(a.off + i * stride, a.off + i * stride + item), i * item);
    return out;
  };
  const attrOf = (a) => {
    const k = [a.buf, a.type, a.size, a.norm, a.stride, a.off, a.div, a.int].join(',');
    let e = attrCache.get(k);
    if (!e) {
      const arr = unpack(a);
      const A = a.type === 0x140b ? new THREE.Float16BufferAttribute(arr, a.size, a.norm) : a.div ? new THREE.InstancedBufferAttribute(arr, a.size, a.norm, a.div) : new THREE.BufferAttribute(arr, a.size, a.norm);
      if (a.int) A.gpuType = THREE.IntType;
      A.name = 'recorded buffer ' + a.buf;
      e = { a, attr: A };
      attrCache.set(k, e);
    }
    return e.attr;
  };
  const indexCache = new Map();
  const indexArray = (buf, type) => {
    const src = raw.get(buf) || new Uint8Array(0);
    const C = type === 0x1405 ? Uint32Array : type === 0x1401 ? Uint8Array : Uint16Array;
    return new C(src.slice(0, src.byteLength - (src.byteLength % C.BYTES_PER_ELEMENT)).buffer);
  };
  const indexOf = (buf, type) => {
    const k = buf + ',' + type;
    if (!indexCache.has(k)) indexCache.set(k, new THREE.BufferAttribute(indexArray(buf, type), 1));
    return indexCache.get(k);
  };
  // a vertex buffer changed during the frame: refresh the attributes read from it
  const bufferChanged = (buf) => {
    for (const e of attrCache.values()) {
      if (e.a.buf !== buf) continue;
      const arr = unpack(e.a);
      if (arr.length === e.attr.array.length) { e.attr.array.set(arr); e.attr.needsUpdate = true; } else e.stale = true;
    }
    for (const [k, A] of indexCache) {
      if (Number(k.split(',')[0]) !== buf) continue;
      const arr = indexArray(buf, Number(k.split(',')[1]));
      if (arr.length === A.array.length) { A.array.set(arr); A.needsUpdate = true; } else indexCache.delete(k);
    }
  };

  // triangle strips and fans have no three.js mode: they become indexed triangles
  const toTriangles = (step) => {
    const ids = [];
    if (step.index) {
      const all = indexArray(step.index.buf, step.index.type);
      const s0 = step.index.offset / all.BYTES_PER_ELEMENT;
      for (let i = 0; i < step.count; i++) ids.push(all[s0 + i]);
    } else for (let i = 0; i < step.count; i++) ids.push(step.first + i);
    const out = [];
    if (step.mode === 5) for (let i = 2; i < ids.length; i++) out.push(...(i % 2 ? [ids[i - 1], ids[i - 2], ids[i]] : [ids[i - 2], ids[i - 1], ids[i]]));
    else for (let i = 2; i < ids.length; i++) out.push(ids[0], ids[i - 1], ids[i]);
    return out;
  };
  const objectOf = (step) => {
    if (step._obj && !step.attrs.some((a) => (attrCache.get([a.buf, a.type, a.size, a.norm, a.stride, a.off, a.div, a.int].join(',')) || {}).stale)) return step._obj;
    let geo;
    let mode = step.mode;
    if (step.proxy) {
      // --own-assets: the coarse stand-in of the shape (rebuild.ts proxyMesh), under the site's attribute names: the position, and
      // its other vertex attributes averaged per cluster; normals from the faces and zero UVs only where the site had none
      geo = new THREE.BufferGeometry();
      const posName = (step.attrs.find((a) => !a.div && a.type === 0x1406 && a.size >= 3) || { name: 'position' }).name;
      // Round 64: the arrays are { o, n } runs in data.bin (rebuild.ts packProxies); kits made before Round 64 have JSON arrays
      const pos = proxyArr(step.proxy.pos, Float32Array);
      geo.setAttribute(posName, new THREE.BufferAttribute(pos, 3));
      if (posName !== 'position') geo.setAttribute('position', geo.getAttribute(posName));
      const nv = pos.length / 3;
      const idx = proxyArr(step.proxy.idx, Uint32Array);
      geo.setIndex(new THREE.BufferAttribute(nv > 65535 ? idx : Uint16Array.from(idx), 1));
      for (const [name, A] of Object.entries(step.proxy.attrs || {})) geo.setAttribute(name, new THREE.BufferAttribute(proxyArr(A.data, Float32Array), A.size));
      if (!geo.getAttribute('normal')) geo.computeVertexNormals();
      if (!geo.getAttribute('uv')) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nv * 2), 2));
      mode = 4;
    } else if (step.placeholder) {
      const mn = step.placeholder.min;
      const mx = step.placeholder.max;
      geo = new THREE.BoxGeometry(mx[0] - mn[0] || 1e-3, mx[1] - mn[1] || 1e-3, mx[2] - mn[2] || 1e-3);
      geo.translate((mx[0] + mn[0]) / 2, (mx[1] + mn[1]) / 2, (mx[2] + mn[2]) / 2);
      mode = 4;
    }
    if ((step.proxy || step.placeholder) && step.instances) {
      // an instanced stand-in: the base shape above, with the recorded per-instance attributes (kept, never zeroed) and count
      const base = geo;
      geo = new THREE.InstancedBufferGeometry();
      geo.index = base.index;
      for (const k of Object.keys(base.attributes)) geo.setAttribute(k, base.attributes[k]);
      for (const a of step.attrs) if (a.div) geo.setAttribute(a.name, attrOf(a));
      geo.instanceCount = step.instances;
    }
    if (!step.proxy && !step.placeholder) {
      geo = step.instances ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
      for (const a of step.attrs) {
        const k = [a.buf, a.type, a.size, a.norm, a.stride, a.off, a.div, a.int].join(',');
        const e = attrCache.get(k);
        if (e && e.stale) attrCache.delete(k);
        geo.setAttribute(a.name, attrOf(a));
      }
      if (step.mode === 5 || step.mode === 6) {
        const ids = toTriangles(step);
        geo.setIndex(new THREE.BufferAttribute(Math.max(0, ...ids) > 65535 ? new Uint32Array(ids) : new Uint16Array(ids), 1));
        geo.setDrawRange(0, ids.length);
        mode = 4;
      } else if (step.index) {
        geo.setIndex(indexOf(step.index.buf, step.index.type));
        geo.setDrawRange(step.index.offset / geo.index.array.BYTES_PER_ELEMENT, step.count);
      } else geo.setDrawRange(step.first, step.count);
      if (step.instances) geo.instanceCount = step.instances;
    }
    const det = step.model ? new THREE.Matrix4().fromArray(step.model).determinant() : 1;
    const s = p.materials[step.material].state;
    let side = THREE.DoubleSide;
    if (s.cull) {
      const flip = (s.cull.front === 0x0900) !== (s.cull.face === 0x0404);
      side = flip !== (mode === 4 && det < 0) ? THREE.BackSide : THREE.FrontSide;
    }
    const mat = materialOf(step.material, side);
    const O = mode === 0 ? THREE.Points : mode === 1 ? THREE.LineSegments : mode === 2 ? THREE.LineLoop : mode === 3 ? THREE.Line : THREE.Mesh;
    const obj = new O(geo, mat);
    obj.frustumCulled = false;
    obj.matrixAutoUpdate = false;
    obj.matrixWorldAutoUpdate = false;
    if (step.model) obj.matrixWorld.fromArray(bl && bl.step.model ? lerpM(step.model, bl.step.model, bl.w) : step.model);
    obj.matrix.copy(obj.matrixWorld);
    obj.name = (step.sceneNode || 'draw') + ' (frame ' + step.frame + ', call ' + step.cmd + ')';
    step._obj = obj;
    return obj;
  };

  // render targets: each recorded framebuffer as a three.js WebGLRenderTarget
  const targets = new Map();
  const targetOf = (fb) => {
    if (targets.has(fb)) return targets.get(fb);
    const rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, count: fbColors.get(fb) || 1 });
    for (const t of rt.textures || [rt.texture]) t.generateMipmaps = false;
    renderer.setRenderTargetFramebuffer(rt, get('fb', fb));
    targets.set(fb, rt);
    return rt;
  };
  const setTarget = (fb, viewport, scissor) => {
    if (!fb) {
      renderer.setRenderTarget(null);
      renderer.setViewport(viewport[0], viewport[1], viewport[2], viewport[3]);
      renderer.setScissorTest(!!scissor);
      if (scissor) renderer.setScissor(scissor[0], scissor[1], scissor[2], scissor[3]);
      return;
    }
    const rt = targetOf(fb);
    rt.viewport.set(viewport[0], viewport[1], viewport[2], viewport[3]);
    const sc = scissor || viewport;
    rt.scissor.set(sc[0], sc[1], sc[2], sc[3]);
    rt.scissorTest = !!scissor;
    renderer.setRenderTarget(rt);
  };

  // ---- live input: uniforms DEA measured following the pointer, the scroll or the window size -----------------------------
  // value = scale × input + offset, the input eased per frame the way the site eased it (pipeline.json "inputs")
  const inputs = (p.inputs || []).filter((m) => m.kind !== 'clock');
  const inputsOf = new Map();
  for (const m of inputs) { if (!inputsOf.has(m.program)) inputsOf.set(m.program, []); inputsOf.get(m.program).push(m); }
  const live = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0, vy: 0, scroll: 0, prevScroll: 0, wheel: 0, wheelSeen: false, inside: false, width: p.viewport ? p.viewport.w : p.canvas.cssW || p.canvas.w, height: p.viewport ? p.viewport.h : p.canvas.cssH || p.canvas.h };
  // P1: the live rectangle of each DOM quad (pipeline.json "domBoxes"), by the key the bus knows it under
  const boxes = p.domBoxes || [];
  const liveBoxes = {};
  const boxFrame = (b, U) => {
    const d = liveBoxes[b.key];
    const r = d && d.live ? d : null;
    if (!r) return false;
    // the recorded rectangle is the fallback: an element that is not on the kit's page leaves the quad where it was recorded
    if (b.xy && b.wh && U[b.xy] && U[b.wh]) {
      U[b.xy].value = [r.x, r.y];
      U[b.wh].value = [r.w, r.h];
    } else {
      // a single vec4 rectangle uniform (Lusion's u_ufxRect): x, y, w, h
      for (const n of Object.keys(U)) {
        if (!/^(u_?)?(ufx|dom)?_?rect$/i.test(n) && !/u_domXYWH/i.test(n)) continue;
        if (Array.isArray(U[n].value) && U[n].value.length >= 4) U[n].value = [r.x, r.y, r.w, r.h];
      }
    }
    return true;
  };
  // start where the recording was: the eased state of each input begins at its recorded value
  const eased = new Map();
  const live0 = Object.assign({}, live);
  const signalOf = (m, L = live) => {
    if (m.kind === 'pointer') return m.axis === 'y' ? L.y : L.x;
    if (m.kind === 'pointer-velocity') return m.axis === 'y' ? L.vy : L.vx;
    // P1: the scroll is passed as it is (page px x the measured ratio, on the bus): the range the probe happened to see is not a
    // limit, so scrolling past the recorded extent still moves the page
    if (m.kind === 'scroll') return L.scroll;
    if (m.kind === 'viewport') return m.axis === 'height' ? L.height : m.axis === 'aspect' ? L.width / L.height : L.width;
    return 0;
  };
  // The fits are linear (value = scale × input + offset) and only as good as their r: written as absolute values they put
  // every fitted component at its regression line, residual and all, the moment the first input arrives (a model matrix
  // whose components are each set from their own line is no rotation any more, and the picture goes). So the input
  // moves the recorded value by what the fit says the move changes: recorded + scale × (input − the input at rest).
  const delta = (m, e, e2) => {
    if (scrollFrame && m.kind === 'scroll') return 0;
    const cl = (v, lo, hi) => (lo != null && hi != null ? Math.min(hi, Math.max(lo, v)) : v);
    // a scroll is never held inside the range the probe saw (P1): the page keeps scrolling past it
    const cr = (v, lo, hi) => (m.kind === 'scroll' ? v : cl(v, lo, hi));
    const d = m.scale * (cr(e, m.lo, m.hi) - cr(signalOf(m, live0), m.lo, m.hi)) + (m.axis2 ? m.scale2 * (cl(e2 == null ? 0.5 : e2, m.lo2, m.hi2) - cl(0.5, m.lo2, m.hi2)) : 0);
    // and never by more than the value was seen to move while the probe watched
    return m.span != null ? Math.max(-m.span, Math.min(m.span, d)) : d;
  };

  const follow = new Map();
  const followed = (key, cur, d) => {
    const st = follow.get(key);
    const base = st && st.w === cur ? st.b : cur;
    const w = base + d;
    follow.set(key, { b: base, w });
    return w;
  };
  let inputTouched = !!options.liveFromStart;
  const stepInputs = () => {
    live.vx = live.x - live.px; live.vy = live.y - live.py; live.px = live.x; live.py = live.y;
    for (const m of inputs) {
      const k = m.program + '|' + m.uniform + '|' + m.component;
      const s = signalOf(m);
      const e = eased.has(k) ? eased.get(k) : signalOf(m, live0);
      eased.set(k, e + (m.k == null ? 1 : m.k) * (s - e));
      if (m.axis2) {
        const s2 = m.axis2 === 'y' ? live.y : live.x;
        const e2 = eased.has(k + '|2') ? eased.get(k + '|2') : 0.5;
        eased.set(k + '|2', e2 + (m.k == null ? 1 : m.k) * (s2 - e2));
      }
    }
  };
  // matrices followed per draw ("name#drawIndex"): the model, view and projection matrices of one draw of the frame
  const matIn = new Map();
  for (const m of inputs) {
    const h = m.uniform.indexOf('#');
    if (h < 0) continue;
    const ord = Number(m.uniform.slice(h + 1));
    if (!matIn.has(ord)) matIn.set(ord, { program: m.program, items: [] });
    matIn.get(ord).items.push({ name: m.uniform.slice(0, h), m });
  }
  for (const fr of p.frames) { let n = 0; for (const s of fr.steps) if (s.op === 'draw') s._ord = n++; }
  // Round 81: the draw's ordinal inside its own program (a per-draw uniform is numbered per program, so another program drawing
  // in between does not shift it)
  for (const fr of p.frames) {
    const pm = new Map();
    for (const s of fr.steps) {
      if (s.op !== 'draw') continue;
      const pr = p.materials[s.material] ? p.materials[s.material].program : -1;
      const o = pm.get(pr) || 0;
      s._pord = o;
      pm.set(pr, o + 1);
    }
  }
  // A matrix moved component by component is no rotation any more (a column gets longer, two columns lean on each other)
  // and the object shears, flips or vanishes. After the inputs have moved a matrix its 3x3 block is made orthogonal again,
  // each column keeping the length it had in the recording, so what a fit can do to it is turn and slide it.
  const tidy3 = (el, base, stride) => {
    const col = (a, i) => [a[i * stride], a[i * stride + 1], a[i * stride + 2]];
    const len = (v) => Math.hypot(v[0], v[1], v[2]);
    const norm = (v) => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const b = [col(base, 0), col(base, 1), col(base, 2)];
    const L3 = b.map(len);
    if (L3.some((l) => !(l > 1e-9))) return;
    const n0 = norm(col(el, 0));
    let c1 = col(el, 1);
    const d01 = c1[0] * n0[0] + c1[1] * n0[1] + c1[2] * n0[2];
    c1 = [c1[0] - d01 * n0[0], c1[1] - d01 * n0[1], c1[2] - d01 * n0[2]];
    if (!(len(c1) > 1e-9)) return;
    const n1 = norm(c1);
    let n2 = [n0[1] * n1[2] - n0[2] * n1[1], n0[2] * n1[0] - n0[0] * n1[2], n0[0] * n1[1] - n0[1] * n1[0]];
    const b2 = [b[0][1] * b[1][2] - b[0][2] * b[1][1], b[0][2] * b[1][0] - b[0][0] * b[1][2], b[0][0] * b[1][1] - b[0][1] * b[1][0]];
    if (b2[0] * b[2][0] + b2[1] * b[2][1] + b2[2] * b[2][2] < 0) n2 = [-n2[0], -n2[1], -n2[2]];
    [n0, n1, n2].forEach((n, i) => { for (let k = 0; k < 3; k++) el[i * stride + k] = n[k] * L3[i]; });
  };
  const applyMatrices = (step, obj, U, dirtySet) => {
    if (!inputTouched || !matIn.size) return;
    const L = matIn.get(step._ord);
    if (!L || L.program !== p.materials[step.material].program) return;
    // Round 78: a matrix the time tape carries is left to the tape (the tape is the measured series of the real matrix; a fit
    // over a few input samples is not)
    const covered = tapeCover.get(L.program);
    const dv = (m) => { const k = m.program + '|' + m.uniform + '|' + m.component; const e = eased.get(k); if (e == null) return NaN; return delta(m, e, eased.get(k + '|2')); };
    const cam = step.camera != null ? cameras[step.camera] : null;
    const mv = (name) => (covered && covered.has(name) ? [] : L.items.filter((x) => x.name === name));
    if (cam) {
      if (!cam._rec) cam._rec = { view: cam.matrixWorldInverse.elements.slice(), proj: cam.projectionMatrix.elements.slice() };
      for (const x of mv('viewMatrix')) { const d = dv(x.m); if (Number.isFinite(d)) cam.matrixWorldInverse.elements[x.m.component] = cam._rec.view[x.m.component] + d; }
      if (mv('viewMatrix').length) { tidy3(cam.matrixWorldInverse.elements, cam._rec.view, 4); cam.matrixWorld.copy(cam.matrixWorldInverse).invert(); cam.matrix.copy(cam.matrixWorld); }
      // a projection keeps its depth range and its field of view's proportions: the sideways shift (8, 9) follows the input,
      // the two scales (0, 5) by at most 15 %
      for (const x of mv('projectionMatrix')) {
        const c = x.m.component;
        const d = dv(x.m);
        if (!Number.isFinite(d)) continue;
        const base = cam._rec.proj[c];
        if (c === 8 || c === 9) cam.projectionMatrix.elements[c] = base + d;
        else if (c === 0 || c === 5) cam.projectionMatrix.elements[c] = base + Math.max(-0.15 * Math.abs(base), Math.min(0.15 * Math.abs(base), d));
      }
      if (mv('projectionMatrix').length) cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
    if (!obj._rec) obj._rec = obj.matrixWorld.clone();
    if (mv('modelMatrix').length || mv('modelViewMatrix').length) obj.matrixWorld.copy(obj._rec);
    for (const x of mv('modelMatrix')) { const d = dv(x.m); if (Number.isFinite(d)) obj.matrixWorld.elements[x.m.component] += d; }
    if (mv('modelMatrix').length) tidy3(obj.matrixWorld.elements, obj._rec.elements, 4);
    if (cam && mv('modelViewMatrix').length) {
      const MVm = new THREE.Matrix4().multiplyMatrices(cam.matrixWorldInverse, obj.matrixWorld);
      const MV0 = MVm.elements.slice();
      for (const x of mv('modelViewMatrix')) { const d = dv(x.m); if (Number.isFinite(d)) MVm.elements[x.m.component] += d; }
      tidy3(MVm.elements, MV0, 4);
      obj.matrixWorld.multiplyMatrices(cam.matrixWorld, MVm);
    }
    if (mv('modelMatrix').length || mv('modelViewMatrix').length) obj.matrix.copy(obj.matrixWorld);
    const touched = new Set();
    for (const x of L.items) {
      if (/^(modelMatrix|viewMatrix|projectionMatrix|modelViewMatrix)$/.test(x.name)) continue;
      const u = U[x.name];
      const d = dv(x.m);
      if (!u || !Number.isFinite(d)) continue;
      const fk = 'M' + step._ord + '|' + x.name + '|' + x.m.component;
      if (Array.isArray(u.value)) { u.value = u.value.slice(); u.value[x.m.component] = followed(fk, u.value[x.m.component], d); }
      else if (u.value && u.value.elements) u.value.elements[x.m.component] = followed(fk, u.value.elements[x.m.component], d);
      if (x.name === 'normalMatrix') touched.add(x.name);
      dirtySet.add(x.name);
    }
    for (const n of touched) {
      const u = U[n];
      const el = u.value && u.value.elements ? u.value.elements : Array.isArray(u.value) ? u.value : null;
      if (!el || el.length !== 9) continue;
      const base = el.map((v, c) => { const st = follow.get('M' + step._ord + '|' + n + '|' + c); return st ? st.b : v; });
      tidy3(el, base, 3);
      el.forEach((v, c) => { const k = 'M' + step._ord + '|' + n + '|' + c; const st = follow.get(k); if (st) follow.set(k, { b: st.b, w: v }); });
    }
  };
  // Round 78: the matrix time tape. A camera's view and projection, or a draw's model matrix, is set from its measured series at
  // the kit's own clock: the recorded matrix plus what the series says moved since (mtAt, replay/matrices.ts). An affine matrix
  // turns as a rotation between two samples, so nothing shears; a projection keeps the aspect the kit resized to.
  const applyMatrixTape = (step, obj, U, dirtySet) => {
    if (!matrixTape.length) return;
    const prog = p.materials[step.material].program;
    const list = matrixOf.get(prog);
    if (!list) return;
    const ms = playMs();
    const cam = step.camera != null ? cameras[step.camera] : null;
    for (const ch of list) {
      if (ch.kind === 'projection' && (size.w !== base.w || size.h !== base.h)) continue;
      const v = mtAt(ch, ms);
      if (!v) continue;
      if (ch.kind === 'view') {
        if (!cam || (ch.cam != null && ch.cam !== step.camera)) continue;
        cam.matrixWorldInverse.fromArray(v);
        cam.matrixWorld.copy(cam.matrixWorldInverse).invert();
        cam.matrix.copy(cam.matrixWorld);
      } else if (ch.kind === 'projection') {
        if (!cam || (ch.cam != null && ch.cam !== step.camera)) continue;
        cam.projectionMatrix.fromArray(v);
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      } else if (ch.kind === 'model' || ch.kind === 'modelview') {
        // Round 81: a per-draw channel is numbered inside its program (another program drawing in between does not shift it)
        if (ch.k !== -1 && (ch.pk ? ch.k !== step._pord : ch.k !== step._ord)) continue;
        obj.matrixWorld.fromArray(v);
        obj.matrix.copy(obj.matrixWorld);
      } else {
        const u = U[ch.uniform];
        if (u) { u.value = v; dirtySet.add(ch.uniform); }
      }
    }
  };
  const applyInputs = (programId, U, dirtySet) => {    if (!inputTouched) return;
    const list = inputsOf.get(programId);
    if (!list) return;
    for (const m of list) {
      const u = U[m.uniform];
      if (!u) continue;
      const ek = m.program + '|' + m.uniform + '|' + m.component;
      const d = delta(m, eased.get(ek), eased.get(ek + '|2'));
      if (!Number.isFinite(d)) continue;
      const fk = 'U' + ek;
      if (Array.isArray(u.value)) { u.value = u.value.slice(); u.value[m.component] = followed(fk, u.value[m.component], d); }
      else if (u.value && typeof u.value === 'object' && 'x' in u.value) u.value.setComponent(m.component, followed(fk, u.value.getComponent(m.component), d));
      else u.value = followed(fk, u.value, d);
      dirtySet.add(m.uniform);
    }
  };
  const setInput = (o) => {
    inputTouched = true;
    if (o.x != null) live.inside = true;
    if (o.x != null && Number.isFinite(+o.x) && Math.abs(+o.x - live.x) > 1e-4) pointerMoved = true;
    if (o.y != null && Number.isFinite(+o.y) && Math.abs(+o.y - live.y) > 1e-4) pointerMoved = true;
    if (o.wheel != null) live.wheelSeen = true;
    for (const k of ['x', 'y', 'scroll', 'wheel', 'width', 'height']) if (o[k] != null && Number.isFinite(+o[k])) live[k] = +o[k];
  };

  // ---- Round 89 (Phase C): the hero's own code ----------------------------------------------------------------
  // A hero pass whose decoded class translated in full ships as a module in public/rebuild/hero/, listed in hero.json
  // beside pipeline.json. The module runs the site's own update every frame and publishes the uniforms it writes; they are
  // copied onto the recorded material the pass draws with (by uniform name: the shader is the site's own GLSL), so the kit
  // still draws the recorded graph — with its uniforms computed by the site's own code instead of a tape. A module that
  // throws is stopped by name and its pass falls back to the tape, which is always still there: one failure never kills the
  // loop (Round 75).
  const hero = { plan: data.hero || null, modules: [], failed: [], ready: false, frames: 0, byMaterial: new Map(), layer: null, layerFailed: [] };
  const heroLast = { ms: 0, x: 0.5, y: 0.5, scroll: 0, set: false };
  let heroHost = null;
  let heroLayer = null;
  // the materials a recorded pass drew with, from the recorded frames themselves: a program id is not comparable across the
  // recording and the rebuild (the recorder names programs p1, p2 while the rebuild numbers materials), but the pass number is
  const heroMaterials = (passIndex) => {
    const out = new Set();
    for (const fr of p.frames || []) for (const st of fr.steps || []) if (st.op === 'draw' && st.pass === passIndex) out.add(st.material);
    return [...out];
  };
  const startHero = async () => {
    if (hero.ready) return;
    hero.ready = true;
    const plan = hero.plan;
    if (!plan || !plan.modules || !plan.modules.length) return;
    const root = data.root || (typeof location !== 'undefined' ? location.href : null);
    if (!root) return;
    // Round 90: the app's own singleton layer, before any module is created — its own init sequence runs first (fboHelper.init
    // needs the renderer the recorded graph draws with, which the kit glues in: one page has one renderer)
    if (plan.singletons) {
      try {
        heroLayer = await import(new URL(plan.singletons, root).href);
      } catch (e) {
        heroLayer = null;
        fail('hero layer: ' + ((e && e.message) || String(e)));
      }
    }
    try {
      if (plan.runtime) {
        const rt = await import(new URL(plan.runtime, root).href);
        heroHost = rt.createHost(THREE, heroLayer || {});
      }
    } catch (e) {
      fail('hero host: ' + ((e && e.message) || String(e)));
    }
    if (heroLayer && typeof heroLayer.init === 'function') {
      try {
        // the measured page singletons the layer's own code reads are the host's own objects; the renderer, the canvas and the
        // context are the kit's, because one page has one of each
        hero.layerFailed = heroLayer.init({ renderer: renderer, canvas: canvas, gl: renderer.getContext(), input: heroHost && heroHost.input, scrollManager: heroHost && heroHost.scrollManager, properties: heroHost && heroHost.properties }) || [];
        for (const f of hero.layerFailed) fail('hero layer ' + (f.code || f.at) + ': ' + f.error);
      } catch (e) {
        fail('hero layer init: ' + ((e && e.message) || String(e)));
      }
    }
    if (heroLayer) hero.layer = { file: plan.singletons, order: (plan.layer && plan.layer.order) || [], boot: (plan.layer && plan.layer.boot) || 0, failed: hero.layerFailed };
    for (const m of plan.modules) {
      try {
        const mod = await import(new URL(m.file, root).href);
        const api2 = mod.create(heroHost ? heroHost.ctx() : {});
        hero.modules.push({ plan: m, api: api2, materials: heroMaterials(m.pass), off: false });
      } catch (e) {
        const msg = (e && e.message) || String(e);
        hero.failed.push({ owner: m.owner, error: msg });
        fail('hero ' + m.owner + ': ' + msg);
      }
    }
  };
  const stepHero = () => {
    if (!hero.modules.length) return;
    const now = nowMs();
    const dt = heroLast.set ? Math.min(0.25, Math.max(0, (now - heroLast.ms) / 1000)) : 0;
    const scroll = live.wheelSeen ? live.wheel : live.scroll;
    const pointer = { x: live.x, y: live.y, px: heroLast.x, py: heroLast.y, inside: live.inside !== false };
    const scrollDelta = heroLast.set ? scroll - heroLast.scroll : 0;
    heroLast.ms = now;
    heroLast.x = live.x;
    heroLast.y = live.y;
    heroLast.scroll = scroll;
    heroLast.set = true;
    const frame = { dt: dt, time: playMs() / 1000 };
    if (heroHost) {
      try {
        heroHost.update({ pointer: pointer, scroll: { y: scroll, delta: scrollDelta, ratio: 1 }, viewport: { w: size.w, h: size.h, dpr: (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) }, ms: playMs() });
      } catch (e) {
        fail('hero host: ' + ((e && e.message) || String(e)));
      }
    }
    for (const h of hero.modules) {
      if (h.off) continue;
      try {
        h.api.update(frame);
      } catch (e) {
        h.off = true;
        const msg = (e && e.message) || String(e);
        hero.failed.push({ owner: h.plan.owner, error: msg });
        fail('hero ' + h.plan.owner + ' stopped, its pass stays on the tape: ' + msg);
        continue;
      }
      // what the site's own update wrote, kept for this frame's draws of its own pass (applied in draw(), after the recorded
      // step and the input, so nothing writes over it)
      const inst = h.api.instance || {};
      for (const set of [inst.sharedUniforms, inst.uniforms]) {
        if (!set) continue;
        for (const name of Object.keys(set)) {
          const u = set[name];
          if (!u || u.value == null) continue;
          for (const mi of h.materials) {
            const at = hero.byMaterial.get(mi) || hero.byMaterial.set(mi, new Map()).get(mi);
            at.set(name, u.value);
          }
        }
      }
    }
    hero.frames++;
  };
  void startHero();

  // ---- resize: the drawing buffer, the screen-sized render targets (full, half, quarter ... size) and their viewports ----
  const base = { w: p.canvas.w, h: p.canvas.h };
  const size = { w: base.w, h: base.h };
  const ratioOf = (w, h) => { for (let n = 0; n <= 8; n++) { const d = 2 ** n; if (Math.abs(w - base.w / d) <= 1.01 && Math.abs(h - base.h / d) <= 1.01) return d; } return 0; };
  const screenTex = [];
  for (const T of R.textures) {
    if (T.missing || T.target !== 0x0de1 || T.levels.length !== 1 || T.levels[0].level !== 0) continue;
    const d = ratioOf(T.levels[0].w, T.levels[0].h);
    if (d) screenTex.push({ T, d });
  }
  const screenRb = R.renderbuffers.filter((r) => r.w && ratioOf(r.w, r.h)).map((r) => ({ r, d: ratioOf(r.w, r.h) }));
  const screenTexIds = new Set(screenTex.map((s) => s.T.id));
  const screenFb = new Set(R.framebuffers.filter((F) => F.atts.some((a) => (a.tex && screenTexIds.has(a.tex)) || (a.rb && screenRb.some((s) => s.r.id === a.rb)))).map((F) => F.id));
  const scaleVp = (target, v) => {
    if (!v || (size.w === base.w && size.h === base.h) || (target && !screenFb.has(target))) return v;
    const sx = size.w / base.w; const sy = size.h / base.h;
    return [Math.round(v[0] * sx), Math.round(v[1] * sy), Math.round(v[2] * sx), Math.round(v[3] * sy)];
  };
  const resize = (W, H) => {
    W = Math.max(1, Math.round(W)); H = Math.max(1, Math.round(H));
    if (W === size.w && H === size.h) return;
    size.w = W; size.h = H;
    canvas.width = W; canvas.height = H;
    renderer.setSize(W, H, false);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    resetUnpack();
    for (const s of screenTex) {
      const L = s.T.levels[0];
      const al = L.alloc || [L.upFmt, L.upType];
      if (!al[0]) continue;
      const [i, f, ty] = sized(L.ifmt, al[0], al[1]);
      gl.bindTexture(gl.TEXTURE_2D, get('tex', s.T.id));
      try { gl.texImage2D(gl.TEXTURE_2D, 0, i, Math.max(1, Math.round(W / s.d)), Math.max(1, Math.round(H / s.d)), 0, f, ty, null); } catch (e) { fail('resize texture ' + s.T.id + ': ' + e.message); }
    }
    for (const s of screenRb) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, get('rb', s.r.id));
      const w = Math.max(1, Math.round(W / s.d)); const h = Math.max(1, Math.round(H / s.d));
      if (s.r.samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s.r.samples, s.r.internalformat, w, h);
      else gl.renderbufferStorage(gl.RENDERBUFFER, s.r.internalformat, w, h);
    }
    // the site's cameras keep their field of view: only the horizontal scale follows the new aspect
    const k = (base.w / base.h) / (W / H);
    p.cameras.forEach((c, ci) => {
      const cam = cameras[ci];
      cam.projectionMatrix.fromArray(c.projection);
      cam.projectionMatrix.elements[0] *= k;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    });
    renderer.resetState();
  };

  // the recorded rest frames, then the tape (frames recorded while the pointer moved and settled, pipeline.json "tape")
  const SN = p.scroll ? p.scroll.n : 0;
  const TN = p.tape ? p.tape.n : 0;
  const RF = p.frames.length - TN - SN;
  const SB = RF + TN; // the scroll tape: frames recorded at scroll stops, the stop nearest to the live scroll plays
  const tape = options.tape !== false && p.tape ? createTape(p.tape) : null;
  const scrollTape = options.scroll !== false && SN > 0 ? createScrollTape(options.blend === false ? Object.assign({}, p.scroll, { aligned: false }) : p.scroll) : null;
  let bl = null; // the same step in the next stop's frame and the weight, while a live scroll sits between two stops
  const lerpV = (a, b, w) => (typeof a === 'number' && typeof b === 'number' ? a + (b - a) * w : Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x) => typeof x === 'number') ? a.map((x, j) => x + (b[j] - x) * w) : a);
  // Round 49: in-between values. A 4x4 block that is an affine matrix in both frames (0, 0, 0 in the last row except a 1)
  // turns as a rotation (position lerp, quaternion slerp, scale lerp) instead of averaging its numbers, so a bone or a model
  // half-way through a turn keeps its size; anything else blends number by number
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), sa = new THREE.Vector3(), sb = new THREE.Vector3(), ma = new THREE.Matrix4(), mb = new THREE.Matrix4();
  const affine = (a, o) => Math.abs(a[o + 3]) < 1e-6 && Math.abs(a[o + 7]) < 1e-6 && Math.abs(a[o + 11]) < 1e-6 && Math.abs(a[o + 15] - 1) < 1e-6;
  const lerpMats = (a, b, w, out) => {
    for (let o = 0; o + 16 <= a.length; o += 16) {
      let same = true;
      for (let j = o; j < o + 16; j++) if (a[j] !== b[j]) { same = false; break; }
      if (same) { for (let j = o; j < o + 16; j++) out[j] = a[j]; continue; }
      if (affine(a, o) && affine(b, o)) {
        ma.fromArray(a, o).decompose(pa, qa, sa);
        mb.fromArray(b, o).decompose(pb, qb, sb);
        ma.compose(pa.lerp(pb, w), qa.slerp(qb, w), sa.lerp(sb, w)).toArray(out, o);
      } else for (let j = o; j < o + 16; j++) out[j] = a[j] + (b[j] - a[j]) * w;
    }
    for (let j = a.length - (a.length % 16); j < a.length; j++) out[j] = a[j] + (b[j] - a[j]) * w;
    return out;
  };
  const lerpM = (a, b, w) => (Array.isArray(a) && Array.isArray(b) && a.length === 16 && b.length === 16 ? lerpMats(a, b, w, new Array(16)) : lerpV(a, b, w));
  let scrollFrame = false; // the frame being run was recorded with the page scrolled: its values already carry the scroll
  // ---- live mode holds the recorded moment still --------------------------------------------------------------------
  // The recording has two frames so ping-pong simulations keep their read/write order; but values that differ between the
  // two (a camera mid-move, an intro fading in) would flip back and forth every frame and the picture would shake. Live,
  // every frame takes those values from the last recorded frame (the one DEA scored); clocks still follow real time and
  // the simulation passes still run forward on the live render targets.
  // Round 47: a motion loop (--frames 3 or more: pipeline.json "loop") plays its frames in order at the recorded timing, so a CPU
  // animation (three.js AnimationMixer: model matrices and bone textures set each frame) moves; options.loop false holds it
  const looping = Boolean(p.loop && options.loop !== false && options.animate !== false && RF === p.loop.n && RF > 2);
  let loopNext = 0; // when the frame on screen gives way to the next one (performance.now ms)
  if (!looping && options.animate !== false && options.steady !== false && RF > 1) {
    const last = p.frames[RF - 1].steps;
    const keyed = (steps) => { const seen = new Map(); return steps.map((s) => { if (s.op !== 'draw') return null; const k = s.material + '#' + (seen.get(s.material) || 0); seen.set(s.material, (seen.get(s.material) || 0) + 1); return k; }); };
    const lastKeys = keyed(last);
    const byKey = new Map(lastKeys.map((k, i) => [k, last[i]]).filter(([k]) => k));
    const plain = (v) => typeof v === 'number' || (Array.isArray(v) && v.every((x) => typeof x === 'number'));
    for (const fr of p.frames.filter((_, fi) => fi !== RF - 1 && fi < SB)) {
      const ks = keyed(fr.steps);
      fr.steps.forEach((s, i) => {
        const L = ks[i] && byKey.get(ks[i]);
        if (!L) return;
        for (const [k, v] of Object.entries(L.uniforms)) if (plain(v) && (k in s.uniforms ? plain(s.uniforms[k]) : true)) s.uniforms[k] = v;
        if (L.camera != null) s.camera = L.camera;
        if (L.model) s.model = L.model;
      });
    }
  }

  // ---- steps -----------------------------------------------------------------------------------------------------------
  const clocks = p.clocks || [];
  const ramps = p.ramps || [];
  // Round 78: the matrix time tape (replay/matrices.ts): cameras and model matrices over time, each anchored on the recorded
  // matrix, so the scored frame is unchanged and the camera keeps moving after it
  const matrixTape = p.matrixTape || [];
  const matrixOf = new Map();
  const tapeCover = new Map();
  for (const ch of matrixTape) {
    if (!matrixOf.has(ch.program)) matrixOf.set(ch.program, []);
    matrixOf.get(ch.program).push(ch);
    const s = tapeCover.get(ch.program) || new Set();
    s.add(ch.uniform);
    tapeCover.set(ch.program, s);
  }
  // Round 81: per-draw channels (a uniform set once per object): each program's draws, each with its own measured series
  const perDraw = p.perDraw || [];
  const perDrawOf = new Map();
  for (const c of perDraw) {
    if (!perDrawOf.has(c.program)) perDrawOf.set(c.program, []);
    perDrawOf.get(c.program).push(c);
  }
  // Round 78: a feedback loop (a paint simulation) runs live on the live render targets; its pointer uniforms follow the live
  // pointer instead of the recorded tape, and until the pointer has moved the recorded values stay (the picture DEA scored)
  const feedbackPasses = new Set((p.feedback || []).map((f) => f.pass));
  let pointerMoved = false;
  // Round 66: replay/ramps.ts rampAt (linear between samples, held at both ends; Round 78: a looping ramp wraps at its period)
  const rampPose = (t, msIn, lp) => {
    let ms = msIn;
    if (!t.length) return { lo: 0, hi: 0, w: 0 };
    if (lp && lp > 0 && ms > t[t.length - 1]) { const end = t[t.length - 1]; ms = end - lp + ((ms - end) % lp); }
    if (ms <= t[0]) return { lo: 0, hi: 0, w: 0 };
    if (ms >= t[t.length - 1]) return { lo: t.length - 1, hi: t.length - 1, w: 0 };
    let lo = 0, hi = t.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t[mid] <= ms) lo = mid; else hi = mid; }
    return { lo, hi, w: (ms - t[lo]) / (t[hi] - t[lo] || 1) };
  };
  const rampAt = (r, msIn) => {
    const v = r.v || [];
    if (!v.length) return 0;
    const p = rampPose(r.t, msIn, r.lp);
    return v[p.lo] + (v[p.hi] - v[p.lo]) * p.w;
  };
  // Round 80: a vector ramp (a vec4 that drifts) plays component by component from the trace's own samples
  const rampAtVec = (r, msIn) => {
    const vv = r.vv || [];
    if (!vv.length) return [];
    const p = rampPose(r.t, msIn, r.lp);
    const a = vv[p.lo], b = vv[p.hi];
    if (p.w <= 0 || a === b) return a.slice();
    return a.map((x, i) => x + (((b[i] == null ? x : b[i]) - x) * p.w));
  };
  // Round 81: a per-draw channel at ms for the draw numbered o inside its program. Null when this draw was not recorded
  // (the kit draws something the trace did not see there): it keeps the recorded value instead of another object's.
  const perDrawAt = (c, o, msIn) => {
    let d = null;
    for (const x of c.draws) if (x.o === o) { d = x; break; }
    if (!d) return null;
    const p = rampPose(d.t, msIn);
    const a = d.vv[p.lo], b = d.vv[p.hi];
    if (!a) return null;
    if (p.w <= 0 || a === b) return a.slice();
    return a.map((x, i) => x + (((b[i] == null ? x : b[i]) - x) * p.w));
  };
  // write a vector back where the material keeps it: a plain array stays an array, a THREE.Vector2/3/4 gets its components
  const rampWrite = (u, comps) => {
    const cur = u.value;
    if (Array.isArray(cur)) { u.value = comps.slice(); return; }
    if (cur && typeof cur === 'object' && typeof cur.setComponent === 'function') { for (let i = 0; i < comps.length; i++) cur.setComponent(i, comps[i]); return; }
    if (cur && typeof cur === 'object' && 'x' in cur) { for (const n of ['x', 'y', 'z', 'w']) { const i = 'xyzw'.indexOf(n); if (i >= 0 && i < comps.length) cur[n] = comps[i]; } return; }
    u.value = comps.slice();
  };
  const animate = options.animate !== false;
  // P1: the clock is the bus's when the page has one (the same ms the kit's components read), performance.now() otherwise
  const nowMs = () => { const b = deaBus(); if (b) { const s = b.read ? b.read() : null; if (s && typeof s.ms === 'number') return s.ms; } return performance.now(); };
  const t0 = nowMs();
  // ---- Round 87 (Phase A): the intro tape ------------------------------------------------------------------------------
  // The page's own intro, from its load to the recorded moment. p.intro (replay/intro.ts) says where the recorded moment
  // sits on the page's clock (ms) and where the measured movement begins (from); when it is there, ramps, matrixTape and
  // perDraw carry their times on that same clock, so one timeline plays the intro and then the steady state that was
  // already there. Three rules keep it honest:
  //   * the intro waits behind DEA's boot gate (the site's own loading layer, PRELOADER_BOOT_JS): it starts when that clears,
  //     not while the loader is still on screen;
  //   * rendering the recorded frames by hand (rb.renderFrames(), what scoring does) is the scored picture, untouched: with
  //     the tapes on the page's clock that is time ms;
  //   * options.intro: false (or skipIntro()) drops straight to the recorded moment, the older behaviour, unchanged.
  // @evidence glue: DEA's own playback wiring — where the tape begins, when the boot gate clears, and how a checker skips it
  const intro = p.intro && p.intro.ms > 0 ? p.intro : null;
  const introMs = intro ? intro.ms : 0;
  const introOn = Boolean(intro) && options.intro !== false;
  const introFrom = intro ? Math.max(0, Math.min(intro.from >= 0 ? intro.from : 0, intro.ms)) : 0;
  let introAt = null; // when the gate cleared (absolute clock): the intro advances from there
  let introSkipped = false;
  const bootGateUp = () => {
    if (typeof document === 'undefined') return false;
    const el = document.querySelector('[data-dea-preloader]');
    if (!el) return false;
    try { if (document.documentElement.getAttribute('data-dea-booted') === '1') return false; } catch (e) {}
    return true;
  };
  /** ms on the tape's clock: the page's own (intro playing), or the recorded moment plus real time (no intro, or skipped) */
  const playMs = () => {
    if (!intro) return nowMs() - t0;
    if (!introOn || introSkipped) return introMs + (nowMs() - t0);
    if (introAt == null) {
      // the loader is still up: the first sample, not a negative time (the kit is drawing behind it)
      if (bootGateUp()) return introFrom;
      introAt = nowMs();
    }
    return introFrom + Math.max(0, nowMs() - introAt);
  };
  /** ms since the recorded moment: what a clock's base and rate are measured from */
  const sinceRecorded = () => playMs() - introMs;
  const passOff = new Set();
  const draw = (step) => {
    const mi = step.material;
    const m = p.materials[mi];
    const U = uniformSets[mi];
    for (const k of dirty[mi]) if (!(k in step.uniforms)) setUniform(U, k, m.uniforms[k]);
    dirty[mi].clear();
    for (const [k, v] of Object.entries(step.uniforms)) { setUniform(U, k, bl && bl.step.uniforms && k in bl.step.uniforms ? lerpV(v, bl.step.uniforms[k], bl.w) : v); dirty[mi].add(k); }
    // a uniform the site sets only while the pointer moves (a splat's point and force): set from the live pointer. Round 78: a
    // feedback loop's pass does not replay the recorded pointer tape at all (see below)
    if (tape && !feedbackPasses.has(step.pass) && step.frame >= RF && step.frame < SB && step.tk) for (const a of tape.info.uniforms || []) if (a.p === m.program && U[a.n] && step.tk[a.n] === a.k) { const lv = tape.uniform(a.p, a.n, a.k); if (lv) { setUniform(U, a.n, lv); dirty[mi].add(a.n); } }
    if (animate) for (const c of clocks) if (c.program === m.program && U[c.uniform]) { U[c.uniform].value = c.base + c.rate * sinceRecorded(); dirty[mi].add(c.uniform); }
    // Round 66: tweened uniforms (pipeline.json "ramps") play from the recorded moment and hold their last value; they win over
    // the steady pin, which holds everything else at the recorded frame
    if (animate && ramps.length) for (const r of ramps) if (r.program === m.program && U[r.uniform]) { if (r.vv && r.vv.length) { rampWrite(U[r.uniform], rampAtVec(r, playMs())); dirty[mi].add(r.uniform); } else if (typeof U[r.uniform].value === 'number') { U[r.uniform].value = rampAt(r, playMs()); dirty[mi].add(r.uniform); } }
    // Round 78: a feedback loop's pointer uniforms follow the live pointer (the splat lands where the mouse is, not where the
    // tape went). Its simulation passes already run every frame on the live render targets; this is the input they read.
    // Round 83: the live input is applied last, on top of what the recorded moment, the clocks, the ramps and the per-draw tape
    // wrote this frame. Before this the input went first and the per-draw tape wrote over it again — lusion.co's u_selfRotation
    // and u_selfPositionRadius are per-draw tape uniforms, so the 408 pointer channels the probe measured did nothing in the kit.
    // followed() keeps each uniform's own base, so the delta rides on the tape's value instead of replacing it.
    if (animate) applyInputs(m.program, U, dirty[mi]);
    // Round 89 (Phase C): the hero's own code wrote these this frame; they are this pass's, and they land last
    if (animate && hero.byMaterial.size) { const hv = hero.byMaterial.get(mi); if (hv) for (const [n, v] of hv) { setUniform(U, n, v); dirty[mi].add(n); } }
    if (animate && feedbackPasses.has(step.pass) && pointerMoved && tape) for (const a of tape.info.uniforms || []) if (a.p === m.program && U[a.n]) { const lv = tape.uniform(a.p, a.n); if (lv) { setUniform(U, a.n, lv); dirty[mi].add(a.n); } }
    // P1: a DOM quad's rectangle is read from its element (through the bus) every frame it draws, not replayed from the moment
    // it was recorded: scroll the page and the twin follows the element it belongs to
    if (animate && boxes.length) for (const b of boxes) if (b.material === mi && boxFrame(b, U)) for (const n of b.xy && b.wh ? [b.xy, b.wh] : Object.keys(U)) dirty[mi].add(n);
    // Round 81: the per-draw time tape. A uniform the site sets once per object (a shape's position and rotation, its
    // neighbours' lists) is written with this draw's own measured value, found by the draw's ordinal inside its program; the
    // recorded moment is exact and only what came after it moves. A live feedback pass keeps its own loop (nothing is written
    // over it), and with animate off nothing moves at all.
    if (animate && perDraw.length && step._pord != null && !feedbackPasses.has(step.pass)) {
      const list = perDrawOf.get(m.program);
      if (list) {
        const ms = playMs();
        for (const c of list) {
          const u = U[c.uniform];
          if (!u) continue;
          const v = perDrawAt(c, step._pord, ms);
          if (!v) continue;
          if (Array.isArray(u.value)) u.value = v.slice();
          else if (v.length === 1 && typeof u.value === 'number') u.value = v[0];
          else rampWrite(u, v);
          dirty[mi].add(c.uniform);
        }
      }
    }
    const obj = objectOf(step);
    if (animate) applyMatrices(step, obj, U, dirty[mi]);
    if (animate) applyMatrixTape(step, obj, U, dirty[mi]);
    obj.material.uniformsNeedUpdate = true;
    const cm = m.state.colorMask;
    maskOverride = cm.some(Boolean) && !cm.every(Boolean) ? cm : null;
    setTarget(step.target, scaleVp(step.target, step.viewport), scaleVp(step.target, step.scissor));
    curBlocks = m.blocks || null;
    bindUbos(step);
    renderer.render(obj, step.camera == null ? plainCamera : cameras[step.camera]);
    maskOverride = null;
  };
  const clear = (step) => {
    setTarget(step.target, [0, 0, size.w, size.h], scaleVp(step.target, step.scissor));
    gl.colorMask(step.colorMask[0], step.colorMask[1], step.colorMask[2], step.colorMask[3]);
    gl.depthMask(step.depthMask);
    gl.stencilMask(step.stencilMask);
    const sc = scaleVp(step.target, step.scissor);
    if (sc) { gl.enable(gl.SCISSOR_TEST); gl.scissor(sc[0], sc[1], sc[2], sc[3]); } else gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(step.color[0], step.color[1], step.color[2], step.color[3]);
    gl.clearDepth(step.depth);
    gl.clearStencil(step.stencil);
    gl.clear(step.bits);
    renderer.resetState();
  };
  const rawGl = (step) => {
    const b = step.bind || {};
    if (b.make) { const k = key(b.make.kind, b.make.id); if (!objs.has(k)) objs.set(k, gl[step.fn]()); return; }
    if (b.buf) {
      // vertex data changed during the frame: update the CPU copy and the three.js attributes read from it
      const a = step.args;
      const cur = raw.get(b.buf) || new Uint8Array(0);
      let src = arg(a[step.fn === 'bufferData' ? 1 : 2]);
      if (bl && step.fn === 'bufferSubData' && bl.step.fn === step.fn && src && src.length && src instanceof Float32Array) { const o = arg(bl.step.args[2]); if (o instanceof Float32Array && o.length === src.length) src = Float32Array.from(src, (x, j) => x + (o[j] - x) * bl.w); }
      if (tape && step.frame >= RF && step.frame < SB && step.fn === 'bufferSubData' && src && src.buffer) { const pl = tape.place(step.frame - RF, step.cmd, new Float32Array(src.buffer, src.byteOffset, src.byteLength >> 2)); if (pl) src = pl; }
      if (step.fn === 'bufferData') {
        if (typeof src === 'number') raw.set(b.buf, new Uint8Array(src));
        else if (src) raw.set(b.buf, new Uint8Array(src.buffer, src.byteOffset, src.byteLength).slice());
      } else if (src && src.buffer) {
        const dst = Number(a[1]);
        const E = src.BYTES_PER_ELEMENT || 1;
        const so = a[3] ? Number(a[3]) * E : 0;
        const len = a[4] ? Number(a[4]) * E : src.byteLength - so;
        const bytes = new Uint8Array(src.buffer, src.byteOffset + so, len);
        const next = dst + len > cur.byteLength ? (() => { const n = new Uint8Array(dst + len); n.set(cur); return n; })() : cur;
        next.set(bytes, dst);
        raw.set(b.buf, next);
      }
      // Round 48: clocks inside uniform blocks (pipeline.json "uboClocks"): the recorded time is replaced by real time
      if (animate && p.uboClocks) {
        const cur2 = raw.get(b.buf);
        for (const c of p.uboClocks) if (c.buf === b.buf && cur2 && c.byte + 4 <= cur2.byteLength) new DataView(cur2.buffer, cur2.byteOffset, cur2.byteLength).setFloat32(c.byte, c.base + c.rate * sinceRecorded(), true);
      }
      uboDirty.add(b.buf);
      bufferChanged(b.buf);
      return;
    }
    gl.bindVertexArray(null);
    if (b.tex !== undefined) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(b.texTarget, get('tex', b.tex)); }
    if (b.readFb !== undefined) gl.bindFramebuffer(gl.READ_FRAMEBUFFER, get('fb', b.readFb));
    if (b.drawFb !== undefined) gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, get('fb', b.drawFb));
    if (b.fb !== undefined) gl.bindFramebuffer(gl.FRAMEBUFFER, get('fb', b.fb));
    if (b.rb !== undefined) gl.bindRenderbuffer(gl.RENDERBUFFER, get('rb', b.rb));
    resetUnpack();
    for (const [k, v] of Object.entries(step.store || {})) gl.pixelStorei(+k, v);
    try {
      let args = step.args.map(arg);
      // Round 49: float texture data (three.js bone textures, data textures) between two loop frames: blended, matrices as rotations
      if (bl && bl.step.fn === step.fn && /^tex(Sub)?Image[23]D$/.test(step.fn) && bl.step.args.length === args.length) {
        const o = bl.step.args.map(arg);
        args = args.map((x, j) => (x instanceof Float32Array && o[j] instanceof Float32Array && o[j].length === x.length ? lerpMats(x, o[j], bl.w, new Float32Array(x.length)) : x));
      }
      if (webgl1 && (step.fn === 'texImage2D') && args.length === 9) { const [i, f, ty] = sized(args[2], args[6], args[7]); args[2] = i; args[6] = f; args[7] = ty; }
      if (step.fn === 'texImage2D' && args.length === 6) { /* (target, level, ifmt, format, type, source) */ }
      gl[step.fn](...args);
    } catch (e) { fail(step.fn + ': ' + e.message); }
    resetUnpack();
    renderer.resetState();
  };
  // uploadsOnly: the frame's uploads run, its draws and clears do not (a stop the live scroll skipped over)
  const runFrame = (i, uploadsOnly, blend) => {
    scrollFrame = !!scrollTape && i >= SB;
    const pf = blend ? p.frames[blend.frame].steps : null;
    const mine = p.frames[i].steps;
    for (let si = 0; si < mine.length; si++) {
      const step = mine[si];
      bl = pf && pf.length === mine.length && pf[si].op === step.op ? { step: pf[si], w: blend.w } : null;
      if (uploadsOnly && (step.op === 'draw' || step.op === 'clear')) continue;
      if (passOff.has(step.pass)) continue;
      if (step.op === 'draw') draw(step);
      else if (step.op === 'clear') clear(step);
      else rawGl(step);
      if (options.debug) { const e = gl.getError(); if (e) fail('WebGL error 0x' + e.toString(16) + ' at frame ' + i + ' ' + step.op + ' pass ' + step.pass + (step.op === 'draw' ? ' material ' + step.material + ' (' + p.materials[step.material].name + ') call ' + step.cmd : step.fn || '')); }
    }
    const e = gl.getError();
    if (e) fail('WebGL error 0x' + e.toString(16) + ' after frame ' + i);
  };
  let frame = 0;
  let lastAbs = -1;
  let raf = 0;
  let unlisten = null;
  // Round 75: the loop's own state. 30 bad frames in a row is a broken kit, not a hiccup: it stops and says so (the plan's
  // chapter 10: one bad frame is skipped and counted, the loop never stops on its own until the run of errors is real).
  let running = false;
  let bad = 0;
  let fatal = null;
  let contextLost = false;
  const MAX_BAD = 30;
  /** the loop is over for good: stop it, hide the canvas (the kit's poster shows behind it) and tell the page */
  const fatalStop = (message) => {
    fatal = message;
    api.stop();
    try { canvas.style.visibility = 'hidden'; } catch (e) {}
    try {
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function')
        window.dispatchEvent(new CustomEvent('dea-kit-fatal', { detail: { message: message, errors: errors.slice(0, 50) } }));
    } catch (e) {}
  };
  const api = {
    renderer,
    gl,
    pipeline: p,
    errors,
    cameras,
    targets,
    get materials() { return [...materialVariants.values()]; },
    uniforms: uniformSets,
    passes: p.passes,
    inputs,
    /** Round 78: the matrix channels the kit plays (view / projection / model over time) */
    matrixTape,
    /** Round 78: the feedback loops the kit runs live */
    feedback: p.feedback || [],
    /** Round 87: the intro tape, if this kit has one (see replay/intro.ts) */
    get intro() {
      if (!intro) return null;
      const at = playMs();
      return { ms: introMs, from: introFrom, at: at, playing: introOn && !introSkipped && at < introMs };
    },
    /** Round 87: drop to the recorded moment now (a checker that measures the steady state asks for this) */
    skipIntro() {
      if (intro) { introSkipped = true; introAt = nowMs(); }
      return api;
    },
    renderFrames(n = RF) {
      for (let k = 0; k < n; k++) {
        if (animate) stepInputs();
        // Round 89: the hero's own code runs before the passes draw, so the uniforms it writes are this frame's
        if (animate) stepHero();
        let f = frame;
        let blend = null;
        if (tape) {
          let c = tape.step(live.x, live.y);
          if (c >= 0 && RF > 1 && lastAbs >= 0 && (RF + c) % 2 === lastAbs % 2) c++;
          if (c >= 0 && c < TN) f = RF + c;
        }
        // the page was scrolled: the stop nearest to the live (eased) scroll, after the uploads of the stops skipped over
        if (scrollTape && f < RF) {
          const sel = scrollTape.step(live.wheelSeen ? live.wheel : live.scroll, lastAbs, SB);
          if (sel) { for (const cf of sel.catchUp) runFrame(SB + cf, true); f = SB + sel.frame; if (sel.blend) blend = { frame: SB + sel.blend.frame, w: sel.blend.w }; }
        }
        // Round 49: a motion loop recorded at a few frames a second plays smoothly: between two recorded frames every value
        // the two share (uniforms, model matrices, uniform-block and vertex floats, bone textures) is blended by the time
        // already spent on this frame. The jump from the last frame back to the first is blended only when the loop closes
        // on itself (pipeline.json loop.closed, or options.smoothWrap); options.smooth false shows the frames as recorded
        if (looping && f < RF && !blend && options.smooth !== false) {
          const now = nowMs();
          if (!loopNext) loopNext = now + p.loop.ms[f];
          const nx = (f + 1) % RF;
          const w = 1 - (loopNext - now) / p.loop.ms[f];
          if ((nx !== 0 || p.loop.closed || options.smoothWrap) && w > 0) blend = { frame: nx, w: Math.min(1, w) };
        }
        runFrame(f, false, blend);
        bl = null;
        lastAbs = f;
        if (looping && f < RF) {
          // the next frame once this one has been up as long as it was on the site (a slow display skips none: each frame's
          // uploads run in order); a fast one shows it again meanwhile
          const now = nowMs();
          if (!loopNext) loopNext = now + p.loop.ms[f];
          if (now >= loopNext) {
            frame = (f + 1) % RF;
            loopNext = Math.max(loopNext + p.loop.ms[frame], now);
          }
        } else frame = f >= SB ? frame : (f + 1) % RF;
      }
    },
    tape,
    scrollTape,
    start() {
      if (running) return api;
      running = true;
      bad = 0;
      fatal = null;
      const loop = () => {
        if (!running) return;
        // the next frame is booked before this one runs: a throw below costs this frame, never the loop (Round 75)
        raf = requestAnimationFrame(loop);
        try {
          api.renderFrames(1);
          bad = 0;
        } catch (e) {
          bad++;
          // the same failure said once, however many frames it lasts (the count is on the fatal line)
          fail('frame skipped: ' + ((e && e.message) || String(e)));
          if (bad >= MAX_BAD) fatalStop('stopped after ' + bad + ' bad frames in a row: ' + ((e && e.message) || String(e)));
        }
      };
      raf = requestAnimationFrame(loop);
      if (options.listen !== false && typeof window !== 'undefined') {
        const bus = deaBus();
        if (bus) {
          // the recorded scroll tape is keyed by wheel px; a page that scrolls natively is converted with the measured ratio
          try { if (bus.setRatio) bus.setRatio((scrollTape && scrollTape.info.ratio) || 1); } catch (e) {}
          // P1: the page's inputs come from the bus (runtime/bus.ts): pointer, scroll, viewport — and with them the DOM
          // rectangles of the quads, registered here so this scene follows its elements. The runner adds no wheel, scroll
          // or pointer listener of its own: one page, one reading.
          const offs = [];
          for (const b of boxes) {
            try {
              // the site's selector when the kit page carries it, otherwise the element sitting on the recorded rectangle: a
              // kit's markup is DEA's own, so the site's ids are usually not there. Looked up once, and again only if it leaves.
              let el = null;
              offs.push(bus.box(b.key, () => {
                if (el && el.isConnected) return el;
                el = null;
                for (const s of b.selectors || [b.selector]) { const q = document.querySelector(s); if (q) { el = q; break; } }
                if (!el && b.rect && bus.elementForRect) el = bus.elementForRect(b.rect);
                return el;
              }));
            } catch (e) { fail('dom box ' + b.key + ': ' + ((e && e.message) || String(e))); }
          }
          let lastW = 0, lastH = 0;
          const off = bus.subscribe((s) => {
            try {
              const p2 = s.pointer || {};
              const vp2 = s.viewport || { w: innerWidth, h: innerHeight };
              setInput({ x: p2.x, y: p2.y, scroll: s.scroll ? s.scroll.y : 0, wheel: s.scroll ? s.scroll.wheel : 0, width: vp2.w, height: vp2.h });
              const d = s.dom || {};
              for (const k of Object.keys(d)) liveBoxes[k] = d[k];
              // the drawing buffer follows the window, as the page's own canvas would
              if ((vp2.w !== lastW || vp2.h !== lastH) && lastW) {
                if (options.resize !== false) api.fit();
                else resize(vp2.w * (options.pixelRatio || 1), vp2.h * (options.pixelRatio || 1));
              }
              lastW = vp2.w;
              lastH = vp2.h;
            } catch (e) { fail('bus input: ' + ((e && e.message) || String(e))); }
          });
          unlisten = () => { off(); for (const f of offs) { try { f(); } catch (e) {} } };
        } else {
          // a page without the bus (a Framer code component carries this file alone): its own listeners, as before
          const onMove = (e) => { const t = e.touches ? e.touches[0] : e; if (t) setInput({ x: t.clientX / innerWidth, y: t.clientY / innerHeight }); };
          let wheel = 0, native = false;
          const ratio = (scrollTape && scrollTape.info.ratio) || 1;
          const onWheel = (e) => { wheel = Math.max(0, wheel + e.deltaY); if (!native) setInput({ scroll: wheel, wheel }); else setInput({ wheel }); };
          const onScroll = () => { if (scrollY >= Math.max(40, innerHeight * 0.2)) native = true; if (native) setInput({ scroll: scrollY, wheel: scrollY * ratio }); };
          const onResize = () => { setInput({ width: innerWidth, height: innerHeight }); if (options.resize !== false) api.fit(); };
          addEventListener('pointermove', onMove, { passive: true });
          addEventListener('touchmove', onMove, { passive: true });
          addEventListener('wheel', onWheel, { passive: true });
          addEventListener('scroll', onScroll, { passive: true });
          addEventListener('resize', onResize);
          unlisten = () => { for (const [n, f] of [['pointermove', onMove], ['touchmove', onMove], ['wheel', onWheel], ['scroll', onScroll], ['resize', onResize]]) removeEventListener(n, f); };
        }
      }
    },
    stop() {
      running = false;
      bad = 0;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (unlisten) unlisten();
      unlisten = null;
    },
    /** what the loop is doing, for a caller that has to know before it starts it again */
    get running() { return running; },
    /** set when the loop gave up (30 bad frames in a row); the message is on screen through the page's error boundary */
    get fatal() { return fatal; },
    /** true between webglcontextlost and webglcontextrestored */
    get contextLost() { return contextLost; },
    /** the live inputs as they are now, so a rebuild after a context restore carries on where the page was */
    getInput() {
      const o = { x: live.x, y: live.y, scroll: live.scroll, width: live.width, height: live.height };
      if (live.wheelSeen) o.wheel = live.wheel;
      return o;
    },
    /** drive the input yourself: x, y (0..1 of the window), scroll (px), width, height (CSS px) */
    setInput,
    /** resize the drawing buffer, the screen-sized render targets and the cameras' aspect */
    resize,
    /** fit the canvas to its element's size on screen (what a window resize calls) */
    fit() { const r = canvas.getBoundingClientRect(); if (r.width && r.height) resize(r.width * (options.pixelRatio || 1), r.height * (options.pixelRatio || 1)); },
    get size() { return { w: size.w, h: size.h }; },
    /** Round 89: the hero modules — the plan, the ones running, the ones that stopped (a stopped one leaves its pass on the tape) */
    hero,
    setPassEnabled(i, on) { if (on) passOff.delete(i); else passOff.add(i); },
    setUniform(materialIndex, name, v) { setUniform(uniformSets[materialIndex], name, v); p.materials[materialIndex].uniforms[name] = v; },
  };
  kitApi = api;
  publish();

  // ---- WebGL context loss (Round 75) -----------------------------------------------------------------------------------
  // The browser takes the GPU back on its own: a driver reset, too many contexts, a laptop waking. The site's own three.js
  // renderer does this, so the kit does too: preventDefault asks the browser for a restore event, the loop stops, and on the
  // restore the caller rebuilds the render graph from pipeline.json (mountRebuild does it) and carries on with the inputs the
  // page had. Nothing is guessed: the graph, its bytes and its passes all come from the recording.
  const onLost = (e) => {
    try { e.preventDefault(); } catch (x) {}
    contextLost = true;
    api.stop();
    fail('WebGL context lost: the render loop is stopped until the browser restores it');
    try {
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('dea-kit-contextlost'));
    } catch (x) {}
    if (options.onContextLost) { try { options.onContextLost(); } catch (x) {} }
  };
  const onRestored = () => {
    contextLost = false;
    // the page can stop showing its "waiting for the context" state: the loop is about to run again
    try {
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('dea-kit-contextrestored'));
    } catch (x) {}
    if (options.onContextRestored) {
      try { options.onContextRestored(api.getInput()); return; } catch (e) { fail('context restored, but rebuilding failed: ' + ((e && e.message) || String(e))); }
    }
    fail('WebGL context restored: the canvas is empty; mount it again to rebuild the render graph');
  };
  if (canvas && typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('webglcontextlost', onLost, false);
    canvas.addEventListener('webglcontextrestored', onRestored, false);
  }
  api.removeContextListeners = () => {
    if (!canvas || typeof canvas.removeEventListener !== 'function') return;
    canvas.removeEventListener('webglcontextlost', onLost, false);
    canvas.removeEventListener('webglcontextrestored', onRestored, false);
  };
  /** stop the loop for good and let go of the canvas listeners (a React unmount, a page change) */
  api.dispose = () => {
    api.stop();
    api.removeContextListeners();
    try { renderer.dispose(); } catch (e) {}
  };
  return api;
}

export async function mountRebuild(el = document.body, options = {}) {
  const data = await loadPipeline(options.base || './rebuild/');
  const b = data.pipeline.canvas;
  const c = document.createElement('canvas');
  const vp = data.pipeline.viewport;
  // a canvas that filled the window when DEA recorded it fills the window here too, and follows its size
  const full = vp && b.x <= 1 && b.y <= 1 && Math.abs(b.cssW - vp.w) <= 2 && Math.abs(b.cssH - vp.h) <= 2;
  c.style.cssText = full
    // Round 86: a window-filling canvas fills the element that holds it (a kit's stage, which keeps the recorded framing at
    // any window size), not the window: a fixed canvas escaped its stage and covered the page's own text.
    ? 'position:absolute;pointer-events:none;left:0;top:0;width:100%;height:100%'
    : 'position:absolute;pointer-events:none;left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.cssW + 'px;height:' + b.cssH + 'px';
  if (!full) options = Object.assign({ resize: false }, options);
  el.appendChild(c);

  // Round 75: the canvas can lose its context and get it back, and the GL objects are gone with it. So the mount owns the
  // rebuild and can make a new one from the same pipeline.json; the object it returns reads through to the live one, so a
  // caller that held rb.renderer or rb.stop() keeps working after a restore.
  let current = null;
  let input = {};
  let stopped = false;
  let lost = false;
  const make = () =>
    Object.assign({}, options, {
      onContextLost: () => { lost = true; if (current) { try { input = current.getInput(); } catch (e) {} } },
      onContextRestored: () => {
        lost = false;
        if (stopped) return;
        // the event fires while the browser is still putting the canvas back together: rebuild on the next task, not inside it
        setTimeout(() => { if (!stopped) rebuild(input); }, 0);
      },
    });
  const rebuild = (carry) => {
    if (current) { try { current.stop(); } catch (e) {} try { current.dispose(); } catch (e) {} }
    current = createRebuild(c, data, make());
    if (carry) { try { current.setInput(carry); } catch (e) {} }
    if (full && !options.once) current.fit();
    if (options.once) current.renderFrames();
    else current.start();
    c.style.visibility = '';
    return current;
  };
  rebuild(input);

  const ctl = {
    get rebuild() { return current; },
    get renderer() { return current.renderer; },
    get gl() { return current.gl; },
    get pipeline() { return current.pipeline; },
    get errors() { return current.errors; },
    get materials() { return current.materials; },
    get uniforms() { return current.uniforms; },
    get cameras() { return current.cameras; },
    get passes() { return current.passes; },
    get tape() { return current.tape; },
    get scrollTape() { return current.scrollTape; },
    /** Round 89: the hero modules running (or stopped) in the live rebuild */
    get hero() { return current.hero; },
    get size() { return current.size; },
    get running() { return current.running; },
    get fatal() { return current.fatal; },
    get contextLost() { return lost || current.contextLost; },
    /** the canvas the graph is drawn into (the same one across a context restore) */
    canvas: c,
    renderFrames(n) { return current.renderFrames(n); },
    start() { stopped = false; return current.start(); },
    stop() { stopped = true; if (current) current.stop(); },
    dispose() { stopped = true; if (current) current.dispose(); },
    setInput(o) { input = Object.assign(input, o); return current.setInput(o); },
    getInput() { return current.getInput(); },
    resize(w, h) { return current.resize(w, h); },
    fit() { return current.fit(); },
    setPassEnabled(i, on) { return current.setPassEnabled(i, on); },
    setUniform(idx, name, v) { return current.setUniform(idx, name, v); },
  };

  // a handle for the page: DEA's own live check (and anyone in the console) reads the mounted rebuild here, beside the kit's
  // error list on window.__deaKit (Round 75). The uniform sets are the live ones every frame writes.
  try { if (typeof window !== 'undefined') { const k = (window.__deaKit = window.__deaKit || {}); k.rebuild = ctl; } } catch (e) {}
  return ctl;
}
`;
