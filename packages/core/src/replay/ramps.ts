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

/** A ramp's value at `ms` from the recorded moment: linear between samples, held before the first and after the last. */
export function rampAt(r: Pick<Ramp, 't' | 'v'>, ms: number): number {
  const { t, v } = r;
  if (!t.length) return 0;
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
  const all = cand.map((c) => {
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
  return { ramps, at: ramps.length ? at : null, missed, unmatched, missedNames, missedPrograms: missedProgs.size, endedNames };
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
