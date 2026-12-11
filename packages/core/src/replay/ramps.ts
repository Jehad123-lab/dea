/**
 * Round 66: uniform ramps. igloo.inc's intro (about 145 s, after a 20 s loader) is per-program uniforms written by tweens
 * (uProgress in 18 programs, 11 animated, each ending on its own value; uIntro, uIntroMaterialize, uShow*, uAlpha,
 * uGradientAlpha). The rebuild held the recorded instant: live mode pins every uniform that differs between the recorded
 * frames to the last frame's value, and only detected clocks advance, so the kit was a still of 89 s into the page.
 * `dea trace` already samples every uniform every 150 ms; those series now become ramps the runner plays from the recorded
 * moment on, ending on each uniform's own final value. Ramps move uniforms only: camera pose and model matrices are
 * recorded per frame (a time tape, next round, carries those).
 */
import { shaderKey, type UniformTrace } from '../debug/trace.ts';
import { blendMatrix, type MatrixChannel, matInverse, matMul } from './matrices.ts';

export interface Ramp {
  /** the recording's program id */
  program: number;
  uniform: string;
  /** ms from the recorded moment (negative: before it) */
  t: number[];
  /** a scalar ramp's values, one per `t` (empty on a Round 80 vector ramp) */
  v: number[];
  /**
   * Round 80: a vector ramp's values, one `k`-component array per `t` (a vec2/vec3/vec4 uniform the trace watched move).
   * A scalar ramp has no `vv`, and a vector ramp's `v` is empty.
   */
  vv?: number[][];
  /** Round 80: components per sample (2, 3, 4, or the length of a `uniform4fv` array) */
  k?: number;
  /**
   * Round 78: the measured loop period in ms, when the series repeats. The ramp then plays round and round from the recorded
   * moment instead of reaching its last value and holding there (a pulse, a scan, a breathing glow).
   */
  lp?: number;
}

/** Keep the points a straight line between neighbours misses by more than `eps` (and both ends). */
export function thinSeries(s: Array<[number, number]>, eps: number): Array<[number, number]> {
  if (s.length <= 2) return s.slice();
  const keep = new Uint8Array(s.length);
  keep[0] = 1;
  keep[s.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, s.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop() as [number, number];
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const w = (s[i][0] - s[a][0]) / (s[b][0] - s[a][0] || 1);
      const d = Math.abs(s[i][1] - (s[a][1] + (s[b][1] - s[a][1]) * w));
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at >= 0 && worst > eps) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return s.filter((_, i) => keep[i]);
}

/**
 * Round 80: the same thinning for a series of vectors: a sample is kept when a straight line between its neighbours misses
 * any component by more than `eps`. A vec4 that drifts keeps its shape without shipping every 150 ms sample of it.
 */
export function thinSeriesVec(s: Array<[number, number[]]>, eps: number): Array<[number, number[]]> {
  if (s.length <= 2) return s.slice();
  const keep = new Uint8Array(s.length);
  keep[0] = 1;
  keep[s.length - 1] = 1;
  const stack: Array<[number, number]> = [[0, s.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop() as [number, number];
    let worst = -1;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const w = (s[i][0] - s[a][0]) / (s[b][0] - s[a][0] || 1);
      let d = 0;
      for (let c = 0; c < s[i][1].length; c++) {
        const line = (s[a][1][c] ?? 0) + ((s[b][1][c] ?? 0) - (s[a][1][c] ?? 0)) * w;
        d = Math.max(d, Math.abs(s[i][1][c] - line));
      }
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at >= 0 && worst > eps) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return s.filter((_, i) => keep[i]);
}

/** Where a ramp is at `ms` from the recorded moment: the two samples around it and how far between them (0..1). */
export function rampPose(t: number[], msIn: number, lp?: number): { lo: number; hi: number; w: number; ms: number } {
  let ms = msIn;
  if (!t.length) return { lo: 0, hi: 0, w: 0, ms };
  // Round 78: a looping ramp never ends: past the last sample it replays the last measured period, so it keeps moving
  if (lp && lp > 0 && ms > t[t.length - 1]) {
    const end = t[t.length - 1];
    ms = end - lp + ((ms - end) % lp);
  }
  if (ms <= t[0]) return { lo: 0, hi: 0, w: 0, ms };
  if (ms >= t[t.length - 1]) return { lo: t.length - 1, hi: t.length - 1, w: 0, ms };
  let lo = 0;
  let hi = t.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t[mid] <= ms) lo = mid;
    else hi = mid;
  }
  return { lo, hi, w: (ms - t[lo]) / (t[hi] - t[lo] || 1), ms };
}

/** A ramp's value at `ms` from the recorded moment: linear between samples, held before the first; a looping ramp wraps at its measured period after its last sample. */
export function rampAt(r: Pick<Ramp, 't' | 'v'> & { lp?: number }, msIn: number): number {
  const { v } = r;
  if (!v.length) return 0;
  const p = rampPose(r.t, msIn, r.lp);
  return v[p.lo] + (v[p.hi] - v[p.lo]) * p.w;
}

/**
 * Round 80: a vector ramp's value at `ms`, component by component. A vec4 that drifts (a shape's position, a quaternion, a
 * light) is measured the same way a scalar is: the trace's own samples, interpolated between them.
 */
export function rampAtVec(r: Pick<Ramp, 't' | 'vv'> & { lp?: number }, msIn: number): number[] {
  const vv = r.vv ?? [];
  if (!vv.length) return [];
  const p = rampPose(r.t, msIn, r.lp);
  const a = vv[p.lo];
  const b = vv[p.hi];
  if (p.w <= 0 || a === b) return a.slice();
  return a.map((x, i) => x + ((b[i] ?? x) - x) * p.w);
}

/**
 * Round 81: a per-draw channel. A uniform a site sets once per object carries one value per draw of its program, so one series
 * over the program jumps between objects. Each draw ordinal of the program (its own number inside the frame) keeps its own
 * measured series, anchored on the value the recording holds for that draw: at the recorded moment the kit shows exactly the
 * recorded value, and after it each object moves the way the trace saw that object move.
 */
export interface PerDrawRamp {
  /** the recording's program id */
  program: number;
  uniform: string;
  /** components per value (1 for a scalar, 4 for a vec4, 92 for a list of 23 vec4s) */
  k: number;
  /** one series per draw of the program (the drawing's ordinal inside the program, in a frame) */
  draws: Array<{ o: number; t: number[]; vv: number[][] }>;
}

/**
 * Where a per-draw channel is at `ms` for draw ordinal `o`: linear between samples, held at both ends. Null when this draw was
 * not recorded (the kit draws something the trace did not see there), so the draw keeps the recorded value instead of another
 * object's.
 */
export function perDrawAt(c: Pick<PerDrawRamp, 'draws'>, o: number, msIn: number): number[] | null {
  const d = c.draws.find((x) => x.o === o);
  if (!d) return null;
  const vv = d.vv;
  if (!vv.length) return null;
  const p = rampPose(d.t, msIn);
  const a = vv[p.lo];
  const b = vv[p.hi];
  if (!a) return null;
  if (p.w <= 0 || a === b) return a.slice();
  return a.map((x, i) => x + ((b[i] ?? x) - x) * p.w);
}

const maxAbsDiff = (a: number[], b: number[]): number => {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY;
  let d = 0;
  for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
  return d;
};

/** a rotation is the same rotation negated (q and -q), so two quaternions are compared as rotations, not as numbers */
const isQuat = (v: number[]): boolean => v.length === 4 && Math.abs(Math.hypot(v[0], v[1], v[2], v[3]) - 1) < 0.1;
const objDiff = (a: number[], b: number[]): number => {
  const d = maxAbsDiff(a, b);
  if (!Number.isFinite(d) || !isQuat(a) || !isQuat(b)) return d;
  let m = 0;
  for (let i = 0; i < 4; i++) m = Math.max(m, Math.abs(a[i] + b[i]));
  return Math.min(d, m);
};

/** the sample nearest `ms` */
const nearestIndex = (s: Array<[number, number[]]>, ms: number): number => {
  let best = 0;
  for (let i = 1; i < s.length; i++) if (Math.abs(s[i][0] - ms) < Math.abs(s[best][0] - ms)) best = i;
  return best;
};

/**
 * Round 81: per-draw channels from a trace of another load of the page. A uniform the trace saw set once per draw (trace.ts
 * `tracks`: one series per object, followed by value because a site that sorts its draws moves objects between draw ordinals)
 * finds its program by shaderKey and its recorded values from the scored frame's draws. Each recorded draw is matched to the
 * object whose value at the recorded moment is nearest, so a scene that added, lost or reordered objects still pairs each draw
 * with its own motion (an ordinal cannot: the order differs between frames, and between two loads). Unmatched draws keep the
 * recorded value; a value is never invented.
 */
export function perDrawRampsFromTrace(
  uniforms: Array<Pick<UniformTrace, 'name' | 'fn' | 'tracks' | 'programKey'>>,
  programs: Array<{ id: number; shaders: Array<{ src: string }> }>,
  recorded: (program: number, uniform: string) => Array<{ o: number; v: number[] }> | undefined,
  atIn: number | null,
  /** Round 87: `intro` keeps each object's whole measured series on the page's clock (through the intro and past it) */
  opts: { tol?: number; maxPoints?: number; budget?: number; intro?: boolean; at?: number } = {},
): {
  perDraw: PerDrawRamp[];
  /** the recorded moment on the trace's clock (median over the matched draws), or null */
  at: number | null;
  /** how many draws took their own measured series */
  draws: number;
  /** uniforms left out (no two draws matched, or the recorded values were nowhere near a sample) */
  leftOut: string[];
  programs: number;
} {
  const byKey = new Map<string, number[]>();
  for (const p of programs) {
    const k = shaderKey(p.shaders.map((s) => s.src));
    byKey.set(k, [...(byKey.get(k) ?? []), p.id]);
  }
  const tol = opts.tol ?? 0.06;
  const maxPoints = opts.maxPoints ?? 48;
  const budget = opts.budget ?? 20_000;
  const perDraw: PerDrawRamp[] = [];
  const leftOut: string[] = [];
  const ats: number[] = [];
  let draws = 0;
  for (const u of uniforms) {
    if (!u.tracks || u.tracks.length < 2) continue;
    // a matrix's per-draw series is a model matrix, which the matrix tape already carries (replay/matrices.ts)
    if (/Matrix/.test(u.fn ?? '')) continue;
    const ids = u.programKey ? byKey.get(u.programKey) : undefined;
    if (!ids?.length) continue;
    const k = u.tracks[0].s[0]?.[1]?.length ?? 0;
    if (k < 1 || k > 96) continue;
    if (!u.tracks.every((d) => d.s.length >= 2 && d.s.every(([, v]) => v.length === k))) continue;
    for (const program of ids) {
      const rec = (recorded(program, u.name) ?? []).filter((r) => r.v.length === k && r.v.every((x) => Number.isFinite(x)));
      if (rec.length < 2) continue;
      const tracks = u.tracks;
      const at = atIn ?? estimatePerDrawAt(tracks, rec);
      // each trace draw's value at the recorded moment, and how far that value ranges component by component
      const states = tracks.map((d) => {
        const i = nearestIndex(d.s, at);
        return { t: d.s[i][0], v: d.s[i][1] };
      });
      const spans = Array.from({ length: k }, (_, c) => {
        const vs = states.map((s) => s.v[c]);
        return Math.max(...vs) - Math.min(...vs);
      });
      const span = Math.max(...spans, 1e-9);
      const used = new Set<number>();
      const series: PerDrawRamp['draws'] = [];
      const anchors: number[] = [];
      for (const r of rec) {
        // the object whose state at the recorded moment is nearest this recorded draw's value, and only when no other object
        // sits as near: two objects that share a value (a colour palette, two identical rotations) cannot be told apart
        const dists: Array<{ d: number; i: number }> = [];
        states.forEach((s, i) => {
          if (used.has(i)) return;
          let d = 0;
          for (let c = 0; c < k; c++) d = Math.max(d, Math.abs(s.v[c] - r.v[c]) / (spans[c] || span));
          dists.push({ d, i });
        });
        dists.sort((a, b) => a.d - b.d);
        if (!dists.length) continue;
        const best = dists[0].i;
        const bestD = dists[0].d;
        if (bestD > tol) continue;
        if (dists.length > 1 && dists[1].d - bestD < 0.02) continue;
        used.add(best);
        const st = states[best];
        // the tracked series has to be one object across the trace: a series whose samples jump by most of its own range
        // belongs to whichever object drew there (a swap the tracking could not follow), not to a motion
        const own = Array.from({ length: k }, (_, c) => {
          const vs = tracks[best].s.map(([, v]) => v[c]);
          return Math.max(...vs) - Math.min(...vs);
        });
        const range = Math.max(...own, 0);
        if (!(range > 0)) continue;
        let prev: number[] | null = null;
        let maxStep = 0;
        for (const [, v] of tracks[best].s) {
          if (prev) maxStep = Math.max(maxStep, objDiff(v, prev));
          prev = v;
        }
        if (maxStep > range * 0.4) continue;
        // the series from the recorded moment on, shifted so the recorded moment is exactly the recorded value: the motion
        // DEA measured, placed on the picture DEA scored
        // each draw starts at the measured sample it was matched to: its own nearest sample, so a recorded moment estimated a
        // few seconds off moves nothing at t = 0 and only shortens the series after it
        // the measured series, anchored on this draw's recorded value: at the recorded moment the kit is exact, and either
        // side of it the object moves the way the trace saw it move. Round 87: with the intro the samples before the recorded
        // moment are kept too, on the page's clock, so the object is where the page had it during the intro.
        // @evidence measured: one tracked series per object (trace.ts `tracks`), each sample shifted onto the value the
        // recording holds for that draw
        const keep: Array<[number, number[]]> = opts.intro
          ? tracks[best].s.map(([ms, v]) => [Math.round(ms), v.map((x, c) => r.v[c] + (x - st.v[c]))] as [number, number[]])
          : [
              [0, r.v.slice()] as [number, number[]],
              ...tracks[best].s
                .filter(([ms]) => ms > st.t)
                .map(([ms, v]) => [Math.round(ms - st.t), v.map((x, c) => r.v[c] + (x - st.v[c]))] as [number, number[]]),
            ];
        if (keep.length < 2) continue;
        const last = keep[keep.length - 1];
        if (
          !rampPlays(
            keep.map(([ms]) => ms),
            { intro: opts.intro, at: opts.at },
          ) ||
          objDiff(last[1], r.v) < span * 1e-4
        )
          continue;
        // the point budget keeps a 92-float list of neighbours from writing megabytes of JSON: the series is thinned harder
        // (still only measured samples, just fewer of them) until it fits
        const maxPts = Math.max(2, Math.min(maxPoints, Math.floor(budget / Math.max(1, rec.length) / k)));
        let eps = Math.max(...spans) * 0.002 || 1e-9;
        let thin = thinSeriesVec(keep, eps);
        for (let i = 0; i < 14 && thin.length > maxPts; i++) {
          eps *= 2;
          thin = thinSeriesVec(keep, eps);
        }
        series.push({ o: r.o, t: thin.map((x) => Math.round(x[0])), vv: thin.map((x) => x[1].slice()) });
        anchors.push(at);
      }
      if (series.length < 2) {
        if (!leftOut.includes(u.name)) leftOut.push(u.name);
        continue;
      }
      series.sort((a, b) => a.o - b.o);
      perDraw.push({ program, uniform: u.name, k, draws: series });
      draws += series.length;
      for (const a of anchors) ats.push(a);
    }
  }
  const at = ats.length ? ats.sort((a, b) => a - b)[ats.length >> 1] : null;
  return { perDraw, at, draws, leftOut, programs: new Set(perDraw.map((c) => c.program)).size };
}

/** the recorded moment on the trace's clock, when no ramp gave one: the samples the recorded values come nearest, median over them */
function estimatePerDrawAt(draws: Array<{ s: Array<[number, number[]]> }>, rec: Array<{ v: number[] }>): number {
  const times: number[] = [];
  for (const r of rec.slice(0, 12)) {
    let best = Number.POSITIVE_INFINITY;
    let at = 0;
    for (const d of draws)
      for (const [ms, v] of d.s) {
        const dist = maxAbsDiff(v, r.v);
        if (dist < best) {
          best = dist;
          at = ms;
        }
      }
    if (Number.isFinite(best)) times.push(at);
  }
  return times.length ? median(times) : 0;
}

/**
 * Round 81: per-draw matrices. A program that draws many objects sets `modelMatrix` once per object, so the one series a
 * matrix channel needs jumps between objects (that is why `matrixChannelsFromTrace` leaves it out). The trace now follows each
 * object's matrix on its own; this turns them into matrix channels keyed by the draw's ordinal inside its program (`pk`), each
 * anchored on the matrix the recording holds for that draw (`corr` = recorded x inverse(state), the identity at the recorded
 * moment), so every object keeps moving on the kit's clock where it really was.
 */
export function perDrawMatricesFromTrace(
  uniforms: Array<Pick<UniformTrace, 'name' | 'fn' | 'tracks' | 'programKey'>>,
  programs: Array<{ id: number; shaders: Array<{ src: string }> }>,
  recorded: (program: number, uniform: string) => Array<{ o: number; m: number[] }> | undefined,
  atIn: number | null,
  /** Round 87: `intro` keeps each object's whole measured matrix series on the page's clock (through the intro and past it) */
  opts: { tol?: number; maxPoints?: number; intro?: boolean; at?: number } = {},
): { channels: MatrixChannel[]; draws: number; leftOut: string[] } {
  const byKey = new Map<string, number[]>();
  for (const p of programs) {
    const k = shaderKey(p.shaders.map((s) => s.src));
    byKey.set(k, [...(byKey.get(k) ?? []), p.id]);
  }
  const tol = opts.tol ?? 0.06;
  const maxPoints = opts.maxPoints ?? 40;
  const channels: MatrixChannel[] = [];
  const leftOut: string[] = [];
  let draws = 0;
  for (const u of uniforms) {
    if (!u.tracks || u.tracks.length < 2 || !/Matrix/.test(u.fn ?? '')) continue;
    const ids = u.programKey ? byKey.get(u.programKey) : undefined;
    if (!ids?.length) continue;
    const n: 9 | 16 = u.fn === 'uniformMatrix3fv' || u.tracks[0].s[0]?.[1]?.length === 9 ? 9 : 16;
    if (!u.tracks.every((d) => d.s.length >= 2 && d.s.every(([, v]) => v.length === n))) continue;
    for (const program of ids) {
      const rec = (recorded(program, u.name) ?? []).filter((r) => r.m.length === n && r.m.every((x) => Number.isFinite(x)));
      if (rec.length < 2) continue;
      const at =
        atIn ??
        estimatePerDrawAt(
          u.tracks,
          rec.map((r) => ({ v: r.m })),
        );
      const states = u.tracks.map((d) => {
        const i = nearestIndex(d.s, at);
        return { t: d.s[i][0], v: d.s[i][1] };
      });
      const spans = Array.from({ length: n }, (_, c) => {
        const vs = states.map((s) => s.v[c]);
        return Math.max(...vs) - Math.min(...vs);
      });
      const span = Math.max(...spans, 1e-9);
      // an affine model matrix is told apart by where it puts the object: the translation separates two objects far better
      // than a rotation component that barely differs between them, so an affine matrix is matched on its translation
      const affine = n === 16 && states.every((s) => s.v[3] === 0 && s.v[7] === 0 && s.v[11] === 0 && Math.abs(s.v[15] - 1) < 1e-3);
      const comps = affine ? [12, 13, 14] : Array.from({ length: n }, (_, c) => c);
      const used = new Set<number>();
      for (const r of rec) {
        const dists: Array<{ d: number; i: number }> = [];
        states.forEach((s, i) => {
          if (used.has(i)) return;
          let d = 0;
          for (const c of comps) d = Math.max(d, Math.abs(s.v[c] - r.m[c]) / (spans[c] || span));
          dists.push({ d, i });
        });
        dists.sort((a, b) => a.d - b.d);
        if (!dists.length || dists[0].d > tol) continue;
        if (dists.length > 1 && dists[1].d - dists[0].d < 0.02) continue;
        const best = dists[0].i;
        used.add(best);
        const st = states[best];
        const inv = matInverse(st.v, n);
        if (!inv) continue;
        const samples = opts.intro
          ? u.tracks[best].s.map(([ms, v]) => [Math.round(ms), v.slice()] as [number, number[]])
          : u.tracks[best].s.filter(([ms]) => ms > st.t).map(([ms, v]) => [Math.round(ms - st.t), v.slice()] as [number, number[]]);
        if (!samples.length) continue;
        if (!opts.intro && (samples[samples.length - 1][0] ?? 0) < 1000) continue;
        // Round 87: under the intro the series starts at the page's own load, so the kept list is made of its samples alone
        // (the anchor is one of them: the state at the recorded moment is exactly this draw's recorded matrix)
        const keep: Array<[number, number[]]> = opts.intro ? samples : [[0, st.v.slice()], ...samples];
        // the point budget: a per-draw matrix is 16 numbers a sample, so a long series is decimated (both ends kept)
        let thin = keep;
        if (keep.length > maxPoints) {
          const step = (keep.length - 1) / (maxPoints - 1);
          thin = Array.from({ length: maxPoints }, (_, i) => keep[Math.round(i * step)]);
        }
        channels.push({
          program,
          uniform: u.name,
          kind: 'model',
          k: r.o,
          pk: true,
          n,
          t: thin.map((x) => x[0]),
          m: thin.map((x) => x[1]),
          corr: matMul(r.m, inv, n),
          src: 'measured',
          fit: Math.round((1 - dists[0].d) * 1000) / 1000,
        });
        draws++;
      }
    }
    if (!channels.some((c) => c.uniform === u.name)) leftOut.push(u.name);
  }
  return { channels, draws, leftOut };
}

/**
 * Round 78: the period a series repeats at, measured. The series is put on a uniform grid and compared with itself shifted by
 * a candidate number of steps (Pearson r over the overlapping part); a period needs at least two whole repeats in the series
 * and |r| >= 0.9. The shortest period that correlates as well as the best is returned, so a full cycle is not reported as two.
 */
export function detectLoop(t: number[], v: number[], opts: { minR?: number; maxPeriods?: number } = {}): { period: number; r: number; cycles: number } | null {
  const n = t.length;
  if (n < 8) return null;
  const step = median(t.slice(1).map((x, i) => x - t[i]));
  if (!(step > 0)) return null;
  // t need not start at 0; the grid starts at the first sample
  const span = t[n - 1] - t[0];
  const m = Math.max(4, Math.round(span / step) + 1);
  if (m < 8) return null;
  const g: number[] = [];
  for (let i = 0; i < m; i++) {
    const ms = t[0] + i * step;
    g.push(rampAt({ t, v }, ms));
  }
  const mean = g.reduce((a, b) => a + b, 0) / m;
  const dev = g.map((x) => x - mean);
  const corr = (lag: number): number => {
    let sxy = 0;
    let sxx = 0;
    let syy = 0;
    for (let i = 0; i + lag < m; i++) {
      sxy += dev[i] * dev[i + lag];
      sxx += dev[i] * dev[i];
      syy += dev[i + lag] * dev[i + lag];
    }
    return sxx > 1e-12 && syy > 1e-12 ? sxy / Math.sqrt(sxx * syy) : 0;
  };
  const maxLag = Math.floor(m / (opts.maxPeriods ?? 2));
  let best = { lag: 0, r: 0 };
  for (let lag = 4; lag <= maxLag; lag++) {
    const r = corr(lag);
    if (r > best.r) best = { lag, r };
  }
  if (!best.lag || best.r < (opts.minR ?? 0.9)) return null;
  const minR = Math.max(opts.minR ?? 0.9, best.r - 0.02);
  let lag = best.lag;
  for (let k = 4; k <= best.lag; k++)
    if (corr(k) >= minR) {
      lag = k;
      break;
    }
  return { period: Math.round(lag * step), r: Math.round(best.r * 1000) / 1000, cycles: Math.round((m / lag) * 10) / 10 };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
};

/**
 * Ramps for the recording, from a trace of another load of the page. A trace uniform finds its program by shaderKey; only
 * scalar uniforms the trace saw animate (not clocks, scroll, pointer, viewport or constants) become ramps. The recorded
 * moment on the trace's clock: for each uniform, the sample nearest the recorded value; the median over uniforms. A uniform
 * whose series never comes near its recorded value (the trace ended before the recording's moment: a 10 s trace of a 165 s
 * intro) is left out and counted in `missed`.
 */
/**
 * Round 68: a ramp plays when it runs at least 1 s past the recorded moment. Round 80: one sample past it is enough — a
 * straight thinned series keeps only its two ends, and the line between them is the whole measured motion.
 *
 * Round 87: with the intro tape (`opts.intro`, `opts.at`) a ramp that moves *before* the recorded moment plays too, which is
 * what a tween that finishes on the scored frame is (igloo.inc's uIntro): its times are on the page's clock, so `at` is
 * where the recorded moment sits and the ramp has to start at least 1 s before it.
 */
export function rampPlays(t: number[], opts: { intro?: boolean; at?: number } = {}): boolean {
  if (t.some((x) => x > 0) && (t[t.length - 1] ?? 0) >= 1000) return true;
  if (!opts.intro) return false;
  // @evidence measured: an intro ramp's times are the trace's own sample times on the page's clock
  const at = opts.at ?? 0;
  if (!(t.length >= 2)) return false;
  const start = t[0] ?? 0;
  const end = t[t.length - 1] ?? 0;
  // an intro ramp runs into the recorded moment (or has already finished by it and holds)
  return start <= at - 1000 && end >= start + 1000;
}

export function rampsFromTrace(
  uniforms: Array<Pick<UniformTrace, 'name' | 'fn' | 'series' | 'seriesV' | 'tracks' | 'driver' | 'programKey' | 'last'>>,
  programs: Array<{ id: number; shaders: Array<{ src: string }> }>,
  recorded: (program: number, uniform: string) => number | undefined,
  /** Round 80: the recorded whole vector for a uniform (needed for a vector ramp: the anchor and the length to write back) */
  recordedVec?: (program: number, uniform: string) => number[] | undefined,
  /**
   * Round 87: with `intro`, the samples are emitted on the page's own clock (ms since its load, the trace's own clock) and a
   * tween that runs before the recorded moment plays too; `at` is the recorded moment on that clock (the intro's length).
   * Without it the older contract holds: t = ms from the recorded moment.
   */
  opts: { intro?: boolean; at?: number } = {},
): {
  ramps: Ramp[];
  at: number | null;
  missed: number;
  unmatched: number;
  missedNames: string[];
  /** Round 68: programs the missed uniforms sit on */
  missedPrograms: number;
  /** Round 68: uniforms whose trace ended at the recorded moment (under 1 s or 2 points left): dropped, not played */
  endedNames: string[];
  /** Round 78: ramps measured to repeat, with the period each plays at */
  loops?: Array<{ program: number; uniform: string; period: number; r: number }>;
  /** Round 80: how many of the ramps carry a vector (a vec2/vec3/vec4 uniform the trace watched) */
  vectors?: number;
} {
  const byKey = new Map<string, number[]>();
  for (const p of programs) {
    const k = shaderKey(p.shaders.map((s) => s.src));
    byKey.set(k, [...(byKey.get(k) ?? []), p.id]);
  }
  const cand: Array<{ program: number; uniform: string; s: Array<[number, number]>; near: number }> = [];
  let missed = 0;
  let unmatched = 0;
  // Round 67: which uniforms were left out, so the log can name them
  const missedNames: string[] = [];
  const missedProgs = new Set<number>();
  for (const u of uniforms) {
    // Round 81: a uniform set once per draw has one value per object; one series over the program would sweep through every
    // object's value in turn (the hero shatters). It plays as per-draw channels instead (perDrawRampsFromTrace).
    if (u.tracks && u.tracks.length) continue;
    if (u.driver.kind !== 'animated' || !/^uniform1f/.test(u.fn) || u.series.length < 4 || (u.last?.length ?? 1) !== 1) continue;
    const ids = u.programKey ? byKey.get(u.programKey) : undefined;
    if (!ids?.length) {
      unmatched++;
      continue;
    }
    const vs = u.series.map((x) => x[1]);
    const span = Math.max(...vs) - Math.min(...vs);
    if (!(span > 1e-6)) continue;
    for (const program of ids) {
      const rec = recorded(program, u.name);
      if (rec == null || !Number.isFinite(rec)) continue;
      let best = 0;
      for (let i = 1; i < u.series.length; i++) if (Math.abs(u.series[i][1] - rec) < Math.abs(u.series[best][1] - rec)) best = i;
      if (Math.abs(u.series[best][1] - rec) > span * 0.02 + 1e-4) {
        missed++;
        if (!missedNames.includes(u.name)) missedNames.push(u.name);
        missedProgs.add(program);
        continue;
      }
      cand.push({ program, uniform: u.name, s: u.series, near: u.series[best][0] });
    }
  }
  // Round 80: vector ramps. lusion.co's hero keeps drifting because its quad uniforms are vec4s (a shape's position and its
  // rotation, its neighbours' positions), and a `uniform1f`-only ramp could not carry them: the kit held the scored frame
  // while the site moved. The trace's whole-vector series is measured the same way the scalar one is (an anchor near the
  // recorded vector, then the samples after it), and the kit writes the components back where the material keeps them.
  const vecCand: Array<{ program: number; uniform: string; s: Array<[number, number[]]>; near: number }> = [];
  if (recordedVec) {
    for (const u of uniforms) {
      if (u.tracks && u.tracks.length) continue;
      if (u.driver.kind !== 'animated') continue;
      const sv = u.seriesV;
      if (!sv || sv.length < 4) continue;
      const k = sv[0][1].length;
      if (k < 2 || sv.some(([, v]) => v.length !== k)) continue;
      const ids = u.programKey ? byKey.get(u.programKey) : undefined;
      if (!ids?.length) continue; // the scalar pass already counted it as unmatched
      const spans = Array.from({ length: k }, (_, c) => Math.max(...sv.map(([, v]) => v[c])) - Math.min(...sv.map(([, v]) => v[c])));
      if (!(spans.reduce((a, b) => a + b, 0) > 1e-6)) continue;
      for (const program of ids) {
        const rec = recordedVec(program, u.name);
        // the whole vector is needed: a `uniform4fv` array the trace cut short cannot be written back over the recorded array
        if (!rec || rec.length !== k) continue;
        let best = 0;
        let bestD = Number.POSITIVE_INFINITY;
        for (let i = 0; i < sv.length; i++) {
          let d = 0;
          for (let c = 0; c < k; c++) d = Math.max(d, Math.abs(sv[i][1][c] - rec[c]) / (spans[c] || 1));
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        if (bestD > 0.02 + 1e-6) {
          missed++;
          if (!missedNames.includes(u.name)) missedNames.push(u.name);
          missedProgs.add(program);
          continue;
        }
        vecCand.push({ program, uniform: u.name, s: sv, near: sv[best][0] });
      }
    }
  }
  if (!cand.length && !vecCand.length) return { ramps: [], at: null, missed, unmatched, missedNames, missedPrograms: missedProgs.size, endedNames: [] };
  const at = opts.at ?? median([...cand.map((c) => c.near), ...vecCand.map((c) => c.near)]);
  // Round 87: an intro ramp keeps its samples on the page's clock (the trace's own), so the kit plays the same timeline the
  // page did; without an intro, t is ms from the recorded moment, as before.
  // @evidence measured: page-clock times are the trace's sample times untouched; @evidence glue: the older t (ms from the
  // recorded moment) is kept for a kit with no intro, so nothing about those kits moves
  const clock = (ms: number): number => Math.round(opts.intro ? ms : ms - at);
  const all: Ramp[] = cand.map((c) => {
    const vs = c.s.map((x) => x[1]);
    const thin = thinSeries(c.s, (Math.max(...vs) - Math.min(...vs)) * 0.002);
    return { program: c.program, uniform: c.uniform, t: thin.map((x) => clock(x[0])), v: thin.map((x) => x[1]) };
  });
  const vecAll: Ramp[] = vecCand.map((c) => {
    const k = c.s[0][1].length;
    const spans = Array.from({ length: k }, (_, i) => Math.max(...c.s.map(([, v]) => v[i])) - Math.min(...c.s.map(([, v]) => v[i])));
    const thin = thinSeriesVec(c.s, Math.max(...spans) * 0.002);
    return {
      program: c.program,
      uniform: c.uniform,
      t: thin.map((x) => clock(x[0])),
      v: [],
      vv: thin.map((x) => x[1].slice()),
      k,
    };
  });
  // Round 68: a ramp needs something to play. igloo --quick's only ramp (uIntro) ended AT the recorded moment: it never
  // moved, it only pinned the intro at the trace's last sample (0.9974 against a recorded 1)
  // Round 87: with the intro tape, a tween that ran *into* the recorded moment is exactly what the intro is made of, so it
  // plays there instead of being dropped.
  const endedNames: string[] = [];
  const plays = (t: number[]): boolean => rampPlays(t, { intro: opts.intro, at });
  const ramps = all.filter((r) => {
    const ok = plays(r.t);
    if (!ok && !endedNames.includes(r.uniform)) endedNames.push(r.uniform);
    return ok;
  });
  const vecRamps = vecAll.filter((r) => {
    const ok = plays(r.t);
    if (!ok && !endedNames.includes(r.uniform)) endedNames.push(r.uniform);
    return ok;
  });
  // Round 78: a ramp that repeats plays round and round at its measured period instead of holding its last value. The loop
  // is measured on the part the kit plays (from the recorded moment on); two whole cycles have to be in the series.
  const loops: Array<{ program: number; uniform: string; period: number; r: number }> = [];
  for (const r of ramps) {
    const keep = r.t.map((x, i) => [x, r.v[i]] as [number, number]).filter(([x]) => x >= (opts.intro ? at : 0));
    if (keep.length < 8) continue;
    const l = detectLoop(
      keep.map(([x]) => x),
      keep.map(([, y]) => y),
      { minR: 0.9 },
    );
    if (!l) continue;
    // a period has to fit at least twice in what was measured, and be shorter than the ramp (not the whole series)
    if (l.period <= 0 || l.period * 2 > keep[keep.length - 1][0]) continue;
    r.lp = l.period;
    loops.push({ program: r.program, uniform: r.uniform, period: l.period, r: l.r });
  }
  return {
    ramps: [...ramps, ...vecRamps],
    at: ramps.length || vecRamps.length ? at : null,
    missed,
    unmatched,
    missedNames,
    missedPrograms: missedProgs.size,
    endedNames,
    loops,
    ...(vecRamps.length ? { vectors: vecRamps.length } : {}),
  };
}

/** Round 66: "program|uniform" for every recorded program's uniform the trace saw animate (a tween, not an input) */
/** Round 67: a uniform a ramp can carry: set by uniform1f / uniform1fv with one value (no fn recorded: assumed scalar) */
export function isScalarUniform(u: { fn?: string; last?: number[] }): boolean {
  return (u.fn == null || /^uniform1fv?$/.test(u.fn)) && (u.last == null || u.last.length === 1);
}

export function animatedKeys(
  uniforms: Array<Pick<UniformTrace, 'name' | 'driver' | 'programKey'> & { fn?: string; last?: number[] }>,
  programs: Array<{ id: number; shaders: Array<{ src: string }> }>,
): Set<string> {
  const byKey = new Map<string, number[]>();
  for (const p of programs) {
    const k = shaderKey(p.shaders.map((s) => s.src));
    byKey.set(k, [...(byKey.get(k) ?? []), p.id]);
  }
  const out = new Set<string>();
  // Round 67: scalars only. A ramp is a uniform1f, so a moving vec3 (igloo's uMousePos) can never become one; excluding it
  // took away igloo's pointer input and put nothing in its place
  for (const u of uniforms)
    if (u.driver.kind === 'animated' && u.programKey && isScalarUniform(u)) for (const id of byKey.get(u.programKey) ?? []) out.add(`${id}|${u.name}`);
  return out;
}
