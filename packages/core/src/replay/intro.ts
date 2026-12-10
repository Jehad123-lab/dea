/**
 * Round 87 (Phase A of the v5 handover): the intro tape.
 *
 * Until now every time tape in a kit — a tweened uniform, a camera, a per-draw uniform — was anchored on the recorded
 * moment: at kit time 0 the kit showed exactly the frame DEA scored, and everything it had measured *before* that moment
 * (the site's intro: a loader, a camera pulling back, a headline materialising) was thrown away, except as the
 * `missed`/`ended` lines of a report. So a kit opened at the end of the intro and had to be judged from there.
 *
 * The trace has always started at the page's own load (`performance.now()` in an init script before any site script), so
 * its samples already carry the page from t = 0. This module reads those samples as the intro tape: where the recorded
 * moment sits on that clock (`ms`), and where the measured movement really begins (`from` — the last sample before the
 * first value that moves, so a long loading screen is not played back as a still).
 *
 * What it does not do, on purpose: invent an easing. Every number below is a sample the trace took; `from` only decides
 * where playback starts, never what shape it has.
 *
 * The tapes a kit ships are put on this same clock (ms since the page's load) when an intro is found, so playback is one
 * timeline: the kit's own elapsed time *is* the page's, the intro plays to the recorded moment at `ms`, and the samples
 * after it are the steady-state playback that was already there. A site with no measured intro keeps the older contract
 * (t = ms from the recorded moment), which is why its kit is unchanged.
 */
import { shaderKey, type UniformTrace } from '../debug/trace.ts';

export interface IntroTape {
  /** ms from the page's own load to the recorded moment: where the intro ends and the steady state begins */
  ms: number;
  /** ms from the load where playback begins (the last still sample before the measured movement) */
  from: number;
  /** ms from the load of the first value the trace saw move before the recorded moment (null: none moved) */
  firstMoveMs: number | null;
  /** how many sampled series carried a sample before the recorded moment */
  samples: number;
  /** where the recorded moment was read: a second load of the page, watched from its own load */
  src: 'trace';
}

/** An intro shorter than this is not played as an intro: a few samples of noise are not a reveal. */
// @evidence choice: 1 s, the shortest ramp the round-68 rule already calls something to play, so no intro is claimed from
// a couple of samples that drifted
export const INTRO_MIN_PLAY_MS = 1000;

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
};

const span = (vs: number[]): number => (vs.length ? Math.max(...vs) - Math.min(...vs) : 0);

/**
 * Where a series starts to move: `moved` is the first sample time at which `values` differs from its first value by more
 * than 1 % of its own range, and `still` the sample before it (the picture a visitor sees while nothing has happened yet).
 * Null when the series never moves.
 */
// @evidence measured: the sample times and values are the live trace's own; 1 % of the series' range is the noise floor
// that keeps film grain and float rounding from reading as a reveal
export function firstMovement(times: number[], values: number[][]): { still: number; moved: number } | null {
  if (times.length < 2 || values.length !== times.length) return null;
  const k = values[0]?.length ?? 0;
  if (!k) return null;
  const spans = Array.from({ length: k }, (_, c) => span(values.map((v) => v[c] ?? 0)));
  const total = Math.max(...spans, 1e-9);
  const eps = Math.max(total * 0.01, 1e-6);
  for (let i = 1; i < values.length; i++) {
    let moved = false;
    for (let c = 0; c < k; c++) {
      if (Math.abs((values[i][c] ?? 0) - (values[0][c] ?? 0)) > eps) {
        moved = true;
        break;
      }
    }
    // the sample before the movement is where the still picture ends
    if (moved) return { still: times[i - 1] ?? times[i], moved: times[i] };
  }
  return null;
}

/**
 * The intro tape of a trace: the page's own clock from its load to the recorded moment, and where the measured movement
 * begins.
 *
 * @evidence measured: `ms` is the trace sample nearest the value the recording holds for a uniform (the same rule
 * replay/ramps.ts anchors every ramp with), and `from`/`firstMoveMs` are sample times, never a fitted curve `recorded`/`recordedVec` read the value the recording holds for a program's uniform, exactly as the ramps do, so
 * the recorded moment is the sample where this trace was at the state the kit was scored on. Null when the trace cannot say
 * (no uniform came near its recorded value) or when nothing moved before the recorded moment long enough to play.
 */
export function traceIntro(
  uniforms: Array<Pick<UniformTrace, 'name' | 'fn' | 'series' | 'seriesV' | 'seriesM' | 'tracks' | 'driver' | 'programKey' | 'last'>>,
  programs: Array<{ id: number; shaders: Array<{ src: string }> }>,
  recorded: (program: number, uniform: string) => number | undefined,
  recordedVec?: (program: number, uniform: string) => number[] | undefined,
  /** the matrices the recording holds for a uniform, so a camera that only moved can place the recorded moment too */
  recordedMatrix?: (program: number, uniform: string) => Array<{ m: number[] }> | undefined,
): IntroTape | null {
  const byKey = new Map<string, number[]>();
  for (const p of programs) {
    const k = shaderKey(p.shaders.map((s) => s.src));
    byKey.set(k, [...(byKey.get(k) ?? []), p.id]);
  }
  const anchors: number[] = [];
  // where the first series the kit could play starts to move, over every animated uniform the recording holds
  let firstStill: number | null = null;
  let firstMoved: number | null = null;
  const seeMove = (times: number[], values: number[][]): void => {
    const at = firstMovement(times, values);
    if (at == null) return;
    if (firstStill == null || at.still < firstStill) firstStill = at.still;
    if (firstMoved == null || at.moved < firstMoved) firstMoved = at.moved;
  };
  for (const u of uniforms) {
    if (u.driver.kind !== 'animated' || !u.programKey) continue;
    const ids = byKey.get(u.programKey);
    if (!ids?.length) continue;
    // scalar series: the recorded moment is the sample nearest the recorded value (the rule replay/ramps.ts uses)
    if (!u.tracks?.length && /^uniform1f/.test(u.fn) && u.series.length >= 4 && (u.last?.length ?? 1) === 1) {
      const vs = u.series.map((x) => x[1]);
      const sp = span(vs);
      if (sp > 1e-6) {
        seeMove(
          u.series.map((x) => x[0]),
          vs.map((v) => [v]),
        );
        for (const program of ids) {
          const rec = recorded(program, u.name);
          if (rec == null || !Number.isFinite(rec)) continue;
          let best = 0;
          for (let j = 1; j < u.series.length; j++) if (Math.abs(u.series[j][1] - rec) < Math.abs(u.series[best][1] - rec)) best = j;
          if (Math.abs(u.series[best][1] - rec) <= sp * 0.02 + 1e-4) anchors.push(u.series[best][0]);
        }
      }
    }
    // vector series: the same, component by component
    const sv = u.seriesV;
    if (!u.tracks?.length && sv && sv.length >= 4) {
      const k = sv[0][1].length;
      if (k >= 2 && sv.every(([, v]) => v.length === k)) {
        const spans = Array.from({ length: k }, (_, c) => span(sv.map(([, v]) => v[c])));
        const total = Math.max(...spans, 1e-9);
        seeMove(
          sv.map((x) => x[0]),
          sv.map((x) => x[1]),
        );
        if (recordedVec)
          for (const program of ids) {
            const rec = recordedVec(program, u.name);
            if (!rec || rec.length !== k) continue;
            let best = 0;
            let bestD = Number.POSITIVE_INFINITY;
            for (let j = 0; j < sv.length; j++) {
              let d = 0;
              for (let c = 0; c < k; c++) d = Math.max(d, Math.abs(sv[j][1][c] - rec[c]) / (spans[c] || total));
              if (d < bestD) {
                bestD = d;
                best = j;
              }
            }
            if (bestD <= 0.02 + 1e-6) anchors.push(sv[best][0]);
          }
      }
    }
    // matrix series: the movement is what the camera or the object did before the recorded moment, and the recorded matrix
    // places the recorded moment on the trace's clock the same way the ramps do
    if (u.seriesM && u.seriesM.length >= 3) {
      seeMove(
        u.seriesM.map((x) => x[0]),
        u.seriesM.map((x) => x[1]),
      );
      if (recordedMatrix)
        for (const program of ids) {
          const rec = recordedMatrix(program, u.name);
          if (!rec?.length) continue;
          const n = rec[0].m.length;
          let best = -1;
          let bestD = Number.POSITIVE_INFINITY;
          for (let i = 0; i < u.seriesM.length; i++) {
            const v = u.seriesM[i][1];
            if (v.length !== n) continue;
            let d = 0;
            for (let c = 0; c < n; c++) d += (v[c] - rec[0].m[c]) ** 2;
            d = Math.sqrt(d);
            for (const other of rec.slice(1)) {
              let e = 0;
              for (let c = 0; c < n; c++) e += (v[c] - other.m[c]) ** 2;
              d = Math.min(d, Math.sqrt(e));
            }
            if (d < bestD) {
              bestD = d;
              best = i;
            }
          }
          // a matrix's absolute scale differs between programs; a sample nearer than half a unit means the same state
          if (best >= 0 && bestD <= 0.5) anchors.push(u.seriesM[best][0]);
        }
    }
    // per-draw tracks: one series per object, so each object's own movement counts
    if (u.tracks?.length)
      for (const d of u.tracks) {
        if (d.s.length < 2) continue;
        seeMove(
          d.s.map((x) => x[0]),
          d.s.map((x) => x[1]),
        );
      }
  }
  if (!anchors.length) return null;
  // @evidence measured: the median over the samples nearest each recorded value, so one uniform that happens to have been
  // steady across the recorded moment cannot move the tape's end on its own
  const ms = Math.round(median(anchors));
  if (!(ms > 0)) return null;
  const from = Math.max(0, Math.round(firstStill ?? 0));
  // nothing moved before the recorded moment: the site has no intro to play, and its kit keeps the older timeline
  // @evidence choice: playback begins at the last still sample, not at the page's first byte, so a 80 s loading screen is
  // not replayed as 80 s of a still picture (the samples before it are kept, they simply do not move)
  if (ms - from < INTRO_MIN_PLAY_MS) return null;
  return { ms, from, firstMoveMs: firstMoved == null ? null : Math.round(firstMoved), samples: anchors.length, src: 'trace' };
}

/**
 * Where the tapes are at `elapsedMs` of the kit's own playback. The tapes are on the page's clock, so this is the elapsed
 * time itself, counted from where the measured movement begins; never before it (a kit waiting behind its loading screen
 * shows the first sample, not a negative time).
 */
// @evidence glue: DEA's own playback clock — the tapes are on the page's clock, so playback is the elapsed time added to
// where the tape begins (the site's own easing is in the samples, not here)
export function introTime(elapsedMs: number, intro?: Pick<IntroTape, 'from'> | null): number {
  const from = intro && Number.isFinite(intro.from) && intro.from > 0 ? intro.from : 0;
  const e = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
  return from + e;
}

/** The one line a report prints about the intro tape. */
export function introLine(intro: IntroTape | null | undefined): string {
  if (!intro) return 'intro: none measured — the kit opens on the recorded moment (no sampled value moved before it)';
  const sec = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;
  const moved = intro.firstMoveMs == null ? 'no value was seen to move' : `movement starts at ${sec(intro.firstMoveMs)}`;
  return `intro: plays from ${sec(intro.from)} of the page's own load to the recorded moment at ${sec(intro.ms)} (${moved}, ${intro.samples} measured anchor(s)), then hands over to the steady-state tapes`;
}
