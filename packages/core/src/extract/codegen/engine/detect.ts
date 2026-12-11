// Phase 5 (Round 93): the engine-plugin registry — which plugins this build has, and how one is chosen.
//
// The rule the choice follows is v5's: a detection is a reading of measured evidence, and a reading that is not strong enough
// is reported as "not identified" with the signals listed, not promoted to a guess. So a plugin is chosen only when
//
//   * every signal it `requires` is present (three.js absent and a stateful loop, for the Buttermax family), and
//   * at least two of its signals are `strong`, and
//   * its weighted score reaches `MIN_SCANNED_SCORE`.
//
// A signal's weight is fixed by what it rests on: `strong` is a measured fact about the engine's structure (a ping-pong the
// recording shows, no three.js marker anywhere), `supporting` is a measured fact that other engines share (WebGL2, half-float
// targets, fullscreen quads), and `weak` rests on a name — recorded, never counted. That is the difference between "this is a
// raw WebGL2 engine with its own simulation loop" (verified) and "this is Active Theory's Hydra" (a reading, which is why the
// plugin's confidence is `likely` even when its evidence is complete).

import { buttermax } from './buttermax.ts';
import type { EngineEvidence, EngineMatch, EnginePlugin, EngineSignal } from './types.ts';

export const ENGINE_PLUGINS: EnginePlugin[] = [buttermax];

export const SIGNAL_SCORE: Record<EngineSignal['strength'], number> = { strong: 2, supporting: 1, weak: 0 };

/** What a plugin's weighted signals must reach. Chosen so one strong signal plus a few shared ones is not enough. */
export const MIN_SCANNED_SCORE = 7;

export interface EngineDetection {
  match: EngineMatch | null;
  /** the best candidate's signals, even when it was not chosen: a report lists these rather than saying nothing */
  signals: EngineSignal[];
  rejected: Array<{ id: string; score: number; reason: string }>;
}

export function scoreSignals(signals: EngineSignal[]): { score: number; strong: number } {
  let score = 0;
  let strong = 0;
  for (const s of signals) {
    score += SIGNAL_SCORE[s.strength];
    if (s.strength === 'strong') strong++;
  }
  return { score, strong };
}

/**
 * Choose an engine plugin for this evidence, or none.
 *
 * `only` names a plugin (`--engine buttermax`): the run then asks for that plugin alone, and its score is reported as it is —
 * a plugin the evidence does not support is still not chosen, because asking for it does not create the evidence.
 */
export function detectEngine(ev: EngineEvidence, opts: { only?: string | null } = {}): EngineDetection {
  const candidates = opts.only ? ENGINE_PLUGINS.filter((p) => p.id === opts.only) : ENGINE_PLUGINS;
  let best: { plugin: EnginePlugin; signals: EngineSignal[]; score: number } | null = null;
  const rejected: EngineDetection['rejected'] = [];
  for (const plugin of candidates) {
    const signals = plugin.detect(ev);
    const { score, strong } = scoreSignals(signals);
    const present = new Set(signals.map((s) => s.id));
    const missing = plugin.requires.filter((id) => !present.has(id));
    const vetoed = signals.find((s) => plugin.veto.includes(s.id));
    const reasons: string[] = [];
    if (vetoed) reasons.push(`ruled out: ${vetoed.label} (${vetoed.detail})`);
    if (missing.length) reasons.push(`missing: ${missing.join(', ')}`);
    if (strong < 2) reasons.push(`${strong} strong signal${strong === 1 ? '' : 's'} (2 needed)`);
    if (score < MIN_SCANNED_SCORE) reasons.push(`score ${score} (${MIN_SCANNED_SCORE} needed)`);
    if (reasons.length) {
      rejected.push({ id: plugin.id, score, reason: reasons.join('; ') });
      if (!best || score > best.score) best = { plugin, signals, score };
      continue;
    }
    return {
      match: {
        plugin: plugin.id,
        family: plugin.family,
        confidence: plugin.confidence,
        score,
        signals,
        rejected,
      },
      signals,
      rejected,
    };
  }
  if (opts.only && !ENGINE_PLUGINS.some((p) => p.id === opts.only))
    rejected.push({
      id: opts.only,
      score: 0,
      reason: `no engine plugin is called ${opts.only} (this build has ${ENGINE_PLUGINS.map((p) => p.id).join(', ')})`,
    });
  return { match: null, signals: best?.signals ?? [], rejected };
}

/** A one-line answer for the run's log, so a reader knows what the engine stage decided without opening the report. */
export function detectionLine(d: EngineDetection): string {
  if (d.match) {
    const strong = d.match.signals.filter((s) => s.strength === 'strong').length;
    return `engine: ${d.match.plugin} (${d.match.family}, ${d.match.confidence}, score ${d.match.score}, ${strong} strong signal${strong === 1 ? '' : 's'})`;
  }
  if (!d.signals.length) return 'engine: no engine plugin claimed (no WebGL evidence to read)';
  const why = d.rejected[0]?.reason ?? 'below the bar';
  return `engine: not identified (${d.rejected[0]?.id ?? 'no plugin'}: ${why})`;
}
