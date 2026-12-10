import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * The reference-site scoreboard: the scores DEA reached on sites it knows, against the targets written down for them.
 * A score that falls more than the tolerance below its target is a regression. Reads only finished extract runs, so
 * it can be built from saved runs offline; `dea scoreboard --sites` makes the runs first.
 */

export interface ScoreTargets {
  /** the kept result's page score (0..1) */
  page?: number;
  /** the kept result's canvas-only score (0..1) */
  canvas?: number;
  /** (b) the editable rebuild alone */
  rebuildPage?: number;
  rebuildCanvas?: number;
  /** P3: the kit must move at least this share of the site's motion in the three-mode comparison (a minimum, 0..1) */
  motionRatio?: number;
  /** P3: at most this share of the cells the site moved in may be held by the kit (a maximum, 0..1) */
  heldRatio?: number;
}

export interface ScoreboardSite {
  url: string;
  name?: string;
  targets?: ScoreTargets;
  /** passed to extract for this site (e.g. referenceMs, section, quick) */
  options?: Record<string, unknown>;
  /** why this site is on the list */
  why?: string;
  /**
   * The last three-mode measurement recorded for the site (P3): the numbers, the run they came from and one line of what
   * they mean. Documentation of a past run, not a target and not a live reading — the live numbers come from the run.
   */
  motion?: {
    measuredAt?: string;
    runId?: string;
    grid?: number;
    clockMs?: number;
    modes?: Record<string, { ssim?: number; motionRatio?: number | null; held?: number | null; moved?: number }>;
    read?: string;
  };
}

export interface ScoreboardFile {
  schema?: string;
  /** how far below a target still counts as holding it (default 0.01 = one point) */
  tolerance?: number;
  sites: ScoreboardSite[];
}

export interface RunScores {
  url: string;
  runId: string;
  extractedAt: string | null;
  quick: boolean;
  /** what the kit runs (the best of the results) */
  page: number | null;
  canvas: number | null;
  /** (a) the capture replay, the recorded frames played back */
  replayPage: number | null;
  replayCanvas: number | null;
  /** (b) the editable three.js rebuild */
  rebuildPage: number | null;
  rebuildCanvas: number | null;
  /** P3: the three modes' motion scores (idle, pointer, scroll), null when the run took none */
  motion: Record<string, MotionModeScore> | null;
  error: string | null;
}

/** One mode's numbers from the 16-cell comparison: similarity, movement, and the cells the kit held. */
export interface MotionModeScore {
  ssim?: number;
  motionRatio?: number | null;
  heldRatio?: number;
  held?: number;
  moved?: number;
  frames?: number;
}

/** 'below target (quick)': a --quick run missed a target set for full runs; shown, never a regression */
export type RowStatus = 'holds' | 'regressed' | 'below target (quick)' | 'no target' | 'no score' | 'failed';

export interface ScoreboardRow {
  name: string;
  url: string;
  status: RowStatus;
  scores: RunScores | null;
  targets: ScoreTargets;
  /** each target that was missed: the metric, the target, the score */
  misses: Array<{ metric: keyof ScoreTargets; target: number; score: number | null }>;
}

const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);

/** The compact mode scores from a run's motion-modes.json (the P3 report's own file), when extract.json carries none. */
async function readModeFile(dir: string): Promise<Record<string, MotionModeScore> | null> {
  for (const rel of [join(dir, 'motion-modes.json'), join(dir, 'extract', 'motion-modes.json')]) {
    const text = await readFile(rel, 'utf8').catch(() => null);
    if (!text) continue;
    const r = JSON.parse(text) as {
      modes?: Array<{
        mode?: string;
        /** Round 88: a mode the report marks not comparable is shown, never scored — the scoreboard must not read it */
        scored?: boolean;
        frames?: number;
        grid?: { cellSsim?: number; motionRatio?: number | null; held?: number; moved?: number; heldRatio?: number };
      }>;
    };
    const out: Record<string, MotionModeScore> = {};
    for (const m of r.modes ?? []) {
      if (!m.mode) continue;
      if (m.scored === false) continue;
      out[m.mode] = {
        ssim: num(m.grid?.cellSsim) ?? undefined,
        motionRatio: m.grid?.motionRatio ?? null,
        held: m.grid?.held,
        moved: m.grid?.moved,
        heldRatio: num(m.grid?.heldRatio) ?? undefined,
        frames: m.frames,
      };
    }
    if (Object.keys(out).length) return out;
  }
  return null;
}

/** The scores of one finished extract run, from its extract.json (run folder or the extract.json path). */
export async function readRunScores(runDir: string, runId = runDir.split(/[\\/]/).filter(Boolean).pop() ?? runDir): Promise<RunScores> {
  const file = runDir.endsWith('.json') ? runDir : join(runDir, 'extract.json');
  const e = JSON.parse(await readFile(file, 'utf8')) as {
    url?: string;
    extractedAt?: string;
    quick?: boolean;
    diff?: { final?: number; error?: string; canvas?: { final?: { score?: number } | null } } | null;
    replay?: {
      canvas?: number | null;
      page?: number | null;
      rebuild?: { canvas?: number | null; page?: number | null } | null;
      motionModes?: { modes?: Record<string, MotionModeScore> } | null;
    } | null;
  };
  let modes = e.replay?.motionModes?.modes;
  if (!modes) {
    // P3: a run can carry its three-mode comparison as its own file (packages/core/scripts/verify-modes.mts writes it into
    // the run), so a scoreboard reads the measurement that was actually taken, in either place
    const fromFile = await readModeFile(runDir.endsWith('.json') ? join(runDir, '..') : runDir).catch(() => null);
    if (fromFile) modes = fromFile;
  }
  return {
    url: e.url ?? '',
    runId,
    extractedAt: e.extractedAt ?? null,
    quick: Boolean(e.quick),
    page: num(e.diff?.final),
    canvas: num(e.diff?.canvas?.final?.score),
    replayPage: num(e.replay?.page),
    replayCanvas: num(e.replay?.canvas),
    rebuildPage: num(e.replay?.rebuild?.page),
    rebuildCanvas: num(e.replay?.rebuild?.canvas),
    motion: modes && typeof modes === 'object' ? modes : null,
    error: e.diff?.error ?? null,
  };
}

/** Judge one site: every target it has, against the run's scores. A missing score for a set target is a miss. */
export function judgeSite(site: ScoreboardSite, scores: RunScores | null, tolerance = 0.01, failure?: string): ScoreboardRow {
  const targets = site.targets ?? {};
  const name = site.name ?? site.url;
  if (!scores) return { name, url: site.url, status: 'failed', scores: null, targets, misses: [], ...(failure ? {} : {}) };
  const misses: ScoreboardRow['misses'] = [];
  for (const metric of Object.keys(targets) as Array<keyof ScoreTargets>) {
    const target = targets[metric];
    if (target == null) continue;
    const score = metricValue(scores, metric);
    // motionRatio is a minimum (the kit must move enough); heldRatio is a maximum (the kit must not hold what the site moves)
    if (score == null || (metric === 'heldRatio' ? score > target + tolerance : score < target - tolerance)) misses.push({ metric, target, score });
  }
  const any = [scores.page, scores.canvas, scores.rebuildPage, scores.rebuildCanvas].some((x) => x != null) || scores.motion != null;
  const status: RowStatus = misses.length
    ? scores.quick
      ? 'below target (quick)'
      : 'regressed'
    : !Object.keys(targets).length
      ? any
        ? 'no target'
        : 'no score'
      : 'holds';
  return { name, url: site.url, status, scores, targets, misses };
}

/**
 * The number a target is judged against. The still scores are read by name; the motion targets are read from the three
 * modes and judged at their worst: the lowest movement ratio any mode reached, and the largest held share any mode had.
 * That is the honest reading of a scoreboard target: one mode that holds still is a failure, however the others went.
 */
export function metricValue(scores: RunScores, metric: keyof ScoreTargets): number | null {
  if (metric === 'motionRatio') {
    const vals = Object.values(scores.motion ?? {})
      .map((m) => m.motionRatio)
      .filter((v): v is number => typeof v === 'number');
    return vals.length ? Math.min(...vals) : null;
  }
  if (metric === 'heldRatio') {
    const vals = Object.values(scores.motion ?? {})
      .map((m) => m.heldRatio)
      .filter((v): v is number => typeof v === 'number');
    return vals.length ? Math.max(...vals) : null;
  }
  return scores[metric as 'page' | 'canvas' | 'rebuildPage' | 'rebuildCanvas'] ?? null;
}

const pct = (x: number | null | undefined): string => (x == null ? 'n/a' : `${Math.round(x * 1000) / 10}%`);
/** Two numbers that differ but round to the same text get enough digits to show the difference. */
export function pctPair(score: number | null, target: number): [string, string] {
  if (score == null) return ['n/a', pct(target)];
  for (let d = 1; d <= 6; d++) {
    const f = (x: number) => `${(x * 100).toFixed(d).replace(/\.?0+$/, '')}%`;
    if (f(score) !== f(target)) return [f(score), f(target)];
  }
  // too close to show in digits (float noise): say how far, so a miss never reads as equal
  const gap = Math.abs(target - score);
  return [`${pct(target)} ${score < target ? 'minus' : 'plus'} ${gap.toExponential(1)}`, pct(target)];
}
const cell = (score: number | null, target: number | undefined): string => (target == null ? pct(score) : `${pct(score)} (target ${pct(target)})`);

/** The cells the kit held, per mode (idle/pointer/scroll), as held of moved: the P3 motion score beside the still ones. */
export function heldCells(s: RunScores | null): string {
  const m = s?.motion;
  if (!m) return 'n/a';
  const one = (mode: string): string => {
    const x = m[mode];
    if (!x) return '–';
    return x.moved ? `${x.held}/${x.moved}` : '0/0';
  };
  return `${one('idle')} · ${one('pointer')} · ${one('scroll')}`;
}

/** The kit's movement against the site's, at its worst mode (a minimum, matching the motionRatio target). */
export function motionCell(s: RunScores | null): string {
  const vals = Object.values(s?.motion ?? {})
    .map((m) => m.motionRatio)
    .filter((v): v is number => typeof v === 'number');
  return vals.length ? pct(Math.min(...vals)) : 'n/a';
}

export function scoreboardMd(rows: ScoreboardRow[], failures: Record<string, string> = {}): string {
  const out = [
    '# DEA scoreboard',
    '',
    'Scores DEA reached on its reference sites. Kept = what the kit runs; (a) = the capture replay (the recorded frames played',
    'back, ground truth); (b) = the editable three.js rebuild. A score more than the tolerance below its target is a regression.',
    '',
    '| Site | Status | Kept page | Kept canvas | (a) canvas | (b) page | (b) canvas | held i/p/s | kit/site | Run |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  for (const r of rows) {
    const s = r.scores;
    out.push(
      `| ${r.name} | ${r.status}${s?.quick ? ' (quick)' : ''} | ${cell(s?.page ?? null, r.targets.page)} | ${cell(s?.canvas ?? null, r.targets.canvas)} | ${pct(s?.replayCanvas)} | ${cell(s?.rebuildPage ?? null, r.targets.rebuildPage)} | ${cell(s?.rebuildCanvas ?? null, r.targets.rebuildCanvas)} | ${heldCells(s)} | ${motionCell(s)} | ${s?.runId ?? '-'} |`,
    );
  }
  const bad = rows.filter((r) => r.status === 'regressed');
  const failed = rows.filter((r) => r.status === 'failed');
  out.push('');
  if (bad.length) {
    out.push(`## Regressions (${bad.length})`, '');
    for (const r of bad)
      for (const m of r.misses) {
        const [sc, tg] = pctPair(m.score, m.target);
        out.push(`- ${r.name}: ${m.metric} ${sc}, target ${tg}`);
      }
    out.push('');
  }
  if (failed.length) {
    out.push(`## Did not run (${failed.length})`, '');
    for (const r of failed) out.push(`- ${r.name}: ${failures[r.url] ?? 'no run'}`);
    out.push('');
  }
  const quickMiss = rows.filter((r) => r.status === 'below target (quick)');
  if (quickMiss.length) {
    out.push(`## Below target in --quick runs (${quickMiss.length}, not regressions: targets are for full runs)`, '');
    for (const r of quickMiss)
      for (const m of r.misses) {
        const [sc, tg] = pctPair(m.score, m.target);
        out.push(`- ${r.name}: ${m.metric} ${sc}, target ${tg}`);
      }
    out.push('');
  }
  if (!bad.length && !failed.length) out.push(quickMiss.length ? 'No regressions in full runs.' : 'Every target holds.', '');
  return `${out.join('\n')}`;
}

/** Read and check a sites file. */
export function parseScoreboardFile(text: string): ScoreboardFile {
  const f = JSON.parse(text) as ScoreboardFile;
  if (!Array.isArray(f.sites) || !f.sites.length) throw new Error('the scoreboard file needs a non-empty "sites" list');
  for (const s of f.sites) {
    if (typeof s.url !== 'string' || !/^https?:\/\//.test(s.url)) throw new Error(`every site needs an http(s) url (got ${JSON.stringify(s.url)})`);
    for (const [k, v] of Object.entries(s.targets ?? {}))
      if (!['page', 'canvas', 'rebuildPage', 'rebuildCanvas', 'motionRatio', 'heldRatio'].includes(k) || typeof v !== 'number' || v < 0 || v > 1)
        throw new Error(
          `${s.url}: target ${k} must be one of page, canvas, rebuildPage, rebuildCanvas, motionRatio (a minimum) or heldRatio (a maximum), between 0 and 1`,
        );
  }
  return f;
}
