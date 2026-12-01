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

export interface Ramp {
  /** the recording's program id */
  program: number;
  uniform: string;
  /** ms from the recorded moment (negative: before it) */
  t: number[];
  v: number[];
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

/** A ramp's value at `ms` from the recorded moment: linear between samples, held before the first; a looping ramp wraps at its measured period after its last sample. */
export function rampAt(r: Pick<Ramp, 't' | 'v'> & { lp?: number }, msIn: number): number {
  const { t, v } = r;
  let ms = msIn;
  if (!t.length) return 0;
  // Round 78: a looping ramp never ends: past the last sample it replays the last measured period, so it keeps moving
  if (r.lp && r.lp > 0 && ms > t[t.length - 1]) {
    const end = t[t.length - 1];
    ms = end - r.lp + ((ms - end) % r.lp);
  }
  if (ms <= t[0]) return v[0];
  if (ms >= t[t.length - 1]) return v[v.length - 1];
  let lo = 0;
  let hi = t.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t[mid] <= ms) lo = mid;
    else hi = mid;
  }
  const w = (ms - t[lo]) / (t[hi] - t[lo] || 1);
  return v[lo] + (v[hi] - v[lo]) * w;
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
/** Round 68: a ramp plays when it runs at least 1 s past the recorded moment, over at least 2 points */
export function rampPlays(t: number[]): boolean {
  return t.filter((x) => x > 0).length >= 2 && (t[t.length - 1] ?? 0) >= 1000;
}

export function rampsFromTrace(
  uniforms: Array<Pick<UniformTrace, 'name' | 'fn' | 'series' | 'driver' | 'programKey' | 'last'>>,
  programs: Array<{ id: number; shaders: Array<{ src: string }> }>,
  recorded: (program: number, uniform: string) => number | undefined,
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
  if (!cand.length) return { ramps: [], at: null, missed, unmatched, missedNames, missedPrograms: missedProgs.size, endedNames: [] };
  const at = median(cand.map((c) => c.near));
  const all: Ramp[] = cand.map((c) => {
    const vs = c.s.map((x) => x[1]);
    const thin = thinSeries(c.s, (Math.max(...vs) - Math.min(...vs)) * 0.002);
    return { program: c.program, uniform: c.uniform, t: thin.map((x) => Math.round(x[0] - at)), v: thin.map((x) => x[1]) };
  });
  // Round 68: a ramp needs something to play. igloo --quick's only ramp (uIntro) ended AT the recorded moment: it never
  // moved, it only pinned the intro at the trace's last sample (0.9974 against a recorded 1)
  const endedNames: string[] = [];
  const ramps = all.filter((r) => {
    const ok = rampPlays(r.t);
    if (!ok && !endedNames.includes(r.uniform)) endedNames.push(r.uniform);
    return ok;
  });
  // Round 78: a ramp that repeats plays round and round at its measured period instead of holding its last value. The loop
  // is measured on the part the kit plays (from the recorded moment on); two whole cycles have to be in the series.
  const loops: Array<{ program: number; uniform: string; period: number; r: number }> = [];
  for (const r of ramps) {
    const keep = r.t.map((x, i) => [x, r.v[i]] as [number, number]).filter(([x]) => x >= 0);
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
  return { ramps, at: ramps.length ? at : null, missed, unmatched, missedNames, missedPrograms: missedProgs.size, endedNames, loops };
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
