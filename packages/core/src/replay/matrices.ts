/**
 * Round 78 (P2 of the Playback plan): the matrix time tape. Round 66 gave scalar uniforms a timeline — a tweened uProgress
 * plays on from the recorded moment — and left camera and model matrices where the recording put them: one value per frame,
 * pinned live to the scored frame, so the camera that pulled back over an intro stayed where it was at that instant.
 * A matrix is now a channel on the time tape like a float:
 *   - measured: the live trace's own series of the uniform (trace.ts records a matrix uniform's whole value every 150 ms), so
 *     the camera or the model keeps moving past the recorded moment for as long as DEA watched the page;
 *   - captured: the recording's frames, with their timing, when they are a timed sequence (a motion loop).
 * The recorded frame is the anchor: every sample is applied as `recorded x inverse(anchor) x sample(t)`, a correction that is
 * the identity at the recorded moment, so the picture DEA scored does not move and only what came after it does. In between
 * two samples an affine matrix turns as a rotation (quaternion nlerp, scale lerp, translation lerp) instead of averaging its
 * numbers, so a camera never shears or shrinks. Values are never invented: a channel with no sample past the recorded moment
 * is dropped, and a series whose samples jump between matrices (a program that draws many objects sets one `modelMatrix`
 * once per object, so the trace's samples land on whichever drew last) is left out by name rather than guessed at.
 */

import { shaderKey, type UniformTrace } from '../debug/trace.ts';

export type MatrixKind = 'view' | 'projection' | 'model' | 'modelview' | 'normal' | 'other';

/** what a matrix uniform is, from its name (three.js's own names; a site's custom matrix is 'other' unless it names one) */
export function matrixKindOf(uniform: string): MatrixKind {
  const n = uniform.replace(/[^a-z]/gi, '').toLowerCase();
  if (n === 'viewmatrix' || n === 'cameramatrixworldinverse') return 'view';
  if (n === 'projectionmatrix' || n === 'cameraprojectionmatrix') return 'projection';
  if (n === 'modelmatrix' || n === 'matrixworld') return 'model';
  if (n === 'modelviewmatrix') return 'modelview';
  if (n === 'normalmatrix') return 'normal';
  return 'other';
}

/** a camera matrix is one per program; a model matrix is one per draw of it */
export const isCameraMatrix = (kind: MatrixKind): boolean => kind === 'view' || kind === 'projection';

export interface MatrixChannel {
  /** the recording's program id */
  program: number;
  uniform: string;
  kind: MatrixKind;
  /** which draw's copy of this uniform it is (the frame's draw ordinal): 0 for a camera matrix, -1 for any draw */
  k: number;
  /**
   * Round 81: `k` is the draw's ordinal inside its own program (a per-draw model matrix), not the frame's ordinal. A site that
   * sorts its draws moves an object from one frame ordinal to another, so only the per-program number stays with it.
   */
  pk?: boolean;
  /** for a camera matrix, the camera of the recording it belongs to (a program can draw with more than one) */
  cam?: number;
  /** elements: 16 for a mat4, 9 for a mat3 */
  n: 9 | 16;
  /** ms from the recorded moment (negative: before it) */
  t: number[];
  /** the matrix at each t, column-major, as GL stores it */
  m: number[][];
  /** recorded x inverse(anchor): the identity at the recorded moment, so the scored frame is unchanged */
  corr: number[];
  /** where the series came from: the live trace (measured) or the recording's own timed frames (captured) */
  src: 'measured' | 'captured';
  /** for a captured channel, the material index its draws use */
  material?: number;
  /** how close the nearest sample came to the recorded matrix, 0..1 */
  fit: number;
  /**
   * Round 82: the program this channel was measured on, when the channel plays it on another program's draws too (a pass that
   * renders the same objects in a space shifted by one translation). The values are still that owner's measured series; only
   * the wiring is DEA's, so the report can say where it came from.
   */
  carriedFrom?: number;
}

/**
 * A matrix the recording holds for a uniform on the scored frame, and where it came from: the camera a draw used (view and
 * projection), the draw's ordinal in its frame (a model matrix). The channel carries it, so a program that draws with two
 * cameras or several objects only has its tape applied where the matrix really was.
 */
export interface MatrixCandidate {
  m: number[];
  cam?: number;
  /** the draw's ordinal in the frame (the runner's step._ord) */
  k?: number;
}

// ---- small matrix arithmetic (column-major, as GL stores them) ---------------------------------------------------------

export function matMul(a: number[], b: number[], n: 9 | 16): number[] {
  const out = new Array<number>(n).fill(0);
  const s = n === 16 ? 4 : 3;
  for (let c = 0; c < s; c++)
    for (let r = 0; r < s; r++) {
      let v = 0;
      for (let k = 0; k < s; k++) v += a[k * s + r] * b[c * s + k];
      out[c * s + r] = v;
    }
  return out;
}

/** inverse of an affine 4x4 (rotation/scale + translation) or a 3x3; null for anything else */
export function matInverse(a: number[], n: 9 | 16): number[] | null {
  if (n === 9) {
    const [a00, a10, a20, a01, a11, a21, a02, a12, a22] = a;
    const det = a00 * (a11 * a22 - a21 * a12) - a01 * (a10 * a22 - a20 * a12) + a02 * (a10 * a21 - a20 * a11);
    if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
    const i = 1 / det;
    return [
      (a11 * a22 - a21 * a12) * i,
      (a20 * a12 - a10 * a22) * i,
      (a10 * a21 - a20 * a11) * i,
      (a21 * a02 - a01 * a22) * i,
      (a00 * a22 - a20 * a02) * i,
      (a20 * a01 - a00 * a21) * i,
      (a01 * a12 - a11 * a02) * i,
      (a10 * a02 - a00 * a12) * i,
      (a00 * a11 - a10 * a01) * i,
    ];
  }
  if (!isAffine(a)) return null;
  // the 3x3 block and its translation, inverted as a rigid/scale transform
  const r = matInverse([a[0], a[1], a[2], a[4], a[5], a[6], a[8], a[9], a[10]], 9);
  if (!r) return null;
  const tx = a[12];
  const ty = a[13];
  const tz = a[14];
  return [
    r[0],
    r[1],
    r[2],
    0,
    r[3],
    r[4],
    r[5],
    0,
    r[6],
    r[7],
    r[8],
    0,
    -(r[0] * tx + r[3] * ty + r[6] * tz),
    -(r[1] * tx + r[4] * ty + r[7] * tz),
    -(r[2] * tx + r[5] * ty + r[8] * tz),
    1,
  ];
}

/** a 4x4 whose last row is (0, 0, 0, 1): a position, a rotation and a scale, nothing else */
export function isAffine(a: number[]): boolean {
  return Math.abs(a[3]) < 1e-6 && Math.abs(a[7]) < 1e-6 && Math.abs(a[11]) < 1e-6 && Math.abs(a[15] - 1) < 1e-6 && a.length === 16;
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: number[]) => Math.sqrt(dot(a, a));

/** quaternion (x, y, z, w) of the rotation in a column-major 4x4's 3x3 block, given its column scales */
function quatOf(m: number[], s: number[]): number[] {
  const r = [m[0] / s[0], m[1] / s[0], m[2] / s[0], m[4] / s[1], m[5] / s[1], m[6] / s[1], m[8] / s[2], m[9] / s[2], m[10] / s[2]];
  const [m00, m10, m20, m01, m11, m21, m02, m12, m22] = r;
  const tr = m00 + m11 + m22;
  let x: number;
  let y: number;
  let z: number;
  let w: number;
  if (tr > 0) {
    const t = Math.sqrt(tr + 1) * 2;
    w = 0.25 * t;
    x = (m21 - m12) / t;
    y = (m02 - m20) / t;
    z = (m10 - m01) / t;
  } else if (m00 > m11 && m00 > m22) {
    const t = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / t;
    x = 0.25 * t;
    y = (m01 + m10) / t;
    z = (m02 + m20) / t;
  } else if (m11 > m22) {
    const t = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / t;
    x = (m01 + m10) / t;
    y = 0.25 * t;
    z = (m12 + m21) / t;
  } else {
    const t = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / t;
    x = (m02 + m20) / t;
    y = (m12 + m21) / t;
    z = 0.25 * t;
  }
  const ql = Math.hypot(x, y, z, w) || 1;
  return [x / ql, y / ql, z / ql, w / ql];
}

/** the 3x3 rotation block of a quaternion, column-major */
function quatToMat3([x, y, z, w]: number[]): number[] {
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  return [1 - (yy + zz), xy + wz, xz - wy, xy - wz, 1 - (xx + zz), yz + wx, xz + wy, yz - wx, 1 - (xx + yy)];
}

function quatLerp(a: number[], b: number[], w: number): number[] {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1; // the short way round
  d = Math.abs(d);
  // between two samples 150 ms apart a straight lerp is inside a thousandth of a slerp; the normalisation keeps it a rotation
  const q = [a[0] + (b[0] * s - a[0]) * w, a[1] + (b[1] * s - a[1]) * w, a[2] + (b[2] * s - a[2]) * w, a[3] + (b[3] * s - a[3]) * w];
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}

/**
 * A value between two samples of a matrix channel: an affine 4x4 turns as a rotation with its scale and position lerped, so
 * nothing shears; anything else (a projection, a 3x3 normal matrix) is blended number by number.
 */
export function blendMatrix(a: number[], b: number[], w: number, n: 9 | 16): number[] {
  if (w <= 0) return a.slice();
  if (w >= 1) return b.slice();
  if (n === 16 && isAffine(a) && isAffine(b)) {
    const sa = [len([a[0], a[1], a[2]]), len([a[4], a[5], a[6]]), len([a[8], a[9], a[10]])];
    const sb = [len([b[0], b[1], b[2]]), len([b[4], b[5], b[6]]), len([b[8], b[9], b[10]])];
    if (sa.every((x) => x > 1e-9) && sb.every((x) => x > 1e-9)) {
      const q = quatLerp(quatOf(a, sa), quatOf(b, sb), w);
      const R = quatToMat3(q);
      const s = [sa[0] + (sb[0] - sa[0]) * w, sa[1] + (sb[1] - sa[1]) * w, sa[2] + (sb[2] - sa[2]) * w];
      return [
        R[0] * s[0],
        R[1] * s[0],
        R[2] * s[0],
        0,
        R[3] * s[1],
        R[4] * s[1],
        R[5] * s[1],
        0,
        R[6] * s[2],
        R[7] * s[2],
        R[8] * s[2],
        0,
        a[12] + (b[12] - a[12]) * w,
        a[13] + (b[13] - a[13]) * w,
        a[14] + (b[14] - a[14]) * w,
        1,
      ];
    }
  }
  return a.map((x, i) => x + (b[i] - x) * w);
}

/** the sample nearest `ms`, and its neighbours: [a, b, weight] */
export function sampleAt(t: number[], ms: number): [number, number, number] | null {
  if (!t.length) return null;
  if (t.length === 1) return [0, 0, 0];
  if (ms <= t[0]) return [0, 0, 0];
  if (ms >= t[t.length - 1]) return [t.length - 1, t.length - 1, 0];
  let lo = 0;
  let hi = t.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t[mid] <= ms) lo = mid;
    else hi = mid;
  }
  return [lo, hi, (ms - t[lo]) / (t[hi] - t[lo] || 1)];
}

/** the matrix a channel holds at `ms` from the recorded moment, corrected onto the recorded matrix (null: none) */
export function matrixAt(ch: Pick<MatrixChannel, 't' | 'm' | 'corr' | 'n'>, ms: number): number[] | null {
  const s = sampleAt(ch.t, ms);
  if (!s) return null;
  const v = blendMatrix(ch.m[s[0]], ch.m[s[1]], s[2], ch.n);
  return matMul(ch.corr, v, ch.n);
}

const frobenius = (a: number[], b: number[]): number => {
  let s = 0;
  let scale = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = a[i] - b[i];
    s += d * d;
  }
  for (let i = 0; i < b.length; i++) scale += b[i] * b[i];
  return Math.sqrt(s) / (Math.sqrt(scale) || 1);
};

const sameMatrix = (a: number[], b: number[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

export interface MatrixTapeReport {
  channels: MatrixChannel[];
  /** the recorded moment on the trace's clock (median over channels), or null */
  at: number | null;
  /** matrix uniforms the trace saw move whose recorded matrix never came near a sample */
  missed: string[];
  /** matrix uniforms whose samples jump between matrices (several objects draw with one uniform): no single series to follow */
  ambiguous: string[];
  /** matrix uniforms whose series ended at the recorded moment: nothing after it to play */
  ended: string[];
  /** matrix uniforms the trace saw, that no recorded program uses */
  unmatched: number;
}

/**
 * Matrix channels from the live trace. A trace matrix uniform finds its program by shaderKey (the two are separate loads of
 * the page) and the matrices the recording holds for it on the scored frame; the sample nearest the recorded matrix is the
 * recorded moment. The series from that sample on becomes the tape. A uniform with more than one distinct recorded matrix
 * (several objects' `modelMatrix` under one program) has no single series in the trace and is left out by name.
 */
export function matrixChannelsFromTrace(
  uniforms: Array<Pick<UniformTrace, 'name' | 'fn' | 'seriesM' | 'programKey'>>,
  programs: Array<{ id: number; shaders: Array<{ src: string }> }>,
  recorded: (program: number, uniform: string) => MatrixCandidate[],
  /**
   * Round 87: with `intro` the tape carries the samples from the page's own load too, on that clock (ms since its load), so
   * a camera that pulled back over the intro plays; a channel that only moved before the recorded moment is kept. Without
   * it the tape starts at the recorded moment, as before.
   */
  opts: { minMove?: number; tol?: number; intro?: boolean; at?: number } = {},
): MatrixTapeReport {
  const tol = opts.tol ?? 0.05;
  const minMove = opts.minMove ?? 0.002;
  const byKey = new Map<string, number[]>();
  for (const p of programs) {
    const k = shaderKey(p.shaders.map((s) => s.src));
    byKey.set(k, [...(byKey.get(k) ?? []), p.id]);
  }
  const channels: MatrixChannel[] = [];
  const missed: string[] = [];
  const ambiguous: string[] = [];
  const ended: string[] = [];
  let unmatched = 0;
  const anchors: number[] = [];
  for (const u of uniforms) {
    if (!u.seriesM || u.seriesM.length < 3) continue;
    const n: 9 | 16 = u.fn === 'uniformMatrix3fv' ? 9 : u.fn === 'uniformMatrix4fv' ? 16 : u.seriesM[0][1].length === 9 ? 9 : 16;
    // the series has to move at all
    const base = u.seriesM[0][1];
    const moved = u.seriesM.some(([, v]) => !sameMatrix(v, base));
    if (!moved) continue;
    const ids = u.programKey ? byKey.get(u.programKey) : undefined;
    if (!ids?.length) {
      unmatched++;
      continue;
    }
    for (const program of ids) {
      const cands = recorded(program, u.name).filter((c) => c.m.length === n && c.m.every((x) => Number.isFinite(x)));
      if (!cands.length) continue;
      // One series has to be one matrix over time. A program that draws many objects sets modelMatrix once per object, and
      // the trace's 150 ms samples land on whichever object drew last: the samples jump back and forth between the objects'
      // matrices (a value repeats one only a few samples earlier), and a cut in a scene jumps. Such a series cannot be followed
      // whatever its first value looked like, so it is left out and named.
      const vals = u.seriesM.map((s) => s[1]);
      const repeats = vals.filter((v, i) => i >= 2 && vals.slice(Math.max(0, i - 6), i - 1).some((o) => sameMatrix(o, v))).length;
      const steps = vals.slice(1).map((v, i) => frobenius(v, vals[i]));
      const cuts = steps.filter((d) => d > 0.5).length;
      if (repeats / vals.length > 0.3 || (steps.length && cuts / steps.length > 0.2)) {
        if (!ambiguous.includes(u.name)) ambiguous.push(u.name);
        continue;
      }
      // the recorded matrix the series comes nearest, over every matrix the program holds for this uniform (a program can draw
      // with several cameras, or several objects). The sample nearest it is the recorded moment; the correction recorded x
      // inverse(sample) is the identity there, so the scored frame is exact whatever the distance was.
      const distinct = cands.filter((c, i) => cands.findIndex((o) => sameMatrix(o.m, c.m)) === i);
      const pos = steps.filter((d) => d > 0).sort((a, b) => a - b);
      const medStep = pos.length ? pos[pos.length >> 1] : 0;
      const tolEff = Math.max(tol, medStep * 2);
      let best = -1;
      let bestD = Infinity;
      let pick = distinct[0];
      for (const cand of distinct) {
        u.seriesM.forEach(([, v], i) => {
          const d = frobenius(v, cand.m);
          if (d < bestD) {
            bestD = d;
            best = i;
            pick = cand;
          }
        });
      }
      if (best < 0 || bestD > tolEff) {
        if (!missed.includes(u.name)) missed.push(u.name);
        continue;
      }
      const rec = pick.m;
      const anchor = u.seriesM[best];
      const t: number[] = [];
      const m: number[][] = [];
      // Round 87: from the page's load when the intro plays; otherwise from the recorded moment (the older contract)
      // @evidence measured: the matrix at each sample is the trace's own; @evidence glue: corr maps it onto the recorded matrix
      for (let i = opts.intro ? 0 : best; i < u.seriesM.length; i++) {
        const [ms, v] = u.seriesM[i];
        if (m.length && sameMatrix(m[m.length - 1], v)) continue;
        t.push(Math.round(opts.intro ? ms : ms - anchor[0]));
        m.push(v.slice());
      }
      const movedAfter = frobenius(m[m.length - 1], anchor[1]) > minMove;
      // Round 87: an intro channel may move only *before* the recorded moment (a camera pulling back and settling on the
      // scored frame); what it has to do is move somewhere, on the page's clock
      const movedAny = m.some((v) => frobenius(v, m[0]) > minMove);
      const spanMs = (t[t.length - 1] ?? 0) - (t[0] ?? 0);
      const plays = opts.intro ? movedAny && spanMs >= 150 : movedAfter && (t[t.length - 1] ?? 0) >= 150;
      if (m.length < 2 || !plays) {
        if (!ended.includes(u.name)) ended.push(u.name);
        continue;
      }
      const inv = matInverse(anchor[1], n);
      if (!inv) continue;
      const kind = matrixKindOf(u.name);
      channels.push({
        program,
        uniform: u.name,
        kind,
        k: isCameraMatrix(kind) ? 0 : (pick.k ?? -1),
        ...(pick.cam != null ? { cam: pick.cam } : {}),
        n,
        t,
        m,
        corr: matMul(rec, inv, n),
        src: 'measured',
        fit: Math.round((1 - bestD) * 1000) / 1000,
      });
      anchors.push(anchor[0]);
    }
  }
  const at = anchors.length ? anchors.sort((a, b) => a - b)[anchors.length >> 1] : null;
  return { channels, at, missed, ambiguous, ended, unmatched };
}

/**
 * Matrix channels from the recording's own frames: `ms[i]` is how long frame i stayed up. A frame's draws carry their model
 * matrix, and the camera each draw used carries its view and projection, so a timed recording (a motion loop, --frames 3 or
 * more) is a matrix tape in itself. The last frame is the recorded moment (t = 0).
 */
export function matrixChannelsFromFrames(
  frames: Array<{
    steps: Array<{ op?: string; material?: number; camera?: number | null; model?: number[]; _ord?: number }>;
  }>,
  cameras: Array<{ view: number[]; projection: number[] }>,
  ms: number[],
  programOf: (material: number) => number | undefined,
): MatrixChannel[] {
  const n = frames.length;
  if (n < 2) return [];
  const t: number[] = [];
  let acc = 0;
  for (let i = n - 1; i >= 0; i--) {
    t[i] = -acc;
    acc += ms[i + 1] ?? ms[i] ?? 0;
  }
  t[n - 1] = 0;
  const identity = (k: 9 | 16): number[] => new Array<number>(k).fill(0).map((_, i) => (i % ((k === 16 ? 4 : 3) + 1) === 0 ? 1 : 0));
  const out: MatrixChannel[] = [];
  // the camera a program draws with, when the recording used more than one value
  const camOf = new Map<string, MatrixChannel>();
  const modelOf = new Map<string, MatrixChannel>();
  frames.forEach((fr, fi) => {
    let ord = -1;
    for (const s of fr.steps) {
      if (s.op !== 'draw' || s.material == null) continue;
      ord = s._ord != null ? s._ord : ord + 1;
      const prog = programOf(s.material);
      if (prog == null) continue;
      const cam = s.camera != null ? cameras[s.camera] : null;
      if (cam) {
        for (const [name, kind, value] of [
          ['viewMatrix', 'view', cam.view],
          ['projectionMatrix', 'projection', cam.projection],
        ] as const) {
          if (!value || value.length !== 16) continue;
          // the recording's cameras are one per distinct matrix, so a camera that moved across the frames is two camera ids:
          // the channel follows the uniform, not the id, and carries no camera of its own (the frame played uses its own)
          const key = `${s.material}|${name}`;
          let ch = camOf.get(key);
          if (!ch) {
            ch = { program: prog, uniform: name, kind, k: 0, n: 16, t: [], m: [], corr: identity(16), src: 'captured', fit: 1, material: s.material };
            camOf.set(key, ch);
          }
          if (ch.t.length > fi) continue;
          ch.t.push(t[fi] ?? 0);
          ch.m.push(value.slice());
        }
      }
      if (s.model && s.model.length === 16) {
        const key = `${s.material}|${ord}`;
        let ch = modelOf.get(key);
        if (!ch) {
          ch = {
            program: prog,
            uniform: 'modelMatrix',
            kind: 'model',
            k: ord,
            n: 16,
            t: [],
            m: [],
            corr: identity(16),
            src: 'captured',
            fit: 1,
            material: s.material,
          };
          modelOf.set(key, ch);
        }
        if (ch.t.length > fi) continue;
        ch.t.push(t[fi] ?? 0);
        ch.m.push(s.model.slice());
      }
    }
  });
  for (const ch of [...camOf.values(), ...modelOf.values()]) {
    const distinct = ch.m.filter((v, i) => ch.m.findIndex((o) => sameMatrix(o, v)) === i);
    if (ch.m.length !== n || distinct.length < 2) continue; // nothing moved across the recording
    out.push(ch);
  }
  return out;
}

/** a 4x4 that only moves: the translation (x, y, z) as a GL matrix */
export function translationMatrix(v: number[]): number[] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1];
}

/**
 * `a × inverse(b)` when that is a pure translation (no turn, no scale), as the vector it moves by; null otherwise.
 * lusion.co renders its crosses twice into one depth-tested pass, the two copies a constant distance apart (the site's
 * camera-relative trick), so the matrix that takes one copy's space to the other's is exactly a translation.
 */
export function pureShiftOf(a: number[], b: number[]): number[] | null {
  if (a.length !== 16 || b.length !== 16) return null;
  const ib = matInverse(b, 16);
  if (!ib) return null;
  const m = matMul(a, ib, 16);
  if (!Number.isFinite(m[12]) || !Number.isFinite(m[13]) || !Number.isFinite(m[14])) return null;
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (Math.abs(m[c * 4 + r] - (c === r ? 1 : 0)) > 2e-3) return null;
  if (Math.abs(m[15] - 1) > 2e-3) return null;
  return [m[12], m[13], m[14]];
}

/** the 3x3 block of an affine 4x4, rounded so two drawings of one object compare equal despite float noise */
const rotKey = (m: number[]): string => [0, 1, 2, 4, 5, 6, 8, 9, 10].map((i) => Math.round(m[i] * 1000) / 1000).join(',');

/** one draw of a recorded frame, as the carry step needs it */
interface RecordedDraw {
  program: number;
  cam: number | null;
  model: number[] | null;
  /** the draw's ordinal inside its program (the runner's step._pord) */
  pord: number;
}

/** a program pair of one frame that draws the same objects a constant distance apart */
export interface ShiftedPassPair {
  frame: number;
  from: number;
  to: number;
  draws: number;
  shift: number[];
}

/** a camera pair that is one camera seen in two spaces */
export interface ShiftedCameraPair {
  from: number;
  to: number;
  shift: number[];
}

export interface CarriedChannels {
  channels: MatrixChannel[];
  passes: ShiftedPassPair[];
  cameras: ShiftedCameraPair[];
}

/**
 * Round 82: the same scene in two spaces. lusion.co draws its 22 crosses twice per frame in one depth-tested pass: a far copy
 * (program #85, camera 0) and a near copy (program #87, camera 1), a constant pure-z translation apart (objects +22.576,
 * camera −22.576). Round 81's tape moved the near copy's camera and draws and left the far copy at the recorded frame, so the
 * far copy's stale depth rejected the moved colour and the crosses tore into flat shards at any t > 0.
 *
 * A measured channel is therefore carried to the sibling owner: when two programs of one frame draw the same objects — the
 * recorded 3x3 blocks equal and every pair's translation difference one common vector (22 of 22 pairs at 0/0/22.576 on
 * lusion.co) — each channel of one is copied onto the other's draw ordinal with `corr' = shift × corr`, so both copies move by
 * the same motion and the depth buffer stays true. A camera pair whose recorded views differ by one pure translation and agree
 * on the projection is one camera seen in both spaces: its view channel is copied under every program that draws with the
 * sibling camera. Nothing is invented: the shift comes from the recording, a pair that is not one clean offset is left alone,
 * and an owner with its own measured channel keeps it. The kit looks a channel up by the step's own program, so the copy
 * carries that program.
 */
export function carryAcrossShiftedPasses(input: {
  channels: MatrixChannel[];
  frames: Array<{ steps: Array<{ op?: string; material?: number; camera?: number | null; model?: number[] | null }> }>;
  materials: Array<{ program?: number }>;
  cameras: Array<{ view?: number[]; projection?: number[] }>;
}): CarriedChannels {
  const { channels, frames, materials, cameras } = input;
  const extra: MatrixChannel[] = [];
  const passes: ShiftedPassPair[] = [];
  const camPairs: ShiftedCameraPair[] = [];
  const alpha = 5e-3;
  const drawsOf = frames.map((fr) => {
    const out: RecordedDraw[] = [];
    const per = new Map<number, number>();
    for (const s of fr.steps) {
      if (s.op !== 'draw' || s.material == null) continue;
      const program = materials[s.material]?.program;
      if (program == null) continue;
      const pord = per.get(program) ?? 0;
      per.set(program, pord + 1);
      out.push({ program, cam: s.camera ?? null, model: s.model && s.model.length === 16 ? s.model : null, pord });
    }
    return out;
  });
  // which programs draw with each camera: a view channel is looked up by the step's own program
  const progsOfCam = new Map<number, Set<number>>();
  for (const ds of drawsOf)
    for (const d of ds)
      if (d.cam != null) {
        if (!progsOfCam.has(d.cam)) progsOfCam.set(d.cam, new Set());
        progsOfCam.get(d.cam)?.add(d.program);
      }

  // 1. one camera in two spaces: the same projection, the views one pure translation apart
  // an owner that already has a channel of its own keeps it: a measured series wins over a carried copy. A per-draw owner is
  // recognised by its own ordinal (`pk`), never by a frame ordinal a captured channel happens to carry.
  const has = (ch: MatrixChannel) =>
    channels.some((x) => {
      if (x.program !== ch.program || x.uniform !== ch.uniform || x.kind !== ch.kind) return false;
      if (ch.pk) return x.pk === true && x.k === ch.k;
      if (ch.kind === 'view') return x.cam === ch.cam;
      return x.k === ch.k;
    });
  for (let i = 0; i < cameras.length; i++)
    for (let j = 0; j < i; j++) {
      const a = cameras[i];
      const b = cameras[j];
      if (!a?.view || !b?.view || !a.projection || !b.projection) continue;
      if (a.projection.length !== b.projection.length) continue;
      if (a.projection.some((x, n) => Math.abs(x - (b.projection as number[])[n]) > 1e-6)) continue;
      const shift = pureShiftOf(a.view, b.view);
      if (!shift || len(shift) < 1e-3) continue;
      camPairs.push({ from: j, to: i, shift });
      for (const [from, to, d] of [
        [j, i, shift],
        [i, j, shift.map((x) => -x)],
      ] as const) {
        for (const ch of channels) {
          if (ch.kind !== 'view' || ch.cam !== from) continue;
          for (const program of progsOfCam.get(to) ?? []) {
            const copy: MatrixChannel = { ...ch, program, cam: to, corr: matMul(translationMatrix(d), ch.corr, 16), carriedFrom: from };
            if (has(copy) || extra.some((x) => x.program === copy.program && x.uniform === copy.uniform && x.cam === copy.cam)) continue;
            extra.push(copy);
          }
        }
      }
    }

  // 2. the same object in another program of the same frame: equal 3x3 blocks and one common offset
  for (let fi = drawsOf.length - 1; fi >= 0; fi--) {
    const ds = drawsOf[fi];
    const byProg = new Map<number, RecordedDraw[]>();
    for (const d of ds)
      if (d.model) {
        if (!byProg.has(d.program)) byProg.set(d.program, []);
        byProg.get(d.program)?.push(d);
      }
    const progs = [...byProg.keys()];
    for (const from of progs) {
      const src = byProg.get(from) as RecordedDraw[];
      if (!src.length) continue;
      const rots = src.map((d) => rotKey(d.model as number[]));
      if (new Set(rots).size !== rots.length) continue; // two objects in one frame cannot be told apart by their turn
      for (const to of progs) {
        if (to === from) continue;
        const dst = byProg.get(to) as RecordedDraw[];
        if (dst.length !== src.length) continue;
        const map = new Map<number, { pord: number; shift: number[] }>();
        let ok = true;
        for (const d of src) {
          const k = rotKey(d.model as number[]);
          const hit = dst.filter((x) => rotKey(x.model as number[]) === k);
          if (hit.length !== 1) {
            ok = false;
            break;
          }
          // the matrix that takes the drawing in this space to the other one's: other x inverse(this)
          const shift = pureShiftOf(hit[0].model as number[], d.model as number[]);
          if (!shift) {
            ok = false;
            break;
          }
          map.set(d.pord, { pord: hit[0].pord, shift });
        }
        if (!ok) continue;
        const shifts = [...map.values()].map((m) => m.shift);
        const one = shifts.every((s) => s.every((x, n) => Math.abs(x - shifts[0][n]) <= alpha * Math.max(1, Math.abs(shifts[0][n]))));
        if (!one || len(shifts[0]) < 1e-3) continue;
        passes.push({ frame: fi, from, to, draws: src.length, shift: shifts[0] });
        const T = translationMatrix(shifts[0]);
        for (const ch of channels) {
          if (!ch.pk || ch.program !== from || (ch.kind !== 'model' && ch.kind !== 'modelview')) continue;
          const m = map.get(ch.k);
          if (!m) continue;
          const copy: MatrixChannel = { ...ch, program: to, k: m.pord, corr: matMul(T, ch.corr, 16), carriedFrom: from };
          if (has(copy) || extra.some((x) => x.pk && x.program === copy.program && x.k === copy.k && x.uniform === copy.uniform)) continue;
          extra.push(copy);
        }
        break;
      }
    }
  }
  return { channels: extra, passes, cameras: camPairs };
}

/**
 * The runtime, as source: pasted into the rebuild runner (plain functions, no imports). `mtAt(channel, ms)` is the matrix to
 * use at `ms` from the recorded moment, and `mtMul`/`mtBlend` are the arithmetic above, so the runner needs no three.js
 * matrix for it.
 */
export const MATRIX_RUNTIME = String.raw`
function mtMul(a, b, n) {
  const out = new Array(n).fill(0), s = n === 16 ? 4 : 3;
  for (let c = 0; c < s; c++) for (let r = 0; r < s; r++) {
    let v = 0;
    for (let k = 0; k < s; k++) v += a[k * s + r] * b[c * s + k];
    out[c * s + r] = v;
  }
  return out;
}
function mtAffine(a) {
  return a.length === 16 && Math.abs(a[3]) < 1e-6 && Math.abs(a[7]) < 1e-6 && Math.abs(a[11]) < 1e-6 && Math.abs(a[15] - 1) < 1e-6;
}
function mtQuat(m, s) {
  const r = [m[0] / s[0], m[1] / s[0], m[2] / s[0], m[4] / s[1], m[5] / s[1], m[6] / s[1], m[8] / s[2], m[9] / s[2], m[10] / s[2]];
  const m00 = r[0], m10 = r[1], m20 = r[2], m01 = r[3], m11 = r[4], m21 = r[5], m02 = r[6], m12 = r[7], m22 = r[8];
  const tr = m00 + m11 + m22;
  let x, y, z, w;
  if (tr > 0) { const q = Math.sqrt(tr + 1) * 2; w = 0.25 * q; x = (m21 - m12) / q; y = (m02 - m20) / q; z = (m10 - m01) / q; }
  else if (m00 > m11 && m00 > m22) { const q = Math.sqrt(1 + m00 - m11 - m22) * 2; w = (m21 - m12) / q; x = 0.25 * q; y = (m01 + m10) / q; z = (m02 + m20) / q; }
  else if (m11 > m22) { const q = Math.sqrt(1 + m11 - m00 - m22) * 2; w = (m02 - m20) / q; x = (m01 + m10) / q; y = 0.25 * q; z = (m12 + m21) / q; }
  else { const q = Math.sqrt(1 + m22 - m00 - m11) * 2; w = (m10 - m01) / q; x = (m02 + m20) / q; y = (m12 + m21) / q; z = 0.25 * q; }
  const l = Math.hypot(x, y, z, w) || 1;
  return [x / l, y / l, z / l, w / l];
}
function mtQuatMat(q) {
  const x = q[0], y = q[1], z = q[2], w = q[3];
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  return [1 - (yy + zz), xy + wz, xz - wy, xy - wz, 1 - (xx + zz), yz + wx, xz + wy, yz - wx, 1 - (xx + yy)];
}
function mtBlend(a, b, w, n) {
  if (w <= 0) return a.slice();
  if (w >= 1) return b.slice();
  if (n === 16 && mtAffine(a) && mtAffine(b)) {
    const sa = [Math.hypot(a[0], a[1], a[2]), Math.hypot(a[4], a[5], a[6]), Math.hypot(a[8], a[9], a[10])];
    const sb = [Math.hypot(b[0], b[1], b[2]), Math.hypot(b[4], b[5], b[6]), Math.hypot(b[8], b[9], b[10])];
    if (sa[0] > 1e-9 && sa[1] > 1e-9 && sa[2] > 1e-9 && sb[0] > 1e-9 && sb[1] > 1e-9 && sb[2] > 1e-9) {
      const qa = mtQuat(a, sa), qb = mtQuat(b, sb);
      let d = qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3];
      const sg = d < 0 ? -1 : 1;
      const q = [qa[0] + (qb[0] * sg - qa[0]) * w, qa[1] + (qb[1] * sg - qa[1]) * w, qa[2] + (qb[2] * sg - qa[2]) * w, qa[3] + (qb[3] * sg - qa[3]) * w];
      const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
      const R = mtQuatMat([q[0] / l, q[1] / l, q[2] / l, q[3] / l]);
      const s = [sa[0] + (sb[0] - sa[0]) * w, sa[1] + (sb[1] - sa[1]) * w, sa[2] + (sb[2] - sa[2]) * w];
      return [R[0] * s[0], R[1] * s[0], R[2] * s[0], 0, R[3] * s[1], R[4] * s[1], R[5] * s[1], 0, R[6] * s[2], R[7] * s[2], R[8] * s[2], 0, a[12] + (b[12] - a[12]) * w, a[13] + (b[13] - a[13]) * w, a[14] + (b[14] - a[14]) * w, 1];
    }
  }
  return a.map((x, i) => x + (b[i] - x) * w);
}
function mtAt(ch, ms) {
  const t = ch.t;
  if (!t.length) return null;
  let a = 0, b = 0, w = 0;
  if (t.length === 1 || ms <= t[0]) { a = b = 0; }
  else if (ms >= t[t.length - 1]) { a = b = t.length - 1; }
  else {
    let lo = 0, hi = t.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t[mid] <= ms) lo = mid; else hi = mid; }
    a = lo; b = hi; w = (ms - t[a]) / (t[b] - t[a] || 1);
  }
  return mtMul(ch.corr, mtBlend(ch.m[a], ch.m[b], w, ch.n), ch.n);
}
`;
