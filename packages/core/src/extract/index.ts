import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { cpus, platform, totalmem } from 'node:os';
import { basename, join, relative } from 'node:path';
import type { Browser } from 'playwright';
import { decodeAssets } from '../assets/index.ts';
import { inspectAndRecoverAssets, type RecoveryReport, recoveryLine, recoveryNeedsRebuild, renderRecoveryMd } from '../assets/recover.ts';
import { LOADER_VISIBLE, launchBrowser, releaseBrowser, withSharedBrowser } from '../browser/open.ts';
import type { PhaseInfo } from '../browser/phase.ts';
import { type CacheStats, ContentCache, cacheKey, currentCache, fmtMb, withCache } from '../cache.ts';
import { type Driver, driverText, type TraceDoc, traceWebGL } from '../debug/trace.ts';
import { type DesignDoc, decodeDesign } from '../design/index.ts';
import { type BootInfo, bootInfo, buildLedger, type PageMapInfo, renderLedgerMd, type ScrollTapeInfo } from '../evidence/ledger.ts';
import { listRuns, newRunId, RunWriter, resolveRun, runsDir } from '../evidence/run.ts';
import { type Gap, renderGaps } from '../gaps.ts';
import { decodeMotion, type GsapNode, gsapModule, type MotionDoc } from '../motion/index.ts';
import { pool } from '../pool.ts';
import { REPLAY_CAPTURE_SCRIPT } from '../replay/capture.ts';
import { motionChannels, renderMotionChannelsMd } from '../replay/channels.ts';
import { clockLine, cssMotionChannels, unmeasuredLine } from '../replay/clock.ts';
import { attachDomBoxes, type DomBoxMatch, domQuadsFromMaterials, domSyncLine, keepDomMatches, type RawDomMatch } from '../replay/domsync.ts';
import {
  animateEntries,
  buildGraph,
  type CaptureDoc,
  compactCapture,
  fitCapture,
  placeholderTextures,
  postImageTextures,
  renderGraphMd,
  TEX_GRID,
  textAtlasTextures,
} from '../replay/graph.ts';
import { fitInputs, type InputMap, inferInputs, inputsSummary, mapProbePrograms, type ProbeData, type ProbeReport } from '../replay/inputs.ts';
import { introLine, traceIntro } from '../replay/intro.ts';
import { carryAcrossShiftedPasses, matrixChannelsFromTrace } from '../replay/matrices.ts';
import { compareModes, type MotionModesReport, modeScores, motionModesLine, renderMotionModesMd } from '../replay/modes.ts';
import { REPLAY_PLAYER } from '../replay/player.ts';
import { animatedKeys, perDrawMatricesFromTrace, perDrawRampsFromTrace, rampsFromTrace } from '../replay/ramps.ts';
import {
  compactFrames,
  PROXY_GRID,
  packProxies,
  type RebuildStats,
  rebuildMd,
  rebuildPipeline,
  type StandInInfo,
  type StandInPlace,
  standinSummary,
} from '../replay/rebuild.ts';
import { REBUILD_RUNNER } from '../replay/runner.ts';
import { recoverScene, sceneGlb, sceneMd, sceneModule } from '../replay/scene.ts';
import { buildPageMap, fitScrollTape, pageMapMd, type ScrollTapeFit, tapeMoved } from '../replay/scrolltape.ts';
import { fitTape } from '../replay/tape.ts';
import type { InspectOptions } from '../see/inspect.ts';
import type { NetworkSummary } from '../see/network.ts';
import {
  bundleStack,
  chooseStackTarget,
  kitThreeRevision,
  mergeStack,
  resolveKitTarget,
  type StackDoc,
  type StackHit,
  stackDoc,
  stackLine,
  stackMd,
  type TargetChoice,
} from '../see/stack.ts';
import { currentTimings, overBudget, type StageTiming, Timings, type TimingsDoc, timed, withTimings } from '../timings.ts';
import {
  analyzeArchitecture,
  detectDomSync,
  glslTokens,
  type OrderedPass,
  renderArchitectureMd,
  researchArchitecture,
  type TeardownHint,
} from './architecture.ts';
import type { FontFile } from './codegen/fonts.ts';
import { engineCodegen, heroCodegen, siteCodegen } from './codegen/index.ts';
import { checkL4, l4Line, renderL4Md } from './codegen/l4.ts';
import { copySiteAssets, engineFingerprint, localAssetPaths, siteFingerprint, writeCodegenInputs } from './codegen/regen.ts';
import { runCodegenStage } from './codegen/stages.ts';
import { checkFrames, type FrameCheckReport, frameStats, MODULE_PREVIEW, type RebuildDecision, renderFrameCheckMd, shouldRebuild } from './framecheck.ts';
import { type FullPageResult, type PageStopsResult, pageStopsMd, readFullPage, scorePageStops, stopsSheet } from './fullpage.ts';
import {
  type HeroLayout,
  heroHtml,
  keyframesCss,
  type Observed,
  type PipelinePass,
  type ProgramSource,
  particlesStandin,
  pickPrograms,
  pipelineModule,
  projectFiles,
  type ShaderModule,
  type Standin,
  shaderModule,
  type Target,
  threeRevision,
  tokenFiles,
  withScroll,
} from './generate.ts';
import { HOVER_READ, type HoverState, hoverKeys, hoverSummary, mergeHover, probeHoverStates } from './hover.ts';
import { inputsMd } from './inputsreport.ts';
import {
  classifyInputs,
  diffStates,
  framesStrip,
  INTERACTION_SCRIPT,
  type InteractionResult,
  interactionMd,
  meanResponse,
  scoreInteraction,
  setDragStep,
} from './interaction.ts';
import { type KitManifest, libraryAdd } from './library.ts';
import { captureKitFrames, captureSiteFrames, decodeFrames, type PlaybackReport, playbackLine, renderPlaybackMd, scorePlayback } from './motion.ts';
import { ownAssetsPage, pageIsWorthKeeping } from './pagelayer.ts';
import { domPageMap } from './pagemap.ts';
import {
  compareImages,
  envLine,
  kitInteraction,
  kitSteadiness,
  LAYOUT_READ,
  overlayMask,
  overlayNote,
  panelColumns,
  placeholderPng,
  previewHtml,
  type RefEnv,
  readLayout,
  referenceShot,
  renderPreview,
  type Similarity,
  serveDir,
  sideBySide,
  type UiOverlay,
  withoutUi,
} from './preview.ts';
import {
  detectTechniques,
  type Finding,
  type Knob,
  type Params,
  providersFromEnv,
  type ResearchResult,
  researchLoop,
  researchTechniques,
  type SearchProvider,
  type Technique,
} from './research.ts';
import { type CanvasScore, canvasLine, compareCanvas } from './score.ts';
import { probeScroll, type ScrollProbe, siteScrollMechanism, summarizeScrollProbe } from './scrollprobe.ts';

/**
 * Round 35: without a recording there is no (a) or (b), but the canvas still gets a score: DEA's own start (the shader
 * modules on a full-screen quad) against the site's canvas. igloo.inc's unrecorded run printed "canvas 66.1%" next to
 * "replay: not recorded", which read like a (b) score. Say what it is.
 */
/**
 * Round 38: one line saying what each --own-assets placeholder kind costs on the canvas, from the never-shipped variants.
 * A variant that keeps the site's images and still scores like the shipped rebuild means the images were not the loss.
 */
/**
 * Round 40: the materials whose stand-ins --own-assets-cost scores one at a time: the `max` with the most stand-ins (ties:
 * the most site vertices), so the cost line says which material's meshes the (b) gap comes from.
 */
export function costMaterials(list: StandInInfo[], max = 6): Array<{ material: number; program: string; n: number; vertices: number }> {
  const by = new Map<number, { material: number; program: string; n: number; vertices: number }>();
  for (const r of list) {
    const m = by.get(r.material) ?? { material: r.material, program: r.program, n: 0, vertices: 0 };
    m.n++;
    m.vertices += r.vertices;
    by.set(r.material, m);
  }
  return [...by.values()].sort((a, b) => b.n - a.n || b.vertices - a.vertices).slice(0, max);
}

/**
 * Round 53: the --own-assets-cost material variants, one per group of materials whose stand-ins share a position buffer.
 * Since Round 50 a real material keeps every draw of its buffers real, so on lusion.co materials 4, 6 and 5 each scored exactly
 * like "the site's real meshes" (91.6%) and used up the budget the colour grids needed. Materials that share buffers are
 * scored once together; a group holding every stand-in is left out (it is the real-meshes variant again). Largest first.
 */
export function costMaterialGroups(list: StandInInfo[], max = 6): Array<{ materials: number[]; programs: string[]; n: number; vertices: number }> {
  const parent = new Map<number, number>();
  const find = (m: number): number => {
    let r = m;
    while (parent.get(r) !== r) r = parent.get(r) as number;
    parent.set(m, r);
    return r;
  };
  for (const r of list) if (!parent.has(r.material)) parent.set(r.material, r.material);
  const byBuf = new Map<number, number>();
  for (const r of list) {
    if (r.buf == null) continue;
    const other = byBuf.get(r.buf);
    if (other == null) byBuf.set(r.buf, r.material);
    else {
      const a = find(other);
      const b = find(r.material);
      if (a !== b) parent.set(b, a);
    }
  }
  const groups = new Map<number, { materials: number[]; programs: string[]; n: number; vertices: number }>();
  for (const r of list) {
    const k = find(r.material);
    const g = groups.get(k) ?? { materials: [], programs: [], n: 0, vertices: 0 };
    if (!g.materials.includes(r.material)) {
      g.materials.push(r.material);
      g.programs.push(r.program);
    }
    g.n++;
    g.vertices += r.vertices;
    groups.set(k, g);
  }
  return [...groups.values()]
    .filter((g) => g.n < list.length)
    .sort((a, b) => b.n - a.n || b.vertices - a.vertices)
    .slice(0, max);
}

/** Round 46: the finer colour grids --own-assets-cost scores (never shipped): 16 and 32 cells per side, those finer than the shipped one */
/** Round 47: frames to record: --frames clamped to 2-120, default 2 (quick too: one frame has no clocks, nothing animates) */
export function recordFrameCount(n?: number): number {
  return n != null && Number.isFinite(n) ? Math.max(2, Math.min(120, Math.round(n))) : 2;
}

/**
 * Round 61: the meshes of the material whose stand-ins hold the most of the site's vertices (outline shells and boxes
 * aside), one cost variant per vertex buffer, the biggest first. three.js keyframes' material 5 (normal #397) costs +3.9
 * canvas points as a whole across five meshes (46938, 23062, 19672, 12782 and 1792 vertices, each drawn twice): which one
 * holds the points decides where a better stand-in pays. Empty when that material has one mesh.
 */
export function costMeshSplit(
  list: StandInInfo[],
  max = 3,
): Array<{ buf: number; material: number; program: string; vertices: number; standInVertices: number; flipped: number; n: number }> {
  const ok = list.filter((s) => s.buf != null && !s.box && !/outline|silhouette|inverted.?hull|contour/i.test(s.program));
  const byMat = new Map<number, number>();
  for (const s of ok) byMat.set(s.material, (byMat.get(s.material) ?? 0) + s.vertices);
  const top = [...byMat].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top == null) return [];
  const byBuf = new Map<number, { buf: number; material: number; program: string; vertices: number; standInVertices: number; flipped: number; n: number }>();
  for (const s of ok) {
    if (s.material !== top || s.buf == null) continue;
    const g = byBuf.get(s.buf);
    if (g) g.n++;
    else
      byBuf.set(s.buf, {
        buf: s.buf,
        material: s.material,
        program: s.program,
        vertices: s.vertices,
        standInVertices: s.standInVertices,
        flipped: s.flipped ?? 0,
        n: 1,
      });
  }
  if (byBuf.size < 2) return [];
  return [...byBuf.values()].sort((a, b) => b.vertices - a.vertices).slice(0, max);
}

/**
 * Round 65: the objects inside one shared vertex buffer. lusion.co's 100 stand-ins all read one buffer, so the per-material
 * and per-mesh lines equal the real-meshes one (+1.5). The buffer with the most stand-ins (at least 4): its `max` biggest
 * draws one at a time, and the rest together.
 */
export function costDrawSplit(
  list: StandInInfo[],
  max = 3,
): {
  buf: number;
  total: number;
  top: Array<{ draw: string; material: number; program: string; vertices: number; standInVertices: number; draws: number }>;
  rest: string[];
  restVertices: number;
  /** Round 67: draws the other keys own together */
  restDraws: number;
} | null {
  const ok = list.filter((s) => s.buf != null && s.draw && !s.box && !/outline|silhouette|inverted.?hull|contour/i.test(s.program));
  const byBuf = new Map<number, StandInInfo[]>();
  for (const s of ok) byBuf.set(s.buf as number, [...(byBuf.get(s.buf as number) ?? []), s]);
  const best = [...byBuf].sort((a, b) => b[1].length - a[1].length)[0];
  if (!best) return null;
  // a draw repeated in later frames is one object
  const uniq = new Map<string, StandInInfo>();
  // Round 67: how many draws each key owns (lusion.co: 44, 44, 4, 4, 4), the name a key goes by in the cost lines
  const count = new Map<string, number>();
  for (const s of best[1]) {
    count.set(s.draw as string, (count.get(s.draw as string) ?? 0) + 1);
    if (!uniq.has(s.draw as string)) uniq.set(s.draw as string, s);
  }
  if (uniq.size < 4) return null;
  // Round 68: equal vertex counts (lusion.co: all five are 4940) sort by draws, then material, so the order is stable
  const sorted = [...uniq.values()].sort(
    (a, b) => b.vertices - a.vertices || (count.get(b.draw as string) ?? 0) - (count.get(a.draw as string) ?? 0) || a.material - b.material,
  );
  const top = sorted.slice(0, max);
  const rest = sorted.slice(max);
  return {
    buf: best[0],
    total: sorted.length,
    top: top.map((s) => ({
      draw: s.draw as string,
      material: s.material,
      program: s.program,
      vertices: s.vertices,
      standInVertices: s.standInVertices,
      draws: count.get(s.draw as string) ?? 1,
    })),
    rest: rest.map((s) => s.draw as string),
    restVertices: rest.reduce((n, s) => n + s.vertices, 0),
    restDraws: rest.reduce((n, s) => n + (count.get(s.draw as string) ?? 1), 0),
  };
}

/** Round 67: the kit's uniform-ramp timeline in extract.json */
export interface RampSummary {
  played: number;
  programs: number;
  /** the recorded moment on the trace's sample clock, s */
  fromS: number | null;
  /** how long the ramps play before holding, s */
  forS: number;
  /** how long the trace's series really ran, s */
  traceS: number;
  /** uniforms the trace never brought to their recorded value */
  leftOut: string[];
  /** Round 68: the programs those sit on */
  leftOutPrograms?: number;
  /** Round 68: uniforms whose trace ended at the recorded moment (dropped: nothing to play) */
  ended?: string[];
  /** Round 78: ramps measured to repeat, with the period each plays at (ms) */
  loops?: Array<{ uniform: string; period: number }>;
  /** Round 80: how many of the ramps carry a vector (a vec2/vec3/vec4 uniform the trace watched drift) */
  vectors?: number;
}

/** Round 81: the per-draw time tape in extract.json (uniforms a site sets once per object) */
export interface PerDrawSummary {
  /** uniforms with a per-draw channel */
  channels: number;
  programs: number;
  /** draws that took their own measured series */
  draws: number;
  /** components per value, as recorded (4: a vec4, 92: a list of 23 vec4s) */
  components: number[];
  /** the recorded moment on the trace's sample clock, s */
  fromS: number | null;
  /** s the longest channel plays past the recorded moment */
  forS: number;
  /** uniforms whose recorded draws could not be matched to a measured series */
  leftOut: string[];
}

/** Round 78: the kit's matrix time tape in extract.json */
export interface MatrixSummary {
  /** channels on the tape */
  channels: number;
  /** how many are measured from the trace, and how many come from the recording's timed frames */
  measured: number;
  captured: number;
  /** s the longest channel plays past the recorded moment */
  forS: number;
  /** matrix uniforms the trace saw move whose recorded value it never reached */
  leftOut: string[];
  /** matrix uniforms whose matrices the trace cannot tell apart (several objects share one modelMatrix) */
  ambiguous: string[];
  /** matrix uniforms whose series ended at the recorded moment */
  ended: string[];
}

/**
 * Round 70: which stand-in grid pays on this site, from the cost run's grid lines. A finer grid is worth it at +0.5 canvas or
 * more; between two that are within 0.2 of each other the smaller kit wins (lusion.co: 24 cells +1.5 for 227 KB against 32
 * cells +1.3 for 288 KB). Advice only: --stand-in-grid N ships it.
 */
export function gridAdvice(shipped: number | null, cost: Array<{ what: string; canvas: number | null; skipped?: string }>, current: number): string | null {
  if (shipped == null) return null;
  const lines = cost
    .map((c) => {
      const g = /on a (\d+)-cell grid/.exec(c.what);
      const kb = /kit ([+-]\d+) KB/.exec(c.what);
      return g && c.canvas != null && !c.skipped ? { grid: Number(g[1]), gain: (c.canvas - shipped) * 100, kb: kb ? Number(kb[1]) : null } : null;
    })
    .filter((x): x is { grid: number; gain: number; kb: number | null } => x != null);
  if (!lines.length) return null;
  const top = Math.max(...lines.map((l) => l.gain));
  const near = lines.filter((l) => l.gain >= top - 0.2).sort((a, b) => (a.kb ?? a.grid) - (b.kb ?? b.grid) || a.grid - b.grid)[0];
  const f = (l: { grid: number; gain: number; kb: number | null }) =>
    `${l.grid} cells ${l.gain >= 0 ? '+' : ''}${l.gain.toFixed(1)}${l.kb != null ? ` (${l.kb >= 0 ? '+' : ''}${l.kb} KB)` : ''}`;
  // Round 72: a grid line the budget dropped is named, so "pays" is never claimed over an unmeasured grid without saying so
  const unmeasured = cost
    .filter((c) => c.skipped)
    .map((c) => /on a (\d+)-cell grid/.exec(c.what)?.[1])
    .filter((g): g is string => g != null)
    .map((g) => `${g} cells: not measured (budget)`);
  const all = [...lines.map(f), ...unmeasured].join(', ');
  return near.gain >= 0.5
    ? `stand-in grid: ${all}; ${near.grid} cells pays on this site: --stand-in-grid ${near.grid} ships it (now ${current})`
    : `stand-in grid: ${all}; none gains 0.5, keep ${current} cells`;
}

/** Round 72: the extract.md line for the text atlases */
export function atlasText(a: {
  textures: number[];
  programs: number[];
  skipped: Array<{ program: number; uniform: string; tex: number; why: string }>;
}): string {
  const kept = a.textures.length
    ? `text atlases kept as recorded: ${a.textures.length} image${a.textures.length === 1 ? '' : 's'} (${a.textures.join(', ')}) sampled by ${a.programs.length} text program${a.programs.length === 1 ? '' : 's'} (${a.programs.join(', ')})`
    : 'text atlases kept as recorded: none';
  const sk = a.skipped.map((s) => `${s.uniform} on program ${s.program} (image ${s.tex}): ${s.why}`).join('; ');
  return sk ? `${kept}; skipped ${sk}` : kept;
}

/** Round 71: the cache key of a page's advised stand-in grid (one per page, viewport and section; the latest cost run wins) */
export function gridKey(url: string, vp: unknown, section: string | null): string {
  return cacheKey('grid', 1, url, vp, section);
}

/** Round 71: the grid a cost run advised for this page, or null */
export async function readGrid(cache: Pick<ContentCache, 'get'>, key: string): Promise<{ grid: number; gain: number; kb: number | null; made: string } | null> {
  const d = await cache.get('grid', key);
  if (!d) return null;
  try {
    const g = JSON.parse(await readFile(join(d, 'grid.json'), 'utf8')) as { grid?: number; gain?: number; kb?: number | null; made?: string };
    if (!Number.isInteger(g.grid) || (g.grid as number) < 2) return null;
    return { grid: g.grid as number, gain: g.gain ?? 0, kb: g.kb ?? null, made: g.made ?? 'an earlier run' };
  } catch {
    return null;
  }
}

/** Round 71: the grid gridAdvice recommends, as data (null when none gains 0.5) */
export function gridPick(
  shipped: number | null,
  cost: Array<{ what: string; canvas: number | null; skipped?: string }>,
): { grid: number; gain: number; kb: number | null } | null {
  if (shipped == null) return null;
  const lines = cost
    .map((c) => {
      const g = /on a (\d+)-cell grid/.exec(c.what);
      const kb = /kit ([+-]\d+) KB/.exec(c.what);
      return g && c.canvas != null && !c.skipped ? { grid: Number(g[1]), gain: (c.canvas - shipped) * 100, kb: kb ? Number(kb[1]) : null } : null;
    })
    .filter((x): x is { grid: number; gain: number; kb: number | null } => x != null);
  if (!lines.length) return null;
  const top = Math.max(...lines.map((l) => l.gain));
  const near = lines.filter((l) => l.gain >= top - 0.2).sort((a, b) => (a.kb ?? a.grid) - (b.kb ?? b.grid) || a.grid - b.grid)[0];
  return near.gain >= 0.5 ? near : null;
}

/** Round 70: the --trace-ms hint names a longer trace than the one that ran (it said 180000 after a 180000 run) */
export function traceHint(ranS: number): string {
  const next = ranS < 150 ? 180 : Math.ceil((ranS + 60) / 30) * 30;
  return `try --trace-ms ${next * 1000}`;
}

/** Round 67: the extract.md line for the ramps */
export function rampsText(r: RampSummary): string {
  const out = `${r.leftOut.length ? `; left out: ${r.leftOut.join(', ')}${r.leftOutPrograms ? ` on ${r.leftOutPrograms} programs` : ''} (${traceHint(r.traceS)})` : ''}${r.ended?.length ? `; the trace ended at the recorded moment for ${r.ended.join(', ')}` : ''}`;
  const loops = r.loops?.length ? `; looping at the measured period: ${r.loops.map((l) => `${l.uniform} (${Math.round(l.period)} ms)`).join(', ')}` : '';
  const vec = r.vectors ? `, ${r.vectors} of them vector uniforms` : '';
  return r.played
    ? `timeline: ${r.played} uniform ramp${r.played === 1 ? '' : 's'}${vec} on ${r.programs} program${r.programs === 1 ? '' : 's'} play ${r.forS} s from the recorded moment (${r.fromS} s on a ${r.traceS} s trace), then hold${loops}${out}`
    : `timeline: none, the kit holds the recorded frame (trace ${r.traceS} s)${out}`;
}

/** Round 78: the extract.md line for the matrix time tape */
export function matrixText(m: MatrixSummary): string {
  if (!m.channels) {
    const why = m.ambiguous.length
      ? `; left out (the trace's samples jump between matrices): ${m.ambiguous.join(', ')}`
      : m.ended.length
        ? `; stopped at the recorded moment: ${m.ended.join(', ')}`
        : '';
    return `matrix time tape: none: the camera and the model matrices are held at the scored frame${why}`;
  }
  const out = `${m.ambiguous.length ? `; left out: ${m.ambiguous.join(', ')} (the trace's samples jump between matrices)` : ''}${m.ended.length ? `; stopped at the recorded moment: ${m.ended.join(', ')}` : ''}`;
  return `matrix time tape: ${m.channels} channel(s) (${m.measured} measured, ${m.captured} captured) play ${m.forS} s past the recorded moment${out}`;
}

/** Round 81: the extract.md line for the per-draw time tape */
export function perDrawText(p: PerDrawSummary): string {
  if (!p.channels)
    return `per-draw time tape: none: uniforms a site sets once per draw are held at the scored frame${p.leftOut.length ? ` (no recorded draw came near a measured value: ${p.leftOut.join(', ')})` : ''}`;
  return `per-draw time tape: ${p.channels} uniform(s) on ${p.programs} program(s), ${p.draws} draws each with its own measured series (${p.components.map((k) => `vec${k}`).join(', ')}), play ${p.forS} s past the recorded moment${p.leftOut.length ? `; left out: ${p.leftOut.join(', ')}` : ''}`;
}

/** Round 67: a key's name in the cost lines, by the draws it owns ("the 44-draw key, material 4") */
export function drawKeyName(t: { draws: number; material: number }): string {
  return `the ${t.draws}-draw key (material ${t.material})`;
}

/**
 * Round 67: what a finer stand-in grid costs, from the variant's own stats: the stand-in vertices of the given keys against
 * the shipped ones, and the kit's pipeline.json plus data.bin bytes against the shipped kit's
 */
export function gridCost(
  keys: string[],
  shipped: { standIns: StandInInfo[]; bytes: number },
  variant: { standIns: StandInInfo[]; bytes: number },
): { before: number; after: number; bytes: number; line: string } {
  const sum = (list: StandInInfo[]) => {
    const seen = new Set<string>();
    let n = 0;
    for (const s of list)
      if (s.draw && keys.includes(s.draw) && !seen.has(s.draw)) {
        seen.add(s.draw);
        n += s.standInVertices;
      }
    return n;
  };
  const before = sum(shipped.standIns);
  const after = sum(variant.standIns);
  const bytes = variant.bytes - shipped.bytes;
  const kb = Math.round(Math.abs(bytes) / 1024);
  return {
    before,
    after,
    bytes,
    line: `stand-in vertices ${before} -> ${after} (${after >= before ? '+' : ''}${after - before}), kit ${bytes >= 0 ? '+' : '-'}${kb} KB`,
  };
}

/**
 * Round 73: the cost run's grid lines build the whole kit at the finer grid, exactly what --stand-in-grid N ships, so the
 * score and the bytes they quote are the shipped kit's. Building only some keys finer (Round 67) made a mixed kit that packs
 * less well (lusion.co: +227 KB quoted, +139.4 KB shipped)
 */
export function gridVariantOpts(base: number, scale: number): { proxyGrid: number } {
  return { proxyGrid: Math.max(2, Math.round(base * scale)) };
}

/** Round 73: the log line when --stand-in-grid is given, naming the grid this page's cost run advised, if any */
export function gridFlagLine(flag: number, cached: { grid: number; made: string } | null): string {
  const advice = cached
    ? cached.grid === flag
      ? `; this page's cost run of ${cached.made} advised the same`
      : `; this page's cost run of ${cached.made} advised ${cached.grid}`
    : '';
  return `stand-in grid: ${flag} cells (--stand-in-grid)${advice}`;
}

/** Round 63: the cache key of a page's tuning (one per page, viewport and section; the latest full run wins) */
export function tuningKey(url: string, vp: unknown, section: string | null): string {
  return cacheKey('tuning', 1, url, vp, section);
}

/** Round 63: a full run's cached tuning (settings and text layout), or null */
export async function readTuning(
  cache: Pick<ContentCache, 'get'>,
  key: string,
): Promise<{ params: Params; layout: HeroLayout | null; made: string; quick: boolean } | null> {
  const d = await cache.get('tuning', key);
  if (!d) return null;
  try {
    const t = JSON.parse(await readFile(join(d, 'tuning.json'), 'utf8')) as { params?: Params; layout?: HeroLayout | null; quick?: boolean };
    const m = JSON.parse(await readFile(join(d, 'meta.json'), 'utf8')) as { made?: string };
    if (!t.params || typeof t.params !== 'object') return null;
    return { params: t.params, layout: t.layout ?? null, made: m.made ?? 'an earlier run', quick: t.quick === true };
  } catch {
    return null;
  }
}

/** Round 63 fix: which cached tuning wins; a text layout outranks a full sweep, a full sweep outranks --quick */
export function tuningRank(hasLayout: boolean, quick: boolean): number {
  return (hasLayout ? 2 : 0) + (quick ? 0 : 1);
}

export function costGrids(shipped: number): number[] {
  // Round 63: 64 measured too, now that 32 ships
  return [16, 32, 64].filter((g) => g > shipped);
}

/** Round 50: default seconds --own-assets-cost may spend on its variants */
export const OWN_COST_BUDGET_S = 240;

/** Round 50: --own-assets-cost-budget clamped to 30-3600 s; the default when unset or not a number */
export function ownCostBudget(s?: number): number {
  return s != null && Number.isFinite(s) ? Math.max(30, Math.min(3600, Math.round(s))) : OWN_COST_BUDGET_S;
}

/**
 * Round 50: whether one more variant fits: the time spent so far plus the slowest variant scored yet (the first one always
 * runs, so the line has at least one number)
 */
export function costFits(spentMs: number, slowestMs: number, budgetS: number): boolean {
  return spentMs === 0 || spentMs + slowestMs <= budgetS * 1000;
}

export function ownCostLine(shipped: number | null, cost: Array<{ what: string; canvas: number | null; page: number; skipped?: string }>): string {
  const p = (x: number) => `${Math.round(x * 1000) / 10}%`;
  const parts = cost.map((c) => {
    if (c.skipped) return `${c.what}: not scored (${c.skipped})`;
    if (c.canvas == null) return `${c.what}: canvas n/a, page ${p(c.page)}`;
    const gain = shipped != null ? ` (${c.canvas >= shipped ? '+' : ''}${Math.round((c.canvas - shipped) * 1000) / 10} points)` : '';
    return `${c.what}: canvas ${p(c.canvas)}${gain}, page ${p(c.page)}`;
  });
  return `--own-assets cost (variants scored, never shipped; shipped canvas ${shipped != null ? p(shipped) : 'n/a'}): ${parts.join(' · ')}`;
}

export const UNRECORDED_CANVAS_NOTE = "(DEA's own shader-module draft, not (a) or (b): nothing was recorded, so this is not a rebuild score)";

export interface ExtractOptions extends InspectOptions {
  /** `auto` (the default since P3) reads the stack evidence and picks three/react/next; or name the shell */
  to?: Target | 'auto';
  /**
   * rough and fast: one recorded frame, a reference watch that stops when the page settles (20 s cap), no motion
   * decode, a 10 s trace (Round 66; --trace-ms for longer), no parameter sweep, no research, no build check. Labelled QUICK in every report.
   */
  quick?: boolean;
  /** do not read or write DEA's content cache (static files, stage runs, the reference capture) */
  noCache?: boolean;
  /** where the cache lives (default <DEA_HOME>/cache) */
  cacheDir?: string;
  /** the cache's size cap in MB (default 1024); the least recently used entries go first */
  cacheMaxMb?: number;
  /** how many decoders run side by side (default 3; 1 runs them one after another) */
  concurrency?: number;
  /** run the decoders while the reference is captured (faster with a GPU; without one a heavy intro may not finish) */
  overlap?: boolean;
  /** a CSS selector: keep only motion whose targets or triggers mention it */
  section?: string;
  /** reference textures by path but write neutral placeholders of the same size instead of the site's files */
  ownAssets?: boolean;
  /**
   * Round 38: with --own-assets, also score two variants that are never shipped (real images + stand-in meshes, image grids +
   * real meshes), so the report says what each placeholder kind costs (three.js keyframes: images ~11 points, shapes ~26)
   */
  ownAssetsCost?: boolean;
  /**
   * Round 46: cells per side of each image's colour grid with --own-assets (default TEX_GRID = 32 since Round 63, Jehad's call; 2-64). A finer grid keeps more
   * of the site's artwork (three.js keyframes bakes all its colour into one atlas, so 8x8 cells cost about 7 points): the
   * user's call, never DEA's default.
   */
  ownAssetsGrid?: number;
  /**
   * Round 50: seconds --own-assets-cost may spend scoring its variants (default OWN_COST_BUDGET_S = 240). Each variant is a full
   * render and score: lusion.co (76 passes, 170 draws) ran past 300 s on a software GPU. Variants left when the budget runs
   * out are listed as not scored, so the line still says what was measured.
   */
  ownAssetsCostBudget?: number;
  /** Round 70: stand-in grid cells per axis under --own-assets (default 16); the cost run's grid lines say which one pays */
  standInGrid?: number;
  /**
   * Round 52: score only the --own-assets-cost variants, from the recording an earlier run with the same flags left in the
   * cache: no new watch of the site, no text-layout judging, whole-page read, sweep, research, interaction or build check.
   * lusion.co's base extract plus one variant ran past 300 s on a software GPU. Fails at once when nothing is cached.
   */
  ownAssetsCostOnly?: boolean;
  /** reuse earlier runs instead of opening the site again */
  from?: { design?: string; motion?: string; assets?: string; trace?: string; code?: string };
  /** a `dea code` run (or its code/teardown folder) whose class + shader inventory names the passes; loaded from the latest code run for the same site when absent */
  teardownDir?: string;
  /** check the asset files and put back what is missing or corrupt before the kit is built (default true) */
  recoverAssets?: boolean;
  /** the frame-by-frame self-check after the kit renders, and the one rebuild it can trigger (default true) */
  selfCheck?: boolean;
  /** the playback check (the live site and the kit, frame by frame over time): on by default in a full run, and only in a
   * --quick run when this is set */
  playback?: boolean;
  /** P3: the three-mode comparison (idle, pointer, scroll on one shared fixed clock, 16-cell grid). On by default when the
   * playback check runs; `false` turns it off */
  motionModes?: boolean;
  /** skip the live WebGL trace (uniform values and drivers) */
  noTrace?: boolean;
  /** Round 66: how long the live trace watches, in ms (default 10 000). Its uniform series become ramps (replay/ramps.ts): a
   * 165 s intro like igloo.inc's needs the trace to run past the recorded moment, e.g. 180 000 */
  traceMs?: number;
  /** run npm install and npm run build in the generated project and report the result (needs network) */
  verifyBuild?: boolean;
  /** search providers for the research-and-retry loop (default: from DEA_SEARCH; none = []) */
  providers?: SearchProvider[];
  /** skip the visual diff and research loop */
  noDiff?: boolean;
  /** research rounds (default 3) */
  rounds?: number;
  /** save the result in the local library under this name */
  library?: string;
  /** tags for the library entry */
  tags?: string[];
  /** skip searching free sources for the techniques DEA recognises */
  noResearch?: boolean;
  /** read only the first screen's DOM, not the whole page */
  noPage?: boolean;
  /** your own screenshot of the original (PNG/JPEG), e.g. from a machine with a GPU, instead of DEA's */
  reference?: string;
  /** how long DEA watches the original for its reference screenshot (default 45 s) */
  referenceMs?: number;
  /**
   * Round 47: how many consecutive WebGL frames to record (default 2, also in --quick; 2-120). Two give the clocks (uTime
   * follows real time); more give a motion loop: a CPU animation (three.js AnimationMixer: model matrices and bone textures set
   * each frame) plays back frame by frame at the recorded timing in the rebuild.
   */
  frames?: number;
  /** do not record and replay the site's WebGL frames */
  noReplay?: boolean;
  /** the largest recording (after compaction) DEA keeps, in MB (default 64); a bigger one is dropped with a note */
  maxCaptureMb?: number;
  /** what the scroll tape may add to the recording, in MB (default 64): its stops are spread over the page to reach the end within it */
  tapeMb?: number;
  /**
   * P1: the kit's scroll pane moves its content itself (a wheel step, a touch drag, the keys) instead of the page scrolling.
   * Off by default: the kit's page scrolls natively, so the keyboard, anchors, find-in-page, the scrollbar and the browser's own
   * momentum work. A site that scrolls its content rather than its window is *measured* as such (scroll-probe.json, report/stack)
   * and its kit still gets a native page unless this is set. Round 88: with it off, the scroll mode of the motion comparison is
   * marked not comparable for such a site instead of scored (the wheel cannot move a native page the site never scrolls).
   */
  virtualScroll?: boolean;
  /**
   * Round 88 (Phase B): write the name-based guesses of Round 60 for uniforms nothing measured — a driver read off the uniform's
   * name (`uTime` → a clock, `uResolution` → the viewport) and a starting value read off it. Off by default: such a uniform is
   * reported as a gap instead, and starts at its GL default. Naming only, no behaviour change to what a trace measured.
   */
  guessDrivers?: boolean;
  /**
   * Round 89 (Phase C): write the hero's passes as real three.js modules. A pass whose decoded owning class translates in
   * full gets `rebuild/hero/<Owner>.js` and runs from its own code (pointer, scroll and time from the kit's bus); any other
   * pass stays on the recorded tape, named in `report/hero.md`. Off by default: the pass list and the report are written
   * either way, and the modules only when asked (the plan lists the hero before its code exists).
   */
  heroCode?: boolean;
  /**
   * Phase 4 (Round 92): write the site's own codebase under `site/` — the captured stylesheets re-emitted with lightningcss,
   * components grouped from the measured DOM, the site's routes with their captured content, the fonts' licence audit, and the
   * gen-next / gen-r3f files. Off by default: `report/site.md` and the plan are written either way.
   */
  siteCode?: boolean;
  /**
   * Phase 5 (Round 93): which custom-engine plugin to run — `auto` (default: every plugin this build has, chosen by the
   * recording's own evidence), one plugin's id (`buttermax`), or `off`. `report/engine.md` is written either way; the ported
   * modules are written with --site-code.
   */
  engine?: string | null;
  /**
   * Phase 6 (Round 94): the L4 line limit (v5 2.3's 400; a caller may tighten it, never loosen it silently).
   */
  l4MaxLines?: number;
  /**
   * Phase 4: a free font file to stand in for a font whose own licence does not allow the rebuild to serve it. It is measured
   * with fontTools like the site's own fonts, and served under the site's family name with the measured size-adjust/overrides.
   */
  swapFont?: string | null;
  /**
   * P1: run the input probe in a --quick run too (a full run always takes it). The probe moves the pointer and turns the
   * wheel while every float uniform is sampled beside it, so report/inputs.md has measured |r| values for the pointer and the
   * scroll instead of the trace's coarser reading. Round 83: the sweep runs inside the page, one step per animation frame, on
   * the page that just recorded — no reload, no round trip per step. The probe belongs to the capture stage: a capture reused
   * from the cache carries the probe it was made with, so a new one needs the capture taken again.
   */
  inputProbe?: boolean;
  /** Round 83: the probe's wall-clock budget in ms (default: none in a full run, 120 s when --input-probe asks for one in a --quick run) */
  probeMs?: number;
  /** Round 83: how --own-assets makes a stand-in: 'simplify' (default, edges collapsed, surface closed) or 'cluster' */
  standInMethod?: 'simplify' | 'cluster';
  /** Round 84: how many times the clustering budget a simplified stand-in may keep (default STANDIN_DETAIL) */
  standInDetail?: number;
  /**
   * Round 85: move a real pointer over the elements that answer it, so a state read from the site's own `:hover` rules is
   * proved by the computed style and a state JavaScript turns on is caught. A full run takes the test; a --quick run only
   * when this is set.
   */
  hoverMeasure?: boolean;
  /** Round 85: the pointer test's wall-clock budget in ms (default 25000) */
  hoverMs?: number;
  /**
   * Round 87 (Phase A): play the page's own intro. On by default when the trace measured one: the kit's tapes are put on the
   * page's clock and it plays from where the measured movement begins to the recorded moment, then hands over to the steady
   * state. `false` (--no-intro) keeps the older timeline, which opens on the recorded moment.
   */
  intro?: boolean;
}

/** What the recording and replay of the site's WebGL frames gave. */
export interface ReplayInfo {
  frames: number;
  passes: number;
  draws: number;
  programs: number;
  bytes: number;
  /** canvas score of the replay alone (before research) */
  canvas: number | null;
  page: number | null;
  kept: boolean;
  /** which side the canvas scores used: the reference screenshot, or the canvas copied at the recorded frame when the page paints over it */
  canvasRef?: 'screenshot' | 'canvas';
  roles: string[];
  scene: { meshes: number; camera: boolean; canvas: number | null; page: number | null } | null;
  errors: string[];
  placeholders?: number;
  /** Round 46: cells per side of the images' colour grids (--own-assets-grid) */
  texGrid?: number;
  /** --own-assets: data textures kept as recorded because they are lookup tables (LUTs, ramps, tiny tables) */
  lookups?: number;
  /** false with --own-assets: the capture replay was scored but its recorded bytes are not in the kit */
  shipped: boolean;
  /** uniforms the replay and the rebuild drive from live pointer, scroll and window size */
  inputs?: InputMap[];
  /** clock uniforms that advance with real time */
  clocks?: number;
  /** the scroll tape: frames recorded at scroll stops and played from the live scroll (null: the scroll changed nothing) */
  scrollTape?: ScrollTapeInfo | null;
  /** the page map: sections and the scene at each scroll stop */
  map?: PageMapInfo | null;
  /** the boot timeline: when the canvas, the first draw and the last shader link happened */
  boot?: BootInfo | null;
  /**
   * The editable rebuild: the recorded render graph as a three.js project (rebuild/rebuild.js + public/rebuild/), scored
   * on its own. Unlike the capture replay above (the recorded calls played back), this is code you can change.
   */
  rebuild: null | {
    canvas: number | null;
    page: number | null;
    kept: boolean;
    stats: RebuildStats;
    errors: string[];
    /** canvas score of (b) against (a): what the translation to three.js itself loses */
    vsReplay?: number | null;
    /** Round 38 (--own-assets-cost): the score of each never-shipped variant, to show what each placeholder kind costs */
    ownCost?: Array<{ what: string; canvas: number | null; page: number; skipped?: string }>;
    /** Round 67: the uniform ramps the kit plays (its timeline), or why there are none */
    ramps?: RampSummary;
    /** Round 78: the matrix time tape (view / projection / model matrices over time), or why there is none */
    matrixTape?: MatrixSummary;
    /** Round 81: uniforms set once per draw, each draw with its own measured series */
    perDraw?: PerDrawSummary;
    /** Round 72: images kept as recorded because text programs sample them (glyph/digit atlases), and the ones left out */
    textAtlases?: { textures: number[]; programs: number[]; skipped: Array<{ program: number; uniform: string; tex: number; why: string }> };
  };
}

export interface ExtractResult {
  runId: string;
  dir: string;
  out: string;
  target: Target;
  files: string[];
  shaders: ShaderModule[];
  diff: null | {
    start: number;
    afterAnalysis: number;
    final: number;
    params: Params;
    research: ResearchResult | null;
    error?: string;
    parts?: Similarity;
    referenceAtMs?: number;
    referenceLoader?: boolean;
    /** the reference frame is near-uniform: it likely still shows a loading screen (one without a visible counter) */
    referenceFlat?: boolean;
    /** Round 32: GPU / CPU masks DEA applied, WebGL contexts the page lost, a fallback-mode class */
    referenceEnv?: RefEnv;
    standin?: Standin | null;
    /** the canvas-only perceptual score (text masked out) at the start and at the end; null when there is no canvas */
    canvas?: { start: CanvasScore | null; final: CanvasScore | null };
  };
  /** the recorded-and-replayed WebGL frames; null when not recorded (with the reason in gaps) */
  replay: ReplayInfo | null;
  build: BuildCheck | null;
  gaps: Gap[];
  techniques: Technique[];
  extractMd: string;
  summary: string;
  /** wall time per stage and peak memory (also written to timings.json in the run) */
  timings?: TimingsDoc;
  /** the interaction check: scripted pointer and scroll, site vs kit, and what each input does in the kit */
  interaction?: InteractionResult | null;
  /** the whole page: the kit scored at each scroll stop against the original's screenshot there */
  pageStops?: PageStopsResult | null;
  /** what the content cache served and kept in this run; absent with --no-cache */
  cache?: CacheStats & { dir: string; sizeBytes: number | null; capBytes: number };
  /** true in quick mode: a rough result */
  quick?: boolean;
}

async function readJson<T>(p: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(p, 'utf8')) as T;
  } catch {
    return null;
  }
}

const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** The assets run's own network summary (written to its run.json), so the architecture report counts what the site sent. */
async function readNetworkSummary(dir: string): Promise<NetworkSummary | null> {
  const run = await readJson<{ network?: NetworkSummary }>(join(dir, 'run.json'));
  return run?.network ?? null;
}

/**
 * The teardown folders behind a folder: a teardown folder itself (it holds classes.json), a `dea code` run (its code.json
 * lists them), or the run's `code/teardown` folder, whose classes sit one level deeper in the bundle folders.
 */
async function teardownDirsOf(source: string): Promise<string[]> {
  if (await readFile(join(source, 'classes.json')).catch(() => null)) return [source];
  const code = await readJson<{ teardown?: Array<{ dir?: string; error?: string }> }>(join(source, 'code.json'));
  const listed = (code?.teardown ?? []).filter((t) => t.dir && !t.error).map((t) => join(source, t.dir as string));
  if (listed.length) return listed;
  // the documented `code/teardown` folder: descend into the bundle folders the teardown wrote
  const dirs: string[] = [];
  for (const sub of await readdir(source, { withFileTypes: true }).catch(() => [])) {
    if (!sub.isDirectory()) continue;
    const d = join(source, sub.name);
    if (await readFile(join(d, 'classes.json')).catch(() => null)) dirs.push(d);
  }
  return dirs;
}

/**
 * The folder the class inventory is read from: the one the caller named, else the latest `dea code` run of the same site.
 * Phase C needs the folder itself (its module cuts and the script beside them), not just the inventory.
 */
export async function teardownFolder(source: string | undefined, url: string): Promise<string | null> {
  if (source) return (await teardownDirsOf(source))[0] ?? null;
  const host = hostOf(url);
  for (const r of await listRuns(runsDir(), 40)) {
    if (r.kind !== 'code' || hostOf(r.url) !== host) continue;
    const dir = (await teardownDirsOf(r.dir))[0];
    if (dir) return dir;
  }
  return null;
}

/**
 * The class and shader inventory a `dea code` teardown wrote, so the render graph names each pass after the app class that
 * owns it (Bloom, FinalGrade, ScreenPaintDistortion, PreUfx, ...). With no folder given, the latest code run of the same site
 * is used; with none at all the passes are classified from their names, shape and evidence alone.
 */
export async function loadTeardownHint(source: string | undefined, url: string): Promise<TeardownHint | null> {
  const dirs: string[] = [];
  if (source) dirs.push(...(await teardownDirsOf(source)));
  else {
    const host = hostOf(url);
    for (const r of await listRuns(runsDir(), 40)) {
      if (r.kind !== 'code' || hostOf(r.url) !== host) continue;
      dirs.push(...(await teardownDirsOf(r.dir)));
      break;
    }
  }
  for (const d of dirs) {
    const classes = await readJson<
      Array<{ name: string; extends?: string | null; library?: boolean; start?: number; fields?: string[]; methods?: Array<{ name: string }> }>
    >(join(d, 'classes.json'));
    if (!classes?.length) continue;
    const tsv = (await readFile(join(d, 'shaders', 'INDEX.tsv'), 'utf8').catch(() => '')) as string;
    const rows = tsv
      .split('\n')
      .slice(1)
      .map((line) => line.split('\t'))
      .filter((c) => c.length >= 5 && c[0]);
    // Round 74: the fingerprint of each GLSL source, so a recorded program is paired with the teardown shader it runs. Read
    // from the shader files the teardown wrote (their first line is the byte range they came from).
    const tokens = await Promise.all(
      rows.map((c) =>
        readFile(join(d, 'shaders', c[0] as string), 'utf8')
          .then((body) => glslTokens(body.split('\n').slice(1).join('\n')))
          .catch(() => [] as string[]),
      ),
    );
    const shaders = rows.map((c, i) => ({
      name: (c[0] as string).replace(/\.(vert|frag|chunk)\.glsl$/, ''),
      file: c[0] as string,
      owner: c[3] || null,
      kind: c[4],
      uniforms: (c[5] ?? '')
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean),
      // column 7 (Round 74): the app classes whose code names this shader's variable
      usedBy: (c[6] ?? '')
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean),
      tokens: tokens[i] ?? [],
    }));
    const libTsv = (await readFile(join(d, 'libraries.tsv'), 'utf8').catch(() => '')) as string;
    const libraries = libTsv
      .split('\n')
      .slice(1)
      .map((line) => line.split('\t'))
      .filter((c) => c.length >= 3 && c[0] && Number.isFinite(Number(c[1])))
      .map((c) => ({ name: c[0], start: Number(c[1]), bytes: Number(c[2]) }));
    return {
      classes: classes.map((c) => ({
        name: c.name,
        extends: c.extends ?? null,
        library: Boolean(c.library),
        start: c.start,
        fields: (c.fields ?? []).map((f) => String(f).split('=')[0].trim()),
        methods: (c.methods ?? []).map((m) => m.name),
      })),
      shaders,
      libraries,
    };
  }
  return null;
}

/** bump when a decoder's output changes shape, so older cached runs are not reused */
const STAGE_CACHE_VERSION = 1;
// bumped when the probe or the capture's result format changes; the recorder's own source is hashed into the key too, so a change
// to it never serves a recording made by the old one
// 4: the scroll tape covers the whole page (recordScrollTape), so a recording made by the old tape is not served
// 5: the reference watch waits past flat loaders (refwait), so a capture whose reference is a loading screen is taken again
const CAPTURE_CACHE_VERSION = 5;
/** the recorder and the first-screen reader: a change to either takes the capture again instead of reusing an older reading */
const CAPTURE_CODE = createHash('sha1').update(REPLAY_CAPTURE_SCRIPT).update(LAYOUT_READ(null)).digest('hex').slice(0, 12);

type RefShot = Awaited<ReturnType<typeof referenceShot>>;

/** The reference screenshot (with the recorded frames behind it): your own image, the cache, or a fresh watch. */
async function referenceFor(
  browser: Browser,
  url: string,
  vp: { width: number; height: number },
  opts: ExtractOptions,
  say: (s: string) => void,
): Promise<RefShot> {
  if (opts.reference)
    return {
      png: `data:image/${/\.png$/i.test(opts.reference) ? 'png' : 'jpeg'};base64,${(await readFile(opts.reference)).toString('base64')}`,
      atMs: 0,
      loader: false,
      layout: null,
    };
  const quick = Boolean(opts.quick);
  // no --reference-ms: watch until the page settles (45 s cap, 20 s in quick mode); a given --reference-ms watches that long
  const smart = opts.referenceMs == null;
  const ms = opts.referenceMs ?? (quick ? 20_000 : 45_000);
  // Round 47: two frames in quick mode too (one gave no clocks, so the live demos stood still); --frames records a motion loop
  const frames = recordFrameCount(opts.frames);
  const record = !opts.noReplay;
  // the scripted pointer / scroll and the input probe run on the live site right after the recording (full mode)
  const interact = record && !quick;
  const cache = currentCache();
  const key = cacheKey(
    'capture',
    CAPTURE_CACHE_VERSION,
    CAPTURE_CODE,
    url,
    vp,
    ms,
    smart,
    opts.section ?? null,
    record,
    frames,
    interact,
    opts.browser ?? 'auto',
    opts.tapeMb ?? null,
  );
  const d = cache ? await cache.get('capture', key) : null;
  if (cache && d) {
    try {
      const m = JSON.parse(await readFile(join(d, 'meta.json'), 'utf8')) as {
        atMs: number;
        loader: boolean;
        flat?: boolean;
        made: string;
        recordingError?: string;
        phase?: PhaseInfo | null;
        env?: RefEnv;
        preloader?: import('../browser/open.ts').PreloaderInfo | null;
      };
      // a cached reference that is still a flat frame (a loader) is not worth reusing: watch again, the page may load this time
      if (m.flat) throw new Error('flat reference');
      const png = `data:image/png;base64,${(await readFile(join(d, 'ref.png'))).toString('base64')}`;
      const layout = JSON.parse(await readFile(join(d, 'layout.json'), 'utf8'));
      const recording = existsSync(join(d, 'capture.bin'))
        ? {
            doc: JSON.parse(await readFile(join(d, 'capture.json'), 'utf8')) as CaptureDoc,
            bin: await readFile(join(d, 'capture.bin')),
            ...(existsSync(join(d, 'canvas.png')) ? { canvasPng: `data:image/png;base64,${(await readFile(join(d, 'canvas.png'))).toString('base64')}` } : {}),
          }
        : null;
      const probe = existsSync(join(d, 'probe.json')) ? (JSON.parse(await readFile(join(d, 'probe.json'), 'utf8')) as ProbeData) : null;
      // P1: the DOM elements the recorded quads were placed from (a run made before P1 has none: the kit keeps the rectangles)
      const domBoxes = existsSync(join(d, 'dom.json')) ? (JSON.parse(await readFile(join(d, 'dom.json'), 'utf8')) as RawDomMatch[]) : null;
      const interaction: Buffer[] = [];
      for (let i = 0; existsSync(join(d, `interaction-${i}.png`)); i++) interaction.push(await readFile(join(d, `interaction-${i}.png`)));
      say(`reusing the reference screenshot and the recorded frames from ${m.made} (cache; --no-cache takes them again)`);
      currentTimings()?.note(`from cache (made ${m.made})`);
      cache.stats.reused.push({ what: 'reference + capture', at: m.made });
      return {
        png,
        atMs: m.atMs,
        loader: m.loader,
        flat: m.flat ?? false,
        layout,
        ...(m.env ? { env: m.env } : {}),
        ...(m.preloader ? { preloader: m.preloader } : {}),
        ...(record ? { recording, ...(m.recordingError ? { recordingError: m.recordingError } : {}) } : {}),
        // Round 82: a cached capture may carry the probe (it is stored beside the recording); a --quick --input-probe run reuses
        // it instead of reporting "the probe did not run" while the probe's own file sits in the cache
        ...(interact || opts.inputProbe ? { probe } : {}),
        ...(interact ? { interaction: interaction.length ? interaction : undefined, phase: m.phase ?? null } : {}),
        ...(domBoxes ? { domBoxes } : {}),
      };
    } catch {
      /* a damaged entry: take it again */
    }
  }
  if (opts.ownAssetsCostOnly)
    throw new Error(
      `--own-assets-cost-only needs the recording of an earlier run with the same flags (--quick, --frames, --section, --browser) in the cache: run "dea extract ${url} --own-assets" with those flags first${cache ? '' : ' (the cache is off: drop --no-cache)'}`,
    );
  say(
    smart
      ? `taking the reference screenshot: watching until the page settles (up to ${Math.round(ms / 1000)} s), the frame with the most detail`
      : 'taking the reference screenshot (after the intro, the frame with the most detail)',
  );
  const r = await referenceShot(
    browser,
    url,
    vp,
    ms,
    opts.section ?? null,
    record,
    smart,
    frames,
    interact,
    opts.tapeMb,
    Boolean(opts.inputProbe),
    opts.probeMs ?? 0,
  );
  // a capture whose recording failed is not kept: the next run tries again
  if (cache && r.png && (!record || r.recording)) {
    const files: Record<string, string | Uint8Array> = {
      'ref.png': Buffer.from(r.png.slice(r.png.indexOf(',') + 1), 'base64'),
      'layout.json': JSON.stringify(r.layout ?? null),
    };
    if (r.recording) {
      files['capture.json'] = JSON.stringify(r.recording.doc);
      files['capture.bin'] = r.recording.bin;
      if (r.recording.canvasPng) files['canvas.png'] = Buffer.from(r.recording.canvasPng.slice(r.recording.canvasPng.indexOf(',') + 1), 'base64');
    }
    if (r.probe) files['probe.json'] = JSON.stringify(r.probe);
    if (r.domBoxes) files['dom.json'] = JSON.stringify(r.domBoxes);
    for (const [i, b] of (r.interaction ?? []).entries()) files[`interaction-${i}.png`] = b;
    await cache
      .put(
        'capture',
        key,
        {
          url,
          atMs: r.atMs,
          loader: r.loader,
          ...(r.flat ? { flat: true } : {}),
          made: new Date().toISOString(),
          ...(r.recordingError ? { recordingError: r.recordingError } : {}),
          ...(r.phase ? { phase: r.phase } : {}),
          ...(r.env ? { env: r.env } : {}),
          ...(r.preloader ? { preloader: r.preloader } : {}),
        },
        files,
      )
      .catch(() => {});
  }
  return r;
}

/** Round 33: stages handed in with --from in this run (for the cache line) */
const givenStages: string[] = [];

/** set when a pointer tape fitted something that follows the pointer (read by the inputs line) */
let tapeDriven: { drag: boolean; n: number } | null = null;

const programsExist = (assetsDir: string) => existsSync(join(assetsDir, 'assets', 'programs.json'));

/**
 * The trace's uniforms as defaults for the shader modules, keyed "<program>|<uniform>" and, when every program that
 * sets a uniform agrees on its value, also by the bare uniform name.
 */
export function observedFrom(trace: TraceDoc | null): Record<string, Observed> {
  const out: Record<string, Observed> = {};
  if (!trace) return out;
  const byName = new Map<string, Observed[]>();
  for (const u of trace.uniforms) {
    const o: Observed = { value: u.last, driver: u.driver, setBy: u.setBy };
    out[`${u.program}|${u.name}`] = o;
    byName.set(u.name, [...(byName.get(u.name) ?? []), o]);
  }
  for (const [n, os] of byName) {
    const same = os.every(
      (o) =>
        JSON.stringify(o.value) === JSON.stringify(os[0].value) ||
        (o.driver.kind === os[0].driver.kind && !['constant', 'unknown', 'animated'].includes(o.driver.kind)),
    );
    if (same) out[n] = os[0];
  }
  return out;
}

/** Keep only GSAP nodes (and their parents) whose targets mention the section's class or id. */
export function filterTree(nodes: GsapNode[], section: string): GsapNode[] {
  const token = section.replace(/^.*[\s>+~]/, '').replace(/^[a-z]+(?=[.#])/i, '');
  const hit = (n: GsapNode) => (n.targets ?? []).some((t) => t.includes(token));
  const walk = (ns: GsapNode[]): GsapNode[] =>
    ns.flatMap((n) => {
      if (n.children) {
        const kids = walk(n.children);
        return kids.length ? [{ ...n, children: kids }] : [];
      }
      return hit(n) ? [n] : [];
    });
  return walk(nodes);
}

const easesOf = (nodes: GsapNode[]): string[] => {
  const c = new Map<string, number>();
  const walk = (ns: GsapNode[]) => {
    for (const n of ns) {
      if (n.ease && !n.ease.startsWith('custom') && !n.ease.startsWith('back/')) c.set(n.ease, (c.get(n.ease) ?? 0) + 1);
      if (n.children) walk(n.children);
    }
  };
  walk(nodes);
  return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([e]) => e);
};

/**
 * Decode a site and write what you need to USE it: design tokens, motion as GSAP and CSS, shaders as three.js
 * modules with a minimal scene for React, vanilla or Framer, textures by local path. Then render the rebuild, compare
 * it with the original's first screen, and when it does not match, research and retry (up to 3 rounds).
 */
/** Why the editable rebuild did not run, in words that say what to do (three.js comes from a CDN in the preview). */
export function rebuildErrorText(err: string): string {
  if (/dynamically imported module|Failed to fetch|NetworkError|cdn\.jsdelivr|esm\.sh/i.test(err))
    return `three.js could not be loaded from the CDN (no internet on this machine?), so the rebuild was never drawn. Run again with internet to score it. (${err.slice(0, 140)})`;
  return err.slice(0, 200);
}

/** What `dea record` took: the reference screenshot and the recorded WebGL frames, kept in the cache for the next extract. */
export interface RecordResult {
  url: string;
  /** true when the cache already held this capture (nothing was taken again) */
  reused: boolean;
  /** true when the WebGL frames were recorded (an editable rebuild can be made from them) */
  recorded: boolean;
  recordingError: string | null;
  /** when, after load, the reference frame was taken */
  atMs: number;
  cacheDir: string;
  seconds: number;
}

/**
 * The reference capture on its own: the slowest step of `dea extract` (the watch until the page settles, the WebGL
 * recording, the scripted input), split out so a slow machine or a time-limited box can take it in a separate call.
 * It writes the same cache entry extract reads, so a later `dea extract <url>` with the same capture options
 * (--section, --reference-ms, --quick, --no-replay, --tape-mb, --browser) reuses it instead of opening the site again.
 */
export async function recordReference(url: string, opts: ExtractOptions = {}): Promise<RecordResult> {
  if (opts.reference) throw new Error('dea record takes the reference itself; --reference (your own screenshot) belongs to dea extract');
  const cache = opts.noCache ? null : (currentCache() ?? new ContentCache({ dir: opts.cacheDir, maxMb: opts.cacheMaxMb }));
  if (!cache) throw new Error('dea record keeps what it takes in the cache, so it cannot run with --no-cache');
  const t0 = Date.now();
  let reused = false;
  const say = (s: string) => {
    if (s.startsWith('reusing the reference')) reused = true;
    opts.onProgress?.(s);
  };
  // the same viewport extractRun gives referenceFor: a different one would be a different cache key
  const vp = { width: 1440, height: 900 };
  const r = await withCache(cache, () =>
    withSharedBrowser(
      opts.browser ?? 'auto',
      opts.headless ?? true,
      async () => {
        const { browser } = await launchBrowser(opts.browser ?? 'auto', opts.headless ?? true);
        try {
          return await referenceFor(browser, url, vp, opts, say);
        } finally {
          await releaseBrowser(browser);
        }
      },
      { max: 1 },
    ),
  );
  const rec = r as RefShot & { recording?: unknown; recordingError?: string };
  return {
    url,
    reused,
    recorded: Boolean(rec.recording),
    recordingError: rec.recordingError ?? (opts.noReplay ? 'not recorded (--no-replay)' : rec.recording ? null : 'nothing was recorded'),
    atMs: r.atMs,
    cacheDir: cache.dir,
    seconds: Math.round((Date.now() - t0) / 100) / 10,
  };
}

export async function extract(url: string, opts: ExtractOptions = {}): Promise<ExtractResult> {
  const outer = currentTimings();
  const tm = outer ?? new Timings(opts.quick ? 'extract --quick' : 'extract', url).start();
  const cache = opts.noCache ? null : (currentCache() ?? new ContentCache({ dir: opts.cacheDir, maxMb: opts.cacheMaxMb }));
  const r = await withTimings(tm, () =>
    withCache(cache, () =>
      withSharedBrowser(opts.browser ?? 'auto', opts.headless ?? true, () => extractRun(url, opts), { max: Math.max(1, opts.concurrency ?? 3) + 1 }),
    ),
  );
  if (cache) {
    const kept = await cache.prune().catch(() => null);
    r.cache = { ...cache.stats, dir: cache.dir, sizeBytes: kept?.bytes ?? null, capBytes: cache.maxBytes };
    tm.notes.push(
      `cache: ${cache.stats.hits} files served (${fmtMb(cache.stats.bytesServed)}), ${cache.stats.misses} fetched, ${cache.stats.reused.length + givenStages.length} stage(s) reused${givenStages.length ? ` (${givenStages.length} from --from)` : ''}; ${kept ? fmtMb(kept.bytes) : '?'} of ${fmtMb(cache.maxBytes)} in ${cache.dir}`,
    );
  } else tm.notes.push('cache: off (--no-cache)');
  if (!outer) {
    const doc = tm.stop();
    r.timings = doc;
    await writeFile(join(r.dir, 'timings.json'), `${JSON.stringify(doc, null, 2)}\n`).catch(() => {});
  }
  return r;
}

type Mark = (() => void) & { row?: StageTiming };
/** time a block that does not fit in one call: returns the function that ends it (`under` nests it) */
function mark(name: string, under?: Mark): Mark {
  const t = currentTimings();
  if (!t) return () => {};
  const { row, end } = t.begin(name, under?.row);
  return Object.assign(end, { row });
}

async function extractRun(url: string, opts: ExtractOptions): Promise<ExtractResult> {
  // Round 33: run.json's startedAt is the start of the run (it was stamped while writing, 149 ms before finishedAt)
  const runStartedAt = new Date().toISOString();
  givenStages.length = 0;
  // P3: `--to auto` is the default. The shell the run actually builds is resolved after the design run has read the
  // page's own markers (below); until then the builder's name for the three.js page is the safe provisional value.
  const requestedTarget = opts.to ?? 'auto';
  let target: Target = requestedTarget === 'auto' ? 'react' : String(requestedTarget) === 'three' ? 'vanilla' : (requestedTarget as Target);
  let targetChoice: TargetChoice | null = null;
  const say = (s: string) => opts.onProgress?.(s);
  const texGrid = opts.ownAssetsGrid != null && Number.isFinite(opts.ownAssetsGrid) ? Math.max(2, Math.min(64, Math.round(opts.ownAssetsGrid))) : TEX_GRID;
  if (opts.ownAssetsGrid != null && !opts.ownAssets) say('--own-assets-grid does nothing without --own-assets: ignored');
  else if (opts.ownAssetsGrid != null && texGrid !== opts.ownAssetsGrid) say(`--own-assets-grid ${opts.ownAssetsGrid}: using ${texGrid} (2-64)`);
  // Round 52: --own-assets-cost-only scores the cost variants alone (and implies --own-assets-cost)
  const costOnly = Boolean(opts.ownAssetsCostOnly && opts.ownAssets);
  if (opts.ownAssetsCostOnly && !opts.ownAssets) say('--own-assets-cost-only does nothing without --own-assets: ignored');
  if (costOnly) say('--own-assets-cost-only: scoring the cost variants from the cached recording; the other stages are skipped');
  if (opts.ownAssetsCost && !opts.ownAssets)
    say('--own-assets-cost does nothing without --own-assets (it scores what the --own-assets placeholders cost): ignored');
  setDragStep(false);
  // the run-time budget (--budget): once it is spent, the optional stages are skipped and the run says so
  const budgetSkip = (what: string): boolean => {
    if (!overBudget()) return false;
    say(`${what} skipped: the run-time budget is spent (--budget)`);
    return true;
  };
  const child = { browser: opts.browser, headless: opts.headless, runsRoot: opts.runsRoot, onProgress: opts.onProgress };

  // 0. the reference watch (the longest wait) starts at once, beside the decoders
  const quick = Boolean(opts.quick);
  const cache = currentCache();
  const vp0 = { width: 1440, height: 900 };
  let browser: Browser | null = null;
  let domMapInfo: PageMapInfo | null = null;
  if (!opts.noDiff || opts.ownAssets) browser = (await timed('browser launch', () => launchBrowser(opts.browser ?? 'auto', true))).browser;
  const refP = !opts.noDiff && browser ? timed('reference screenshot + capture', () => referenceFor(browser as Browser, url, vp0, opts, say)) : null;
  refP?.catch(() => {}); // awaited below; a failure is read there
  // the reference capture runs on its own unless --overlap: a heavy site's intro on a machine without a GPU slows to a
  // crawl when other pages render beside it, and the reference would catch the loading screen
  if (refP && !opts.overlap) await refP.catch(() => {});

  // 1. the decoders (or earlier runs, or the cache), side by side
  const dirOf = async (id?: string) => (id ? resolveRun(id) : null);
  const stage = async (name: string, fromId: string | undefined, run: () => Promise<string | null>): Promise<string | null> => {
    const given = await dirOf(fromId);
    if (given) {
      // Round 33: a stage handed in with --from is reused too (the cache line said "0 stage(s) reused")
      givenStages.push(`${name} (--from ${fromId})`);
      currentTimings()?.record(name, currentTimings()?.now() ?? 0, 0, `from --from ${fromId}`);
      return given;
    }
    const key = cacheKey('stage', STAGE_CACHE_VERSION, name, url, opts.browser ?? 'auto', opts.headless ?? true);
    const hit = cache ? await cache.meta<{ dir: string; made: string }>('stage', key) : null;
    if (hit && existsSync(hit.dir)) {
      currentTimings()?.record(name, currentTimings()?.now() ?? 0, 0, `from cache (made ${hit.made})`);
      cache?.stats.reused.push({ what: name, at: hit.made });
      say(`${name}: reusing the run from ${hit.made} (cache)`);
      return hit.dir;
    }
    // a heavy page can crash its renderer on a machine without a GPU: the stage gets one more go before the run gives up
    const dir = await timed(name, () =>
      run().catch((e) => {
        if (!/crashed|Target closed|has been closed|disposed/i.test(String(e))) throw e;
        say(
          `${name}: the page or its browser connection went away (${String(e).split('\n')[0].slice(0, 100)}), often a renderer crash on software WebGL; trying once more`,
        );
        return run();
      }),
    );
    if (dir && cache) await cache.put('stage', key, { dir, made: new Date().toISOString() }).catch(() => {});
    return dir;
  };
  const limit = pool(Math.max(1, opts.concurrency ?? 3));
  const [designDir0, motionDir, [assetsDir0, traceDir]] = await Promise.all([
    limit(() =>
      stage('design', opts.from?.design, async () => {
        say('decoding the design (tokens, fonts, first screen)');
        return (await decodeDesign(url, quick ? { ...child, scrollSteps: 2, scrollBudgetMs: 20_000, routes: 2 } : child)).dir;
      }),
    ),
    quick && !opts.from?.motion
      ? Promise.resolve(null)
      : limit(() =>
          stage('motion', opts.from?.motion, async () => {
            say('decoding the motion (GSAP, ScrollTrigger, CSS, recordings)');
            return (await decodeMotion(url, child)).dir;
          }).catch((e) => {
            say(`motion: skipped (${String(e).slice(0, 100)})`);
            return null;
          }),
        ),
    limit(async () => {
      const a = await stage('assets', opts.from?.assets, async () => {
        say('collecting the assets (textures, shader programs, models)');
        return (await decodeAssets(url, quick ? { ...child, scrollSteps: 6 } : child)).dir;
      });
      // Round 66: --quick keeps the trace (10 s): without it a quick run cannot see a timeline (igloo.inc: 0 drivers on 12 shaders)
      if (opts.noTrace && !opts.from?.trace) return [a, null] as const;
      if (!opts.from?.trace && !(a && programsExist(a))) return [a, null] as const;
      const t = await stage('trace', opts.from?.trace, async () => {
        say('tracing the live WebGL calls (uniform values and what drives them)');
        return (await traceWebGL(url, { ...child, ms: opts.traceMs ?? 10_000 }).catch(() => null))?.dir ?? null;
      });
      return [a, t] as const;
    }),
  ]);
  if (!designDir0 || !assetsDir0) throw new Error('the design or assets decode did not finish');
  const designDir = designDir0;
  const assetsDir = assetsDir0;
  const trace = traceDir ? await readJson<TraceDoc>(join(traceDir, 'trace.json')) : null;
  const observed = observedFrom(trace);
  const design = await readJson<DesignDoc & { tokens: Record<string, Record<string, { $type: string; $value: unknown }>> }>(join(designDir, 'design.json'));
  const designRun = await readJson<{
    page?: { headings?: Array<{ level: number; text: string }>; title?: string };
    meta?: { title?: string; finalUrl?: string };
    stack?: StackHit[];
  }>(join(designDir, 'run.json'));
  // P3: `--to auto` (the default) picks the kit shell from the stack evidence the design run already read: three's own
  // devtools hook, React's marker, Next.js's streamed scripts, Svelte's scope classes, Framer's generator. An explicit
  // --to is never overruled. The full bundle read after the recording (Round 75) still writes kit/stack.json, and if the
  // two disagree the report says so instead of rebuilding the kit with another shell behind the user's back.
  targetChoice = resolveKitTarget(requestedTarget, designRun?.stack ?? []);
  target = targetChoice.target;
  if (targetChoice.auto)
    say(
      `--to auto: the page's own markers pick the ${targetChoice.target === 'vanilla' ? 'three' : targetChoice.target} kit${targetChoice.needsYourCall ? ' (the closest shell, not a match: the signals are missing or mixed)' : ''}`,
    );
  else if (targetChoice.picked !== 'three' || targetChoice.target !== 'vanilla') say(`--to ${targetChoice.target}: the shell you asked for`);
  const motion = motionDir ? await readJson<MotionDoc>(join(motionDir, 'motion.json')) : null;
  const programs = (await readJson<ProgramSource[]>(join(assetsDir, 'assets', 'programs.json'))) ?? [];

  // 2. the extract run
  const w = await new RunWriter(newRunId(url), opts.runsRoot ?? runsDir(), opts.onEvent).init();
  const out = w.path('extract');
  const files: string[] = [];
  const put = async (rel: string, body: string | Buffer) => {
    await mkdir(join(out, rel, '..'), { recursive: true });
    await writeFile(join(out, rel), body);
    if (!files.includes(rel)) files.push(rel);
  };
  const title = designRun?.meta?.title ?? url;
  const heading = (designRun?.page?.headings?.find((h) => h.level === 1)?.text ?? title).slice(0, 80);
  const threeVersion = threeRevision(design?.stack?.find((s) => /three/i.test(s.name))?.version);

  say('writing design tokens');
  let tree = motion?.gsap?.tree ?? [];
  if (opts.section) tree = filterTree(tree, opts.section);
  const tk = tokenFiles(design?.tokens ?? {}, { eases: easesOf(tree) });
  // web fonts: the files the page downloaded, served from /fonts with @font-face rules
  const manifest = await readJson<{
    network?: Array<{
      kind: string;
      url: string;
      file: string | null;
      bytes?: number;
      details?: { meshes?: Array<{ name: string; vertices: number | null }> };
    }>;
  }>(join(assetsDir, 'assets', 'manifest.json'));

  // ---------- the files DEA saved are checked by their own bytes before the kit copies them: a broken PNG, a truncated
  // GLB or an HTML error page saved as a .js becomes a kit that cannot draw, and its frame check would look like a bug
  // in the rebuild. What is missing or corrupt is fetched back from its recorded URL (once, cache off).
  let recovery: RecoveryReport | null = null;
  if (opts.recoverAssets !== false) {
    const cached = await readJson<RecoveryReport>(join(assetsDir, 'assets', 'recovery.json')).catch(() => null);
    if (cached?.checked) {
      recovery = cached;
      say(`asset check (from the assets run): ${recoveryLine(cached)}`);
    } else if ((manifest?.network ?? []).length) {
      say('checking the saved files against the network log (missing, empty, corrupt)');
      recovery = await timed('asset check and recovery', () =>
        inspectAndRecoverAssets({
          dir: assetsDir,
          assets: (manifest?.network ?? []).map((a) => ({ url: a.url, file: a.file, bytes: a.bytes, kind: a.kind })),
          maxFetch: quick ? 4 : 12,
          timeoutMs: 8000,
          onProgress: (s) => say(s),
        }),
      ).catch((e) => {
        say(`asset check skipped: ${String((e as Error).message).split('\n')[0]}`);
        return null;
      });
      if (recovery) say(`asset check: ${recoveryLine(recovery)}`);
      if (recoveryNeedsRebuild(recovery)) say('the asset check put files back: the rebuild below reads the new bytes, and the frame check re-checks it');
    }
    if (recovery && (recovery.fetched || recovery.recovered || recovery.unrecoverable)) {
      await put('assets-recovery.json', `${JSON.stringify(recovery, null, 2)}\n`);
      await put('assets-recovery.md', renderRecoveryMd(recovery));
      files.push('assets-recovery.json', 'assets-recovery.md');
    }
  }
  const fontFiles = (manifest?.network ?? []).filter((a) => a.kind === 'font' && a.file);
  // Phase 4 (Round 92): the font files the site's own @font-face rules name, with where the run kept them, so the phase can read
  // each file's own licence bits (fontTools) and decide whether the rebuild may serve it.
  const siteFontFiles: FontFile[] = [];
  const addSiteFont = (family: string, weight: string, style: string, file: string, source: string) => {
    if (siteFontFiles.some((f) => f.family === family && f.weight === weight && f.style === style && f.file === file)) return;
    siteFontFiles.push({ family, weight: weight || '400', style: style || 'normal', file, source });
  };
  const faces: string[] = [];
  // the site's own @font-face rules, one by one: weight, style and unicode-range as the site declared them (a font split into
  // latin / latin-ext / cyrillic files needs the ranges, or the last file declared wins for every glyph)
  const ruled = new Set<string>();
  const bare = (u: string) => u.split('?')[0].split('#')[0];
  for (const r of (design?.typography?.fontFaceRules ?? []) as Array<{
    family: string;
    weight: string;
    style: string;
    unicodeRange?: string;
    urls: string[];
  }>) {
    const f = fontFiles.find((ff) => r.urls.some((u) => bare(u) === bare(ff.url)));
    if (!f || !r.family) continue;
    const name = basename(bare(f.url));
    const fmt = /\.woff2$/i.test(name) ? 'woff2' : /\.woff$/i.test(name) ? 'woff' : /\.otf$/i.test(name) ? 'opentype' : 'truetype';
    for (const dir of ['public/fonts', 'fonts']) {
      await mkdir(join(out, dir), { recursive: true });
      await copyFile(join(assetsDir, f.file as string), join(out, dir, name)).catch(() => {});
    }
    if (!files.includes(`public/fonts/${name}`)) files.push(`public/fonts/${name}`);
    ruled.add(r.family.toLowerCase());
    addSiteFont(r.family, r.weight || '400', r.style || 'normal', `public/fonts/${name}`, join(assetsDir, f.file as string));
    faces.push(
      `@font-face {\n  font-family: "${r.family}";\n  src: url("/fonts/${name}") format("${fmt}");\n  font-weight: ${r.weight || '400'};\n  font-style: ${r.style || 'normal'};\n${r.unicodeRange ? `  unicode-range: ${r.unicodeRange};\n` : ''}  font-display: swap;\n}`,
    );
  }
  for (const fam of (design?.typography?.families ?? []) as Array<{ family: string; files?: string[] }>) {
    if (ruled.has(fam.family.toLowerCase())) continue;
    const words = fam.family.toLowerCase().split(/\s+/)[0];
    const mine = fontFiles.filter((f) => (fam.files ?? []).includes(f.url) || f.url.toLowerCase().replace(/[-_ ]/g, '').includes(words.replace(/[-_ ]/g, '')));
    for (const f of mine) {
      const name = basename(f.url.split('?')[0]);
      const weight = /thin/i.test(name)
        ? 100
        : /extralight|ultralight/i.test(name)
          ? 200
          : /light/i.test(name)
            ? 300
            : /medium/i.test(name)
              ? 500
              : /semibold|demibold/i.test(name)
                ? 600
                : /extrabold|black|heavy/i.test(name)
                  ? 800
                  : /bold/i.test(name)
                    ? 700
                    : 400;
      const fmt = /\.woff2$/i.test(name) ? 'woff2' : /\.woff$/i.test(name) ? 'woff' : /\.otf$/i.test(name) ? 'opentype' : 'truetype';
      for (const dir of ['public/fonts', 'fonts']) {
        await mkdir(join(out, dir), { recursive: true });
        await copyFile(join(assetsDir, f.file as string), join(out, dir, name)).catch(() => {});
      }
      files.push(`public/fonts/${name}`);
      addSiteFont(fam.family, String(weight), 'normal', `public/fonts/${name}`, join(assetsDir, f.file as string));
      faces.push(
        `@font-face {\n  font-family: "${fam.family}";\n  src: url("/fonts/${name}") format("${fmt}");\n  font-weight: ${weight};\n${/italic|oblique/i.test(name) ? '  font-style: italic;\n' : ''}  font-display: swap;\n}`,
      );
    }
  }
  await put('tokens/tokens.json', tk.json);
  await put(
    'tokens/tokens.css',
    faces.length
      ? `/* The site's own font files (check their licence before you ship). Weights are read from the file names (Inferred). */\n${faces.join('\n')}\n\n${tk.css}`
      : tk.css,
  );
  await put('tokens/tailwind.preset.js', tk.tailwind);

  say('writing motion (GSAP module, CSS keyframes)');
  const mdoc: MotionDoc | null = motion
    ? {
        ...motion,
        gsap: motion.gsap
          ? {
              ...motion.gsap,
              tree,
              scrollTriggers: opts.section
                ? motion.gsap.scrollTriggers.filter((s) => s.trigger.includes(opts.section?.replace(/^.*[\s>+~]/, '') ?? ''))
                : motion.gsap.scrollTriggers,
            }
          : null,
      }
    : null;
  const hasMotion = Boolean(mdoc?.gsap?.tree.length || mdoc?.gsap?.scrollTriggers.length || mdoc?.recorded.length);
  if (mdoc) await put('motion/timeline.js', gsapModule(mdoc, url));
  await put('motion/keyframes.css', keyframesCss(motion?.css?.keyframes ?? [], motion?.css?.transitions ?? []));

  say('writing shader modules and textures');
  const manifest2 = await readJson<{
    pipeline?: { captured: boolean; draws: number; passes: PipelinePass[] };
    textures?: Array<{ id: string; width: number | null; height: number | null; internalFormat: string; type: string; renderTarget: boolean }>;
  }>(join(assetsDir, 'assets', 'manifest.json'));
  const passes = manifest2?.pipeline?.passes ?? [];
  const inPipeline = new Set(passes.flatMap((p) => p.programs));
  const picked = pickPrograms(programs, passes.length ? 12 : 6, inPipeline);
  const texNames = new Map<string, string>();
  const textureName = (file: string) => {
    if (!texNames.has(file)) texNames.set(file, `${texNames.size + 1}-${basename(file).replace(/^\d+-/, '')}`);
    return texNames.get(file) as string;
  };
  const mods = picked.map((p) =>
    shaderModule(p, {
      last: motion?.recording?.lastValues ?? {},
      textureDir: '/textures',
      ownAssets: Boolean(opts.ownAssets),
      textureName,
      observed,
      // Round 88: off unless --guess-drivers: a uniform nothing measured is a gap, not a value read off its name
      guess: Boolean(opts.guessDrivers),
    }),
  );
  // unique module names
  const used = new Set<string>();
  for (const m of mods) {
    let n = m.name;
    for (let i = 2; used.has(n); i++) n = `${m.name}${i}`;
    used.add(n);
    if (n !== m.name) {
      m.code = m.code.replace(`name: '${m.name}'`, `name: '${n}'`);
      m.name = n;
      m.file = `shaders/${n}.js`;
    }
    await put(m.file, m.code);
  }
  for (const f of Object.keys(projectFiles(target, { mods, title, site: url, threeVersion, hasMotion, heading })))
    await put(f, projectFiles(target, { mods, title, site: url, threeVersion, hasMotion, heading })[f]);
  await put('preview/index.html', previewHtml(mods, threeVersion));
  if (passes.length) {
    const byProgram = new Map<string, ShaderModule>();
    for (const [i, p] of picked.entries()) byProgram.set(p.id, mods[i]);
    await put('pipeline.js', pipelineModule(passes, manifest2?.textures ?? [], byProgram, programs, url));
  }

  // techniques DEA recognises in the pipeline (used for stand-ins in the diff, then researched)
  const techText = [
    ...passes.flatMap((p) => p.programNames ?? []),
    ...programs.map((p) => `${p.name}\n${p.shaders.join('\n')}`),
    ...[...(manifest?.network ?? [])].map((n) => n.url),
  ].join('\n');
  let techniques: Technique[] = detectTechniques(techText);

  // 3. textures: the site's files, or placeholders of the same size

  let diff: ExtractResult['diff'] = null;
  let replay: ReplayInfo | null = null;
  let replayError: string | null = null;
  /** set when the recording was over the cap and its read-only images were halved to fit */
  let replayFitNote: string | null = null;
  let probeReport: ProbeReport | null = null;
  /** P1: the DOM quads of the recording, the elements they were matched to, and how many entries went into pipeline.json */
  let domSync: { quads: number; matched: DomBoxMatch[]; missed: number; boxes: number } | null = null;
  /** Round 78: the built kit's pipeline, kept for report/motion.md after the scoring is done */
  let replayPipeline: import('../replay/rebuild.ts').PipelineDoc | null = null;
  /** P3: the three-mode comparison (idle, pointer, scroll on one shared fixed clock), for extract.json and extract.md */
  let motionModes: MotionModesReport | null = null;
  /** P1: the scroll tape's measured ratio and stops, for report/inputs.md */
  let tapeInfo: { ratio: number; stops: number } | null = null;
  let interaction: InteractionResult | null = null;
  let pageStops: PageStopsResult | null = null;
  let layout: HeroLayout | null = null;
  let standin: Standin | null = null;
  /** Round 74: the scroll reading a --quick run takes instead of the whole-page layer (read below, outside the try, so the
   * Next.js kit written in the middle of the run can read the same verdict) */
  let scrollProbe: ScrollProbe | null = null;
  // Round 74: the Next.js kit is written long before the architecture report is built at the end of the run, so the two
  // facts it needs (how the page scrolls, and whether its HTML is mirrored by WebGL quads) are read here, once, and reused.
  let teardownOnce: TeardownHint | null | undefined;
  /** Round 89 (Phase C): the hero pass plan's one-line summary, for extract.md (null when the run read no pass map) */
  let heroLine: string | null = null;
  /**
   * Round 89: the hero's passes, their modules and their report — written once per run, from the pass map. It is called
   * where the pass map is built, and again before the kit's report for a run whose preview block was skipped (a --quick
   * run with --no-diff never enters it), so `report/hero.md` does not depend on a stage the hero does not need.
   */
  let heroDone = false;
  const runHero = async (chain: OrderedPass[]) => {
    if (heroDone || !chain.length) return;
    heroDone = true;
    const heroFolder = await teardownFolder(opts.teardownDir ?? opts.from?.code, url).catch(() => null);
    const hero = await heroCodegen({ site: url, chain, teardownDir: heroFolder }).catch(() => null);
    if (!hero?.plan) return;
    await put('report/hero.md', hero.report);
    if (opts.heroCode) for (const [f, code] of Object.entries(hero.files)) await put(f, code);
    heroLine = hero.line;
    say(`hero: ${hero.line}`);
    for (const g of hero.plan.gaps.slice(0, 4)) say(`  pass ${g.pass}${g.owner ? ` ${g.owner}` : ''}: on the recorded tape — ${g.reason}`);
    if (opts.heroCode && hero.plan.modules.length)
      say(`hero code: ${hero.plan.modules.length} module(s) in public/rebuild/hero/, listed in public/rebuild/hero.json`);
  };
  const loadTeardownOnce = async (): Promise<TeardownHint | null> => {
    if (teardownOnce === undefined) teardownOnce = await loadTeardownHint(opts.teardownDir ?? opts.from?.code, url).catch(() => null);
    return teardownOnce;
  };
  let kitArchitecture:
    | (ReturnType<typeof detectDomSync> & { boxes: Array<{ selector: string; selectors: string[]; rect: [number, number, number, number] }> })
    | null = null;
  let kitArchitectureOut: {
    domSync: ReturnType<typeof detectDomSync> & { boxes: Array<{ selector: string; selectors: string[]; rect: [number, number, number, number] }> };
    scroll: ScrollProbe | null;
    virtualScroll: boolean;
  } | null = null;
  const architectureForKit = async () => {
    if (kitArchitectureOut) return kitArchitectureOut;
    const hint = await loadTeardownOnce();
    const dom = detectDomSync({
      passes: passes as Array<{ index: number; programs: string[]; draws: number }>,
      glslOf: new Map(programs.map((p) => [p.id, p.shaders.join('\n')])),
      hint,
      samplers: mods.flatMap((m) => m.textures.map((t) => t.sampler)),
    });
    // P1: the elements the recorded rectangles were matched to (read from the recording), so the kit's Ufx layer and the runner
    // follow each element live instead of replaying the recorded rectangle
    kitArchitecture = {
      ...dom,
      boxes: (domSync?.matched ?? []).map((m) => ({ selector: m.selector, selectors: m.selectors, rect: m.rect })),
    };
    kitArchitectureOut = { domSync: kitArchitecture, scroll: scrollProbe, virtualScroll: Boolean(opts.virtualScroll) };
    return kitArchitectureOut;
  };
  const rgbHex = (c: string | null | undefined): string | null => {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(c ?? '');
    if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) return null;
    return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
  };
  const lum = (hex: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return 0;
    const n = Number.parseInt(m[1], 16);
    return 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  };
  const citations: Finding[] = [];
  try {
    for (const [src, name] of texNames) {
      if (opts.ownAssets && browser) {
        const page = await browser.newPage();
        const s = picked.flatMap((p) => p.samplers).find((x) => x.file === src);
        await put(`public/textures/${name}`, await placeholderPng(page, s?.width ?? 256, s?.height ?? 256, `your image ${s?.width}×${s?.height}`));
        await page.close();
      } else {
        await mkdir(join(out, 'public', 'textures'), { recursive: true });
        await copyFile(join(assetsDir, src), join(out, 'public', 'textures', name)).catch(() => {});
        files.push(`public/textures/${name}`);
      }
    }
    // the preview server serves /textures from public/
    if (texNames.size) {
      await mkdir(join(out, 'textures'), { recursive: true });
      for (const name of texNames.values())
        await copyFile(join(out, 'public', 'textures', name), join(out, 'textures', name))
          .then(() => {
            // Round 40: these previews are in the kit too (extract.json listed none of them)
            if (!files.includes(`textures/${name}`)) files.push(`textures/${name}`);
          })
          .catch(() => {});
    }

    // 4. visual diff + analysis + research loop
    if (!opts.noDiff && browser) {
      const vp = design?.layout?.viewport ? { width: design.layout.viewport.width, height: design.layout.viewport.height } : { width: 1440, height: 900 };
      say('taking the reference screenshot (after the intro, the frame with the most detail)');
      const ref = await (refP as Promise<RefShot>);
      // Round 86: the site's own preloader (when it has one): the kit shows the same layer while it downloads, compiles and
      // draws its first warm frame. Sites without one reveal immediately, as before.
      const preloader = ref.preloader ?? null;
      if (preloader) {
        await put('report/preloader.json', `${JSON.stringify(preloader, null, 2)}\n`);
        say(`the site has a preloader (${preloader.kind}${preloader.text ? `: "${preloader.text.slice(0, 32)}"` : ''}): the kit boots behind the same layer`);
      }
      const original = ref.png;
      // Round 51: debug panels over the page (lil-gui, Stats.js, ...): masked in both pictures, so the scores measure the design
      // (layout.overlays, read with the layout; not in the layout's declared type, which the hero layout code narrows)
      let uiOverlays = (ref.layout as { overlays?: UiOverlay[] } | null)?.overlays ?? [];
      // Round 55: a panel's column as the screenshot shows it (painted below the last row no element reports)
      if (uiOverlays.length) {
        const pc = await browser.newPage();
        uiOverlays = await panelColumns(pc, original, uiOverlays, vp).catch(() => uiOverlays);
        await pc.close().catch(() => {});
      }
      const uiMask = overlayMask(uiOverlays, vp);
      const uiNote = overlayNote(uiOverlays);
      if (uiNote) say(uiNote);
      await put('preview/original.png', Buffer.from(original.slice(original.indexOf(',') + 1), 'base64'));
      // the site's own frames, recorded right before that screenshot: the render graph, the replay, the 3D scene
      const recording = 'recording' in ref ? ref.recording : null;
      // the canvas as the recorded frame drew it: scored instead of the screenshot when the page paints something over it
      const canvasRef = recording?.canvasPng ?? null;
      if (canvasRef && !opts.ownAssets) await put('preview/canvas-original.png', Buffer.from(canvasRef.slice(canvasRef.indexOf(',') + 1), 'base64'));
      replayError = 'recordingError' in ref ? (ref.recordingError ?? null) : opts.reference ? 'a reference image was given, so nothing was recorded' : null;
      let recDoc: CaptureDoc | null = null;
      let scrollFit: ScrollTapeFit | null = null;
      let pageMap: ReturnType<typeof buildPageMap> | null = null;
      // a page with nothing to record in WebGL still gets its map: the sections it has, found by scrolling a fresh load
      if (!recording && !quick && !opts.reference) {
        const m = await timed('page map (DOM only)', () => domPageMap(browser as Browser, url, vp).catch(() => null));
        if (m) {
          await put('page-map.json', `${JSON.stringify(m, null, 2)}\n`);
          await put('page-map.md', pageMapMd(m));
          domMapInfo = {
            mechanism: m.mechanism,
            extent: m.extent,
            documentHeight: m.documentHeight,
            sections: m.sections.length,
            stops: m.stops.length,
            sceneChanges: 0,
            canvases: m.canvases.length,
          };
          say(`page map: ${m.stops.length} stops over ${m.extent} px of ${m.documentHeight} px, ${m.sections.length} sections`);
        }
      }
      let hasScene = false;
      let fullPage: FullPageResult | null = null;
      let rebuildDoc: { pipeline: import('../replay/rebuild.ts').PipelineDoc; stats: RebuildStats } | null = null;
      // Round 38: never-shipped rebuild variants for --own-assets-cost, and the shipped files to put back after scoring them
      // Round 67: standIns rides along so a grid line can name its vertex cost
      type RbFiles = { pipeline: string; shaders: Record<string, string>; data: Uint8Array; standIns?: StandInInfo[] };
      let ownCostVariants: Array<{ what: string; build: () => RbFiles; note?: (f: RbFiles) => string }> = [];
      // Round 67: the kit's uniform-ramp timeline, written to extract.json and extract.md (they never mentioned ramps)
      let rampSummary: RampSummary | null = null;
      /** Round 78: the matrix time tape, for extract.json, extract.md and report/motion.md */
      let matrixSummary: MatrixSummary | null = null;
      /** Round 81: the per-draw time tape (one measured series per draw), for extract.json and extract.md */
      let perDrawSummary: PerDrawSummary | null = null;
      /** Round 81: the recorded moment on the trace's clock, from the ramps that really play (null: each draw finds its own) */
      let rampAnchor: number | null = null;
      // Round 72: the text atlases kept as recorded, for extract.json and extract.md (Round 70 only logged them)
      let atlasInfo: ReturnType<typeof textAtlasTextures> | null = null;
      // Round 71: --stand-in-grid, or the grid this page's cost run advised (read before the rebuild)
      let standInGrid: number | undefined = opts.standInGrid;
      if (recording) {
        say('recorded the WebGL frames behind that screenshot; building the render graph and the replay');
        const doneBuild = mark('build the replay, editable rebuild and scene');
        const c = compactCapture(recording.doc, new Uint8Array(recording.bin.buffer, recording.bin.byteOffset, recording.bin.byteLength));
        // a recording with a scroll tape carries the scenes down the whole page (the tape's own budget is 64 MB), so its default cap is larger
        const capMb = opts.maxCaptureMb ?? (recording.doc.scroll ? 128 : 64);
        // over the cap: shrink the largest read-only images until it fits, rather than losing the whole replay
        let fitNote: string | null = null;
        if (c.bin.length > capMb * 1e6) {
          const fit = fitCapture(c.doc, new Uint8Array(c.bin.buffer, c.bin.byteOffset, c.bin.byteLength), capMb * 1e6);
          if (fit?.scaled.length) {
            fitNote = `the recording was ${(c.bin.length / 1e6).toFixed(1)} MB, over the ${capMb} MB cap: ${fit.scaled.length} read-only image${fit.scaled.length === 1 ? '' : 's'} halved to fit (${fit.scaled.map((x) => `${x.from[0]}x${x.from[1]} -> ${x.to[0]}x${x.to[1]}`).join(', ')}; --max-capture-mb ${Math.ceil(c.bin.length / 1e6)} keeps them full size)`;
            say(`recording shrunk: ${fitNote}`);
            c.doc = fit.doc;
            c.bin = fit.bin;
            replayFitNote = fitNote;
          }
        }
        if (c.bin.length > capMb * 1e6) {
          replayError = `the recording is ${(c.bin.length / 1e6).toFixed(1)} MB after compaction, over the ${capMb} MB cap, and halving its read-only images did not bring it under (--max-capture-mb ${Math.ceil(c.bin.length / 1e6)} keeps it)`;
          say(`recording dropped: ${replayError}`);
        } else {
          recDoc = c.doc;
          const binU8 = new Uint8Array(c.bin.buffer, c.bin.byteOffset, c.bin.byteLength);
          // the scroll tape: frames recorded at scroll stops are kept apart from the rest and pointer-tape frames
          if (recDoc.scroll && recDoc.frames.length > recDoc.scroll.from) {
            const allFrames = recDoc.frames;
            recDoc.scrollFrames = allFrames.slice(recDoc.scroll.from);
            recDoc.frames = allFrames.slice(0, recDoc.scroll.from);
            scrollFit = fitScrollTape(recDoc, binU8, { stops: recDoc.scroll.stops });
            if (scrollFit) tapeInfo = { ratio: scrollFit.ratio, stops: scrollFit.stops.length };
            if (scrollFit) {
              pageMap = buildPageMap(url, scrollFit, { mechanism: recDoc.scroll.mechanism, stops: recDoc.scroll.stops as never });
              if (tapeMoved(scrollFit)) recDoc.scroll.fit = scrollFit;
              else {
                // nothing the recorder could see changed with the scroll: the frames are not kept
                delete recDoc.scrollFrames;
                pageMap.mechanism = 'none';
              }
            } else delete recDoc.scrollFrames;
            say(
              scrollFit
                ? `scroll tape (${recDoc.scroll.mechanism} scroll): ${recDoc.scroll.stops.length} stops, ${tapeMoved(scrollFit) ? `the picture's recorded state changed by up to ${Math.round(Math.max(...scrollFit.stops.map((x) => x.changed)) * 100)}% against the top; ${scrollFit.uploadBuffers} buffers re-uploaded (${scrollFit.uploadFull} in full at every stop)` : 'nothing the recorder saw changed with the scroll'}`
                : 'scroll tape: too few stops to fit',
            );
          }
          // the pointer tape: frames recorded while the pointer moved and settled are kept apart from the rest frames
          if (recDoc.tape && recDoc.frames.length > recDoc.tape.from) {
            const all = recDoc.frames;
            const drag = recDoc.tapeDrag && all.length > recDoc.tapeDrag.from ? recDoc.tapeDrag : null;
            recDoc.frames = all.slice(0, recDoc.tape.from);
            recDoc.tapeFrames = all.slice(recDoc.tape.from, drag ? drag.from : undefined);
            let tf = fitTape(recDoc, binU8, recDoc.tapeFrames, recDoc.tape.move);
            const follows = (t: typeof tf) => t.anchors.length + (t.uniforms?.length ?? 0) > 0;
            let how = 'hover';
            if (drag && !follows(tf)) {
              // nothing followed the hovering pointer: the site may draw only while the button is held (paint, fluid, drag to orbit)
              const dragFrames = all.slice(drag.from);
              const td = fitTape(recDoc, binU8, dragFrames, drag.move);
              if (follows(td)) {
                recDoc.tapeFrames = dragFrames;
                recDoc.tape = { from: recDoc.tape.from, move: drag.move, still: drag.still, drag: true };
                tf = td;
                how = 'drag (button held)';
              }
            }
            delete recDoc.tapeDrag;
            recDoc.tape.anchors = tf.anchors;
            recDoc.tape.uniforms = tf.uniforms ?? [];
            tapeDriven =
              tf.uniforms?.length || tf.anchors.length ? { drag: Boolean(recDoc.tape.drag), n: (tf.uniforms?.length ?? 0) + tf.anchors.length } : null;
            recDoc.tape.fit = { report: tf.report, path: tf.path };
            say(
              `pointer tape (${how}): ${recDoc.tapeFrames.length} frames; ${tf.anchors.length} uploads anchored to the pointer path (${tf.report.map((r) => `buffer ${r.buf}: ${r.reason}`).join('; ') || 'no CPU uploads'}); ${tf.uniforms?.length ?? 0} uniforms follow the live pointer${tf.uniforms?.length ? ` (${tf.uniforms.map((u) => `${u.n} ${u.kind}`).join(', ')})` : ''}`,
            );
          } else delete recDoc.tape;
          recDoc.animate = animateEntries(recDoc);
          recDoc.graph = buildGraph(recDoc, binU8);
          // live input: what the probe measured on the site, and what the uniforms' names suggest beyond it
          recDoc.viewport = { w: vp0.width, h: vp0.height };
          probeReport = 'probe' in ref && ref.probe ? fitInputs(ref.probe) : null;
          let measured = probeReport?.inputs ?? [];
          //
          // Round 84: the probe and the recording meet the site's programs in two page loads, and a program's GL id counts
          // every object its load made before it (lusion.co's paint program was 14 to the probe, 158 to the recording), so
          // every live input it measured named a program the kit does not have. The program is the one that compiled the same
          // shader source: map by that hash, before anything else reads these inputs.
          if (measured.length) {
            const remapped = mapProbePrograms(measured, ('probe' in ref ? ref.probe : null)?.progs, recDoc.snap.programs);
            measured = remapped.inputs;
            if (remapped.mapped)
              say(
                `live input: ${remapped.mapped} measured channel(s) matched a program by its shader source (${remapped.same} already had the recording's id)${remapped.missed.size ? `; ${remapped.missed.size} program(s) the recording never compiled as they were probed` : ''}`,
              );
            else if (remapped.missed.size)
              say(
                `live input: no measured channel matched a program by its shader source (${remapped.missed.size} program(s) probed, the recording compiled none of them as they were probed)`,
              );
          }
          const FLOATS = new Set([0x1406, 0x8b50, 0x8b51, 0x8b52]);
          const named = recDoc.snap.programs.flatMap((P) =>
            P.uniforms.filter((u) => FLOATS.has(u.type)).map((u) => ({ program: P.id, name: u.name, value: Array.isArray(u.v) ? u.v : [u.v] })),
          );
          // Round 66: a uniform the trace saw animate is a tween, not an input: igloo.inc's uScrollAlpha is set to 2 then 0, never
          // to a scroll fraction, but its name made it a scroll input
          const tweened = trace ? animatedKeys(trace.uniforms, recDoc.snap.programs) : new Set<string>();
          const byName = inferInputs(named, recDoc.canvas, measured).filter((m) => !(m.source === 'name' && tweened.has(`${m.program}|${m.uniform}`)));
          recDoc.inputs = [...measured, ...byName];
          if (recDoc.inputs.length) say(`live input: ${inputsSummary(recDoc.inputs)}`);
          // the live scroll is eased the way the site eased it before it picks a stop
          if (recDoc.scroll?.fit) {
            const ks = recDoc.inputs
              .filter((m) => m.kind === 'scroll' && m.source === 'measured' && m.k > 0 && m.k < 1)
              .map((m) => m.k)
              .sort((a, b) => a - b);
            if (ks.length) recDoc.scroll.fit.k = ks[Math.floor(ks.length / 2)];
          }
          const models = (manifest?.network ?? [])
            .filter((a) => a.kind === 'glb' || a.kind === 'gltf')
            .flatMap((m) => (m.details?.meshes ?? []).map((x) => ({ name: `${basename(m.url.split('?')[0])} › ${x.name}`, vertices: x.vertices })));
          const sc = recoverScene(recDoc, binU8, { models });
          // (a) the capture replay: the recorded calls played back (the ground truth DEA scores against). With
          // --own-assets it is scored and then removed: the kit carries no recorded bytes of the site's.
          await put('public/replay/capture.json', JSON.stringify(recDoc));
          await put('public/replay/capture.bin', c.bin);
          await put('replay/replay.js', REPLAY_PLAYER);
          await put('render-graph.md', renderGraphMd(recDoc.graph, recDoc, url));
          // (b) the editable rebuild: the same render graph as three.js objects you can change
          const sceneNodes = new Map(sc.meshes.map((m, i) => [`${m.frame}|${m.cmd}`, m.match ? `${m.match} (mesh ${i})` : `mesh ${i}`]));
          let placeholders: number | undefined;
          const lookupInfo = { lookups: 0 };
          let rbDoc = recDoc;
          let rbBin = binU8;
          if (opts.ownAssets) {
            rbDoc = structuredClone(recDoc);
            rbBin = new Uint8Array(binU8);
            // Round 70: glyph and digit atlases stay as recorded (a colour grid made igloo.inc's numbers solid white quads)
            const atlas = textAtlasTextures(recDoc as CaptureDoc, binU8);
            placeholders = placeholderTextures(rbDoc, rbBin, lookupInfo, texGrid, new Set(atlas.textures));
            atlasInfo = atlas.textures.length || atlas.skipped.length ? atlas : null;
            for (const sk of atlas.skipped) say(`text atlas skipped: ${sk.uniform} on program ${sk.program} (image ${sk.tex}): ${sk.why}`);
            if (atlas.textures.length)
              say(
                `text atlases kept as recorded: ${atlas.textures.length} image${atlas.textures.length === 1 ? '' : 's'} (${atlas.textures.join(', ')}) sampled by ${atlas.programs.length} text program${atlas.programs.length === 1 ? '' : 's'} (${atlas.programs.join(', ')})`,
              );
          }
          // Round 71: the stand-in grid: --stand-in-grid, else the grid this page's last cost run advised, else 16
          const flagGrid = standInGrid;
          if (opts.ownAssets && flagGrid != null) {
            // Round 73: say when the flag wins, and what this page's cost run advised (helper: the override was silent)
            const cached = cache ? await readGrid(cache, gridKey(url, vp, opts.section ?? null)).catch(() => null) : null;
            say(gridFlagLine(flagGrid, cached));
          }
          if (opts.ownAssets && standInGrid == null && cache) {
            const cached = await readGrid(cache, gridKey(url, vp, opts.section ?? null)).catch(() => null);
            if (cached) {
              standInGrid = cached.grid;
              say(
                `stand-in grid: ${cached.grid} cells, advised by this page's cost run of ${cached.made} (+${cached.gain.toFixed(1)} canvas${cached.kb != null ? `, +${cached.kb} KB` : ''}); --stand-in-grid overrides`,
              );
            }
          }
          const rb = rebuildPipeline(rbDoc, rbBin, {
            data: opts.ownAssets ? 'data.bin' : '../replay/capture.bin',
            ownAssets: opts.ownAssets,
            sceneNodes,
            texGrid,
            ...(standInGrid ? { proxyGrid: standInGrid } : {}),
            ...(opts.standInMethod ? { standInMethod: opts.standInMethod } : {}),
            ...(opts.standInDetail != null ? { standInDetail: opts.standInDetail } : {}),
          });
          // P1: which element each quad is placed from. The recording holds the rectangle's numbers; the element was matched
          // in the page at the recorded moment, and pipeline.json carries its selector so the kit reads the rectangle live
          // (runtime/bus.ts) instead of replaying one moment's coordinates for ever.
          {
            const quads = domQuadsFromMaterials(rb.pipeline.materials);
            const kept = keepDomMatches((ref && 'domBoxes' in ref && ref.domBoxes) || []);
            const boxes = attachDomBoxes(rb.pipeline, kept.kept);
            domSync = { quads: quads.length, matched: kept.kept, missed: kept.missed.length, boxes };
            if (quads.length) say(domSyncLine(kept.kept, kept.missed.length, quads.length));
          }
          // Round 78: the scored frame's steps, and every matrix it holds for a uniform (the camera of the draw for view /
          // projection, the draw's ordinal for a model matrix). Defined here because the intro (Round 87) is measured from
          // these too, before any tape is built.
          const lastSteps = (rb.pipeline.frames[rb.pipeline.frames.length - 1]?.steps ?? []) as Array<{
            op?: string;
            material?: number;
            camera?: number | null;
            model?: number[];
            uniforms?: Record<string, unknown>;
          }>;
          const nums = (v: unknown): number[] | null =>
            Array.isArray(v) && (v.length === 9 || v.length === 16) && v.every((x) => typeof x === 'number') ? (v as number[]) : null;
          const recordedMats = (program: number, uniform: string): Array<{ m: number[]; cam?: number; k?: number }> => {
            const out: Array<{ m: number[]; cam?: number; k?: number }> = [];
            let ord = -1;
            for (const st of lastSteps) {
              if (st.op !== 'draw' || st.material == null) continue;
              ord++;
              const mat = rb.pipeline.materials[st.material];
              if (mat?.program !== program) continue;
              const cam = st.camera != null ? rb.pipeline.cameras[st.camera] : null;
              if (uniform === 'viewMatrix' || uniform === 'projectionMatrix') {
                const v = uniform === 'viewMatrix' ? cam?.view : cam?.projection;
                const n = nums(v);
                if (n) out.push({ m: n, cam: st.camera as number });
                continue;
              }
              const own = uniform === 'modelMatrix' ? (st.model ?? mat.uniforms?.[uniform]) : (st.uniforms?.[uniform] ?? mat.uniforms?.[uniform]);
              const n = nums(own);
              if (n) out.push({ m: n, cam: st.camera ?? undefined, k: ord });
            }
            return out;
          };
          // Round 87: whether the kit plays an intro (known outside the trace block for the matrix tape below)
          let introTape: ReturnType<typeof traceIntro> = null;
          let introOn = false;
          // Round 66: tweened uniforms from the live trace, played from the recorded moment (replay/ramps.ts)
          if (trace) {
            const recorded = (program: number, uniform: string): number | undefined => {
              for (const st of lastSteps) {
                if (st.op !== 'draw' || st.material == null) continue;
                const m = rb.pipeline.materials[st.material] as { program?: number; uniforms?: Record<string, unknown> } | undefined;
                if (m?.program !== program) continue;
                const v = st.uniforms?.[uniform] ?? m.uniforms?.[uniform];
                const x = Array.isArray(v) ? v[0] : v;
                if (typeof x === 'number') return x;
              }
              return undefined;
            };
            // Round 80: the whole vector as recorded, so a vector uniform (a shape's position and rotation) can be played too.
            // Only when every draw of that program carries the same vector: one uniform set per object (a shape's own position)
            // is a different value in each draw, and writing one series over all of them would collapse them onto each other.
            const recordedVector = (program: number, uniform: string): number[] | undefined => {
              let out: number[] | undefined;
              for (const st of lastSteps) {
                if (st.op !== 'draw' || st.material == null) continue;
                const m = rb.pipeline.materials[st.material] as { program?: number; uniforms?: Record<string, unknown> } | undefined;
                if (m?.program !== program) continue;
                const v = st.uniforms?.[uniform] ?? m.uniforms?.[uniform];
                if (!Array.isArray(v) || v.length < 2 || !v.every((x) => typeof x === 'number')) continue;
                if (!out) out = v as number[];
                else if (out.length !== v.length || out.some((x, i) => x !== v[i])) return undefined; // set per draw: not one value
              }
              return out;
            };
            // Round 80: a live feedback pass (the paint simulation) already runs every frame on the kit's own render targets and
            // its uniforms follow the live pointer. A recorded series for one of them would fight that loop, so it is not a ramp.
            const live = new Set<number>((rb.pipeline.feedback ?? []).map((f) => f.program));
            // Round 87 (Phase A): the intro tape. The trace has watched the page from its own load, so the samples before the
            // recorded moment are the site's intro; the length is where the recording's value sits on that clock. With an intro,
            // every tape below is emitted on the page's own clock and a tween that ran into the recorded moment plays too.
            // @evidence measured: the length and the start of playback come from the trace's samples (replay/intro.ts);
            // @evidence glue: passing `intro` to the three tape builders is DEA's wiring, not the site's code
            introTape = traceIntro(trace.uniforms, recDoc.snap.programs, recorded, recordedVector, (program, uniform) =>
              recordedMats(program, uniform).map((c) => ({ m: c.m })),
            );
            introOn = Boolean(introTape) && opts.intro !== false;
            // Round 87: the kit plays the page's own intro, so pipeline.json says where it begins and ends (replay/intro.ts)
            if (introTape && introOn) {
              rb.pipeline.intro = introTape;
              say(introLine(introTape));
              say(
                `intro: every tape below is now on the page's own clock, so the recorded moment is at ${(introTape.ms / 1000).toFixed(1)} s and the samples after it are the steady state`,
              );
            } else if (introTape)
              say(`intro: ${(introTape.ms / 1000).toFixed(1)} s measured but not played (--no-intro): the kit opens on the recorded moment`);
            else say(introLine(null));
            const rawRamps = rampsFromTrace(trace.uniforms, recDoc.snap.programs, recorded, recordedVector, { intro: introOn, at: introTape?.ms });
            const droppedLive = rawRamps.ramps.filter((r) => live.has(r.program));
            const rr = droppedLive.length
              ? {
                  ...rawRamps,
                  ramps: rawRamps.ramps.filter((r) => !live.has(r.program)),
                  vectors: rawRamps.vectors ? rawRamps.vectors - droppedLive.filter((r) => r.vv?.length).length : undefined,
                }
              : rawRamps;
            // Round 81: the ramps' anchor only counts when a ramp survived the feedback filter (a dropped ramp's anchor is that
            // pass's own sample, not the recording's moment); the per-draw tapes fall back to each draw's own nearest sample
            rampAnchor = rr.ramps.length ? rr.at : null;
            // Round 67: the trace's sample clock runs past the requested --trace-ms (the page keeps sampling after the loop), so
            // the line names how long the series really ran; and a run with no ramps says so, instead of printing nothing
            const ran = Math.max(0, ...trace.uniforms.map((u) => u.series[u.series.length - 1]?.[0] ?? 0));
            rampSummary = {
              played: rr.ramps.length,
              programs: new Set(rr.ramps.map((r) => r.program)).size,
              fromS: rampAnchor != null ? Math.round(rampAnchor / 100) / 10 : null,
              forS: rr.ramps.length ? Math.round(Math.max(...rr.ramps.map((r) => r.t[r.t.length - 1])) / 100) / 10 : 0,
              traceS: Math.round(ran / 100) / 10,
              leftOut: rr.missedNames,
              leftOutPrograms: rr.missedPrograms,
              ended: rr.endedNames,
              ...(rr.vectors ? { vectors: rr.vectors } : {}),
              ...(rr.loops?.length ? { loops: rr.loops.map((l) => ({ uniform: l.uniform, period: l.period })) } : {}),
            };
            if (rr.ramps.length) {
              rb.pipeline.ramps = rr.ramps;
              const end = Math.max(...rr.ramps.map((r) => r.t[r.t.length - 1]));
              say(
                `uniform ramps: ${rr.ramps.length} tweened uniform${rr.ramps.length === 1 ? ' plays' : 's play'} from the recorded moment (${((rr.at ?? 0) / 1000).toFixed(1)} s on the trace's sample clock, which ran ${(ran / 1000).toFixed(1)} s) for ${(end / 1000).toFixed(1)} s, then hold their last values`,
              );
            } else
              say(
                `uniform ramps: none (the trace ran ${(ran / 1000).toFixed(1)} s${rr.missed ? '' : ' and saw no tweened scalar uniform in the recorded programs'}); the kit holds the recorded frame`,
              );
            if (rr.endedNames.length)
              say(
                `uniform ramps: ${rr.endedNames.join(', ')} dropped: the trace ended at the recorded moment, so there was nothing after it to play (${traceHint(ran / 1000)})`,
              );
            if (rr.missed)
              say(
                `uniform ramps: ${rr.missedNames.join(', ')} left out on ${rr.missedPrograms} program${rr.missedPrograms === 1 ? '' : 's'}: the trace never reached the recorded value (it ended first; ${traceHint(ran / 1000)})`,
              );
            if (droppedLive.length)
              say(
                `uniform ramps: ${[...new Set(droppedLive.map((r) => r.uniform))].join(', ')} left to the live feedback pass (it runs every frame on the kit's own targets, so a recorded series would fight it)`,
              );
            // Round 81: the per-draw time tape. lusion.co's hero drift lives in uniforms set once per draw (`u_selfPositionRadius`,
            // `u_selfRotation`, `u_nearRotationList`, ...): one value per object, so the per-program ramp above has nothing to
            // write and the kit held the scored frame. The trace now measures each draw ordinal's own value; every recorded
            // draw is matched to the series whose value at the recorded moment is nearest, so each object keeps its own motion.
            {
              const recordedDraws = (program: number, uniform: string): Array<{ o: number; v: number[] }> | undefined => {
                const out: Array<{ o: number; v: number[] }> = [];
                let ord = -1;
                for (const st of lastSteps) {
                  if (st.op !== 'draw' || st.material == null) continue;
                  const m = rb.pipeline.materials[st.material] as { program?: number; uniforms?: Record<string, unknown> } | undefined;
                  if (m?.program !== program) continue;
                  ord++;
                  const v = st.uniforms?.[uniform] ?? m.uniforms?.[uniform];
                  if (!Array.isArray(v) || !v.every((x) => typeof x === 'number')) continue;
                  out.push({ o: ord, v: v as number[] });
                }
                return out.length ? out : undefined;
              };
              const pdRaw = perDrawRampsFromTrace(trace.uniforms, recDoc.snap.programs, recordedDraws, rampAnchor, { intro: introOn, at: introTape?.ms });
              const pd = pdRaw.perDraw.filter((c) => !live.has(c.program));
              const pdDropped = pdRaw.perDraw.filter((c) => live.has(c.program));
              perDrawSummary = {
                channels: pd.length,
                programs: new Set(pd.map((c) => c.program)).size,
                draws: pd.reduce((n, c) => n + c.draws.length, 0),
                components: [...new Set(pd.map((c) => c.k))].sort((a, b) => a - b),
                fromS: (rampAnchor ?? pdRaw.at) != null ? Math.round(((rampAnchor ?? pdRaw.at) as number) / 100) / 10 : null,
                forS: pd.length ? Math.round(Math.max(...pd.flatMap((c) => c.draws.map((d) => d.t[d.t.length - 1] ?? 0))) / 100) / 10 : 0,
                leftOut: pdRaw.leftOut,
              };
              if (pd.length) {
                rb.pipeline.perDraw = pd;
                say(
                  `per-draw time tape: ${pd.length} uniform${pd.length === 1 ? '' : 's'} on ${perDrawSummary.programs} program${perDrawSummary.programs === 1 ? '' : 's'}, ${perDrawSummary.draws} draw${perDrawSummary.draws === 1 ? '' : 's'} each with its own measured series (${perDrawSummary.components.map((k) => `vec${k}`).join(', ')}): ${[...new Set(pd.map((c) => c.uniform))].join(', ')} play for ${perDrawSummary.forS} s past the recorded moment`,
                );
              } else
                say(
                  `per-draw time tape: none (no uniform the trace saw set once per draw was matched in the recording${pdRaw.leftOut.length ? `; left out ${pdRaw.leftOut.join(', ')}: fewer than two recorded draws came near a measured value` : ''})`,
                );
              if (pdDropped.length)
                say(
                  `per-draw time tape: ${[...new Set(pdDropped.map((c) => c.uniform))].join(', ')} left to the live feedback pass (it runs every frame on the kit's own targets)`,
                );
            }
          }
          // Round 78 (P2): the matrix time tape. Round 66's ramps ended with "camera pose and model matrices are recorded per
          // frame (a time tape, next round, carries those)": the trace's whole-matrix series are that tape. The recorded matrix is
          // the anchor (the correction is the identity at the scored frame, so the picture does not move), and only a uniform
          // the trace reached and then moved on becomes a channel.
          {
            const mm = trace
              ? matrixChannelsFromTrace(trace.uniforms, recDoc.snap.programs, recordedMats, { intro: introOn, at: introTape?.ms })
              : { channels: [], at: null, missed: [], ambiguous: [], ended: [], unmatched: 0 };
            // Round 87: a motion loop's own frame channels are timed from the recorded moment; with the intro they move onto
            // the page's clock like every measured channel (t + the recorded moment), so the two bases never mix
            const fromFrames = (rb.pipeline.matrixTape ?? []).map((ch) => (introOn ? { ...ch, t: ch.t.map((x) => x + (introTape?.ms ?? 0)) } : ch));
            // a measured channel wins over the recording's own frames for the same matrix (it is the longer series)
            const kept = fromFrames.filter((ch) => !mm.channels.some((c) => c.program === ch.program && c.uniform === ch.uniform && c.kind === ch.kind));
            const all = [...mm.channels, ...kept];
            if (all.length) rb.pipeline.matrixTape = all;
            if (mm.channels.length || fromFrames.length || mm.missed.length || mm.ambiguous.length || mm.ended.length) {
              matrixSummary = {
                channels: all.length,
                measured: mm.channels.length,
                captured: kept.length,
                forS: all.length ? Math.round(Math.max(...all.map((c) => c.t[c.t.length - 1] ?? 0)) / 100) / 10 : 0,
                leftOut: mm.missed,
                ambiguous: mm.ambiguous,
                ended: mm.ended,
              };
              const kinds = ['view', 'projection', 'model', 'modelview', 'other']
                .map((k) => [k, all.filter((c) => c.kind === k).length] as const)
                .filter(([, n]) => n);
              if (all.length)
                say(
                  `matrix time tape: ${all.length} channel${all.length === 1 ? '' : 's'} (${kinds.map(([k, n]) => `${n} ${k}`).join(', ')}; ${mm.channels.length} measured from the trace, ${kept.length} from the recording's timed frames) play for ${matrixSummary.forS} s past the recorded moment`,
                );
              else say('matrix time tape: none (no camera or model matrix moved past the recorded moment while DEA watched)');
              if (mm.ambiguous.length)
                say(
                  `matrix time tape: ${mm.ambiguous.join(', ')} left out: the trace's samples jump between matrices (one uniform set once per object or camera), so no single series can be followed`,
                );
              if (mm.missed.length) {
                const ranS = Math.max(0, ...(trace?.uniforms ?? []).map((u) => u.series[u.series.length - 1]?.[0] ?? 0)) / 1000;
                say(`matrix time tape: ${mm.missed.join(', ')} left out: the trace never reached the recorded matrix (${traceHint(ranS)})`);
              }
              if (mm.ended.length) say(`matrix time tape: ${mm.ended.join(', ')} stopped moving at the recorded moment: nothing after it to play`);
            }
            // Round 81: per-draw matrices. The hero's place on screen is its `modelMatrix`, set once per object; the matrix tape
            // above leaves that out (its samples jump between objects), so each draw's own matrix becomes a channel numbered
            // inside its program, anchored on the matrix the recording holds for that draw.
            if (trace) {
              const msteps = (rb.pipeline.frames[rb.pipeline.frames.length - 1]?.steps ?? []) as Array<{
                op?: string;
                material?: number;
                model?: number[];
                uniforms?: Record<string, unknown>;
              }>;
              const recordedMatrices = (program: number, uniform: string): Array<{ o: number; m: number[] }> => {
                const out: Array<{ o: number; m: number[] }> = [];
                let ord = -1;
                for (const st of msteps) {
                  if (st.op !== 'draw' || st.material == null) continue;
                  const m = rb.pipeline.materials[st.material] as { program?: number; uniforms?: Record<string, unknown> } | undefined;
                  if (m?.program !== program) continue;
                  ord++;
                  const own = uniform === 'modelMatrix' ? st.model : (st.uniforms?.[uniform] ?? m.uniforms?.[uniform]);
                  if (!Array.isArray(own) || !own.every((x) => typeof x === 'number')) continue;
                  out.push({ o: ord, m: own as number[] });
                }
                return out;
              };
              const pdm = perDrawMatricesFromTrace(trace.uniforms, recDoc.snap.programs, recordedMatrices, rampAnchor, { intro: introOn, at: introTape?.ms });
              if (pdm.channels.length) {
                rb.pipeline.matrixTape = [...(rb.pipeline.matrixTape ?? []), ...pdm.channels];
                const kinds = [...new Set(pdm.channels.map((c) => c.uniform))];
                say(
                  `per-draw matrices: ${pdm.draws} draw${pdm.draws === 1 ? '' : 's'} (${kinds.join(', ')}) each with its own measured matrix series, numbered inside its program and anchored on the recorded matrix`,
                );
              } else if (pdm.leftOut.length)
                say(`per-draw matrices: none (${[...new Set(pdm.leftOut)].join(', ')}: no recorded draw came near a measured matrix)`);
              // Round 82: the same scene in two spaces. A pass that draws the same objects a constant translation away (lusion.co
              // renders its crosses twice into one depth-tested pass: a far copy and a near copy) must move with its sibling, or
              // the far copy's stale depth rejects the moved colour and the model tears into shards at any t > 0.
              if (rb.pipeline.matrixTape?.length) {
                const carried = carryAcrossShiftedPasses({
                  channels: rb.pipeline.matrixTape,
                  frames: rb.pipeline.frames,
                  materials: rb.pipeline.materials,
                  cameras: rb.pipeline.cameras,
                });
                if (carried.channels.length) rb.pipeline.matrixTape = [...rb.pipeline.matrixTape, ...carried.channels];
                for (const p of carried.passes)
                  say(
                    `matrix tape: program #${p.to} draws the same ${p.draws} object${p.draws === 1 ? '' : 's'} as #${p.from} in frame ${p.frame + 1}, ${p.shift.map((x) => Math.round(x * 1000) / 1000).join('/')} away: its ${carried.channels.filter((c) => c.carriedFrom === p.from && c.program === p.to).length} channel(s) carried, so both copies move together`,
                  );
                for (const c of carried.cameras)
                  say(
                    `matrix tape: camera ${c.to} is camera ${c.from} seen ${c.shift.map((x) => Math.round(x * 1000) / 1000).join('/')} away (same projection): its view channel carried to every program that draws with it`,
                  );
              }
            }
          }
          // Round 64: with --own-assets the stand-ins' arrays go to data.bin, not pipeline.json (packProxies)
          const packed = opts.ownAssets ? packProxies(rb.pipeline, rbBin) : { pipeline: rb.pipeline, bin: rbBin, moved: 0 };
          await put('public/rebuild/pipeline.json', JSON.stringify(compactFrames(packed.pipeline)));
          for (const [f, s2] of Object.entries(rb.shaders)) await put(`public/rebuild/${f}`, s2);
          if (opts.ownAssets) {
            await put('public/rebuild/data.bin', Buffer.from(packed.bin.buffer, packed.bin.byteOffset, packed.bin.byteLength));
            if (packed.moved) {
              // Round 65: the line names what pipeline.json lost, not only what data.bin gained (lusion: 111 KB in, 4.28 MB out)
              const was = JSON.stringify(compactFrames(rb.pipeline)).length;
              const now = JSON.stringify(compactFrames(packed.pipeline)).length;
              say(
                `stand-in meshes stored in data.bin: pipeline.json ${((was - now) / 1048576).toFixed(2)} MB smaller, data.bin ${(packed.moved / 1024).toFixed(0)} KB bigger`,
              );
            }
          }
          await put('rebuild/rebuild.js', REBUILD_RUNNER);
          rebuildDoc = { pipeline: rb.pipeline, stats: rb.stats };
          replayPipeline = rb.pipeline;
          // Round 58: how many outline shells found the body they wrap (the count was only in extract.json before)
          if (rb.stats.outlineShells)
            say(
              `outline shells: ${rb.stats.shellsFromBody ?? 0} of ${rb.stats.outlineShells} follow their body's stand-in${(rb.stats.shellsFromBody ?? 0) < rb.stats.outlineShells ? '; the rest are clustered on their own (no body inside them with an even gap)' : ''}`,
            );
          // Round 59: each shell that found its body: which one, at what offset, and whether it is the same mesh again
          for (const si of (rb.stats.standIns ?? []).filter((x) => x.shellOf).slice(0, 8)) {
            const o = si.shellOf as NonNullable<StandInInfo['shellOf']>;
            say(
              `  outline shell, material ${si.material} (${si.vertices} vertices): follows material ${o.material} (${o.program ?? '?'}, ${o.vertices ?? '?'} vertices${o.sameCount ? ', same count' : ''}) at offset ${o.offset}${o.open ? ` (five sides; the ${o.open} reaches further)` : ''}`,
            );
          }
          // Round 58: each shell that found no body, with its closest candidate and the rule it broke
          for (const si of (rb.stats.standIns ?? []).filter((x) => x.shellMiss).slice(0, 8))
            say(`  outline shell, material ${si.material} (${si.vertices} vertices): ${si.shellMiss}`);
          // Round 67: out of the cost block, so every run names the shared buffer and the draws each key owns
          const sharedSplit = costDrawSplit(rb.stats.standIns ?? []);
          if (sharedSplit)
            say(
              `shared vertex buffer: ${sharedSplit.total} keys; biggest ${sharedSplit.top.map((t) => `${t.vertices} vertices x${t.draws}`).join(', ')}; the other ${sharedSplit.rest.length} ${sharedSplit.restVertices} vertices, x${sharedSplit.restDraws} (x = stand-in entries across the recorded frames, not the replay's draw count)`,
            );
          if (opts.ownAssets && (opts.ownAssetsCost || costOnly)) {
            // built one at a time when scored (Round 40: up to 8 variants, each a full copy of the recording)
            const variant =
              (
                images: boolean,
                meshes: boolean,
                realMaterials?: number[],
                grid = texGrid,
                standInPlace?: StandInPlace,
                shellsFromBody = true,
                more: {
                  realBuffers?: number[];
                  folds?: 'flip' | 'drop';
                  standInCells?: 'grid' | 'adaptive';
                  gridScale?: { buf?: number; draws?: string[]; scale: number };
                  proxyGrid?: number;
                  keepTex?: ReadonlySet<number>;
                  realDraws?: string[];
                } = {},
              ) =>
              (): RbFiles => {
                const d = structuredClone(recDoc as CaptureDoc);
                const b = new Uint8Array(binU8);
                const { keepTex, ...rest } = more;
                if (!images) placeholderTextures(d, b, { lookups: 0 }, grid, keepTex);
                const v = rebuildPipeline(d, b, {
                  data: 'data.bin',
                  ownAssets: true,
                  standIns: !meshes,
                  realMaterials,
                  sceneNodes,
                  texGrid: grid,
                  ...(standInGrid ? { proxyGrid: standInGrid } : {}),
                  standInPlace,
                  ...(opts.standInMethod ? { standInMethod: opts.standInMethod } : {}),
                  ...(opts.standInDetail != null ? { standInDetail: opts.standInDetail } : {}),
                  shellsFromBody,
                  ...rest,
                });
                const pk = packProxies(v.pipeline, b);
                return { pipeline: JSON.stringify(compactFrames(pk.pipeline)), shaders: v.shaders, data: pk.bin, standIns: v.stats.standIns };
              };
            // Round 64: the post-processing passes and the images they sample (noise, dither, lens dirt, LUTs become colour grids)
            const post = postImageTextures(recDoc as CaptureDoc, binU8);
            if (post.passes)
              say(
                `post-processing: ${post.passes} of ${recDoc.graph.passes.length} passes (${Object.entries(post.roles)
                  .sort((a, z) => z[1] - a[1])
                  .map(([r, n]) => `${n} ${r}`)
                  .join(
                    ', ',
                  )}); they sample ${post.textures.length} image${post.textures.length === 1 ? '' : 's'}${post.shared.length ? ` (${post.shared.length} also read by the scene)` : ''}`,
              );
            // Round 65: lusion.co's real-meshes line holds +1.5 but all 100 stand-ins read one buffer: which objects hold it
            // Round 67: each key goes by the draws it owns (44, 44, 4, 4, 4 on lusion.co): "object 1" was 44 draws, not one
            const split = costDrawSplit(rb.stats.standIns ?? []);
            // Round 72: the byte baseline is a variant built the same way with no finer grid (built once, never scored). Against the
            // shipped kit's bytes the 24-cell line quoted +227 KB where the real kit grew 139 KB
            let baseline: { standIns: StandInInfo[]; bytes: number } | null = null;
            const baselineCost = () => {
              if (!baseline) {
                const f = variant(false, false, undefined, texGrid, undefined, true)();
                baseline = { standIns: f.standIns ?? [], bytes: f.pipeline.length + f.data.byteLength };
              }
              return baseline;
            };
            // Round 72: the label uses the grid the variants scale from (--stand-in-grid or this page's advised grid), not 16
            const gridBase = standInGrid ?? PROXY_GRID;
            const gridLine = (keys: string[], scale: number, label: string) => ({
              what: `${label} on a ${Math.round(gridBase * scale)}-cell grid (${scale}x finer)`,
              // Round 73: the whole kit at the finer grid, as --stand-in-grid ships it. A mixed kit (3 keys finer, 2 at the base)
              // packs less well: lusion.co's 24-cell line quoted +227 KB where the shipped 24-cell kit grew 139.4 KB
              build: variant(false, false, undefined, texGrid, undefined, true, gridVariantOpts(gridBase, scale)),
              note: (f: RbFiles) => gridCost(keys, baselineCost(), { standIns: f.standIns ?? [], bytes: f.pipeline.length + f.data.byteLength }).line,
            });
            const drawLines = split
              ? [
                  ...split.top.map((t) => ({
                    what: `the site's mesh for ${drawKeyName(t)} only (${t.vertices} vertices, ${t.program}; stand-in ${t.standInVertices})`,
                    build: variant(false, false, undefined, texGrid, undefined, true, { realDraws: [t.draw] }),
                  })),
                  // Round 67: the biggest and the third biggest key real together; near the sum of their own lines means real
                  // draws add up the way real buffers do, far below means the realDraws path itself loses points
                  ...(split.top.length >= 3
                    ? [
                        {
                          what: `the site's meshes for ${drawKeyName(split.top[0])} and ${drawKeyName(split.top[2])} together`,
                          build: variant(false, false, undefined, texGrid, undefined, true, { realDraws: [split.top[0].draw, split.top[2].draw] }),
                        },
                      ]
                    : []),
                  ...(split.rest.length
                    ? [
                        {
                          what: `the site's meshes for the other ${split.rest.length} keys (${split.restDraws} draws, ${split.restVertices} vertices)`,
                          build: variant(false, false, undefined, texGrid, undefined, true, { realDraws: split.rest }),
                        },
                      ]
                    : []),
                ]
              : [];
            // Round 72: the grid lines go first (about 30 s each): at a 100 s budget the 32-cell line was the first one dropped
            const gridLines = split
              ? [
                  // Round 67: 24 and 32 cells side by side, each with the vertices and bytes it adds, so the grid can be chosen
                  gridLine(
                    split.top.map((t) => t.draw),
                    1.5,
                    `the ${split.top.length} biggest keys' stand-ins (${split.top.reduce((n, t) => n + t.draws, 0)} draws)`,
                  ),
                  gridLine(
                    split.top.map((t) => t.draw),
                    2,
                    `the ${split.top.length} biggest keys' stand-ins (${split.top.reduce((n, t) => n + t.draws, 0)} draws)`,
                  ),
                ]
              : [];
            ownCostVariants = [
              ...gridLines,
              { what: "the site's real images, stand-in meshes", build: variant(true, false) },
              // Round 65: scored right after the real-images line, so the budget reaches them
              ...drawLines,
              // Round 64: scored second, so a 120 s budget reaches it. The post-processing passes run as recorded already; what
              // --own-assets changes in them is the images they sample. This line keeps those images real, the rest as shipped
              ...(post.textures.length
                ? [
                    {
                      what: `the site's real images for the post-processing passes only (${post.textures.length} image${post.textures.length === 1 ? '' : 's'}, ${post.passes} passes${post.shared.length ? `; ${post.shared.length} also in the scene` : ''})`,
                      build: variant(false, false, undefined, texGrid, undefined, true, { keepTex: new Set(post.textures) }),
                    },
                  ]
                : []),
              { what: "image colour grids, the site's real meshes", build: variant(false, true) },
              // Round 62: scored first, so a 120 s budget reaches them. Adaptive cells: each stand-in's vertex budget spent on its
              // uneven cells (flat blocks merged, busy cells split, never more vertices than the plain grid's)
              {
                what: 'adaptive stand-in cells (same vertex budget), image colour grids',
                build: variant(false, false, undefined, texGrid, undefined, true, { standInCells: 'adaptive' }),
              },
              // Round 62: the biggest mesh's stand-in on a 1.5x finer grid, a measurement for the grid-size decision (not shipped)
              ...costMeshSplit(rb.stats.standIns ?? [], 1).map((m) => ({
                what: `the ${m.vertices}-vertex mesh's stand-in on a ${Math.round((standInGrid ?? PROXY_GRID) * 1.5)}-cell grid (1.5x finer, measurement only; ${m.program})`,
                build: variant(false, false, undefined, texGrid, undefined, true, { gridScale: { buf: m.buf, scale: 1.5 } }),
              })),
              // Round 40: which material's stand-ins cost the points: the site's meshes for one material at a time
              // Round 53: materials that share vertex buffers are one variant; a group of every stand-in is the real-meshes one
              ...costMaterialGroups(rb.stats.standIns ?? []).map((g) => ({
                what:
                  g.materials.length === 1
                    ? `the site's meshes for material ${g.materials[0]} only (${g.programs[0]}, ${g.n} stand-in${g.n === 1 ? '' : 's'})`
                    : `the site's meshes for materials ${g.materials.join(', ')} (they share vertex buffers; ${g.n} stand-ins)`,
                build: variant(false, false, g.materials),
              })),
              // Round 57: outline shells clustered on their own (before Round 57), so the shell-from-body gain has a number
              ...((rb.stats.shellsFromBody ?? 0) > 0
                ? [
                    {
                      what: `outline shells clustered on their own (before Round 57; ${rb.stats.shellsFromBody} now follow their body)`,
                      build: variant(false, false, undefined, texGrid, undefined, false),
                    },
                  ]
                : []),
              // Round 61: the biggest material's meshes one at a time (which mesh holds its points), and folded stand-in triangles
              // left out instead of turned back. Round 56's corner placements (blend, plane fit) are no longer scored: on keyframes
              // they never beat the average in four rounds (Round 60: -0.2 and -0.6) and the 120 s budget is better spent here
              ...costMeshSplit(rb.stats.standIns ?? []).map((m) => ({
                what: `the site's mesh for material ${m.material}'s ${m.vertices}-vertex draws only (${m.program}, ${m.n} draw${m.n === 1 ? '' : 's'}, stand-in ${m.standInVertices} vertices, ${m.flipped} folded)`,
                build: variant(false, false, undefined, texGrid, undefined, true, { realBuffers: [m.buf] }),
              })),
              // Round 62: the folds variant is retired (Round 61 on keyframes: +0 points); the option stays
              // Round 46: what finer colour grids would buy (stand-in meshes, grids only), so the --own-assets-grid choice has numbers
              ...costGrids(texGrid).map((g) => ({
                what: `image colour grids of ${g}x${g} (--own-assets-grid ${g}), stand-in meshes`,
                build: variant(false, false, undefined, g),
              })),
            ];
          }
          if (sc.meshes.length) {
            hasScene = true;
            await put('public/scene/scene.glb', sceneGlb(sc, { placeholders: Boolean(opts.ownAssets) }));
            await put('scene/scene.js', sceneModule());
            await put('scene/scene.md', sceneMd(sc, url));
          }
          replay = {
            frames: recDoc.frames.length,
            passes: recDoc.graph.passes.length,
            draws: recDoc.graph.passes.reduce((n, p) => n + p.drawCount, 0),
            programs: recDoc.graph.programs.filter((p) => p.draws).length,
            bytes: c.bin.length,
            canvas: null,
            page: null,
            kept: false,
            roles: [...new Set(recDoc.graph.passes.map((p) => p.role))],
            scene: sc.meshes.length ? { meshes: sc.meshes.length, camera: Boolean(sc.camera), canvas: null, page: null } : null,
            errors: recDoc.errors.slice(0, 10),
            placeholders,
            ...(opts.ownAssets ? { lookups: lookupInfo.lookups, texGrid } : {}),
            shipped: !opts.ownAssets,
            inputs: (recDoc.inputs ?? []).filter((m) => m.kind !== 'clock'),
            clocks: new Set((recDoc.animate ?? []).map((a) => `${a.frame}|${a.cmd}`)).size
              ? new Set(rb.pipeline.clocks.map((x) => `${x.program}|${x.uniform}`)).size || 1
              : 0,
            rebuild: {
              canvas: null,
              page: null,
              kept: false,
              stats: rb.stats,
              errors: [],
              ...(rampSummary ? { ramps: rampSummary } : {}),
              ...(matrixSummary ? { matrixTape: matrixSummary } : {}),
              ...(perDrawSummary ? { perDraw: perDrawSummary } : {}),
              ...(atlasInfo ? { textAtlases: atlasInfo } : {}),
            },
            boot: bootInfo(recDoc.boot),
            ...(scrollFit && recDoc.scroll
              ? {
                  scrollTape: {
                    stops: scrollFit.stops.length,
                    at: scrollFit.stops.map((x) => x.sc),
                    mechanism: recDoc.scroll.fit ? recDoc.scroll.mechanism : ('none' as const),
                    changed: scrollFit.stops.map((x) => x.changed),
                    mode: recDoc.scroll.fit ? ('frames' as const) : ('none' as const),
                    frames: recDoc.scrollFrames?.length ?? 0,
                    bytes: scrollFit.bytes,
                    uploadBuffers: scrollFit.uploadBuffers,
                    uploadFull: scrollFit.uploadFull,
                  },
                  map: pageMap
                    ? {
                        mechanism: pageMap.mechanism,
                        extent: pageMap.extent,
                        documentHeight: pageMap.documentHeight,
                        sections: pageMap.sections.length,
                        stops: pageMap.stops.length,
                        sceneChanges: pageMap.sceneChanges,
                        canvases: pageMap.canvases.length,
                      }
                    : null,
                }
              : {}),
          };
          if (pageMap) {
            await put('page-map.json', `${JSON.stringify(pageMap, null, 2)}\n`);
            await put('page-map.md', pageMapMd(pageMap));
          }
          say(
            `replay: ${replay.passes} passes, ${replay.draws} draws, ${replay.programs} programs, ${(c.bin.length / 1e6).toFixed(1)} MB${sc.meshes.length ? `; scene: ${sc.meshes.length} meshes` : ''}; editable rebuild: ${rb.stats.draws} draws, ${rb.stats.materials} materials, ${rb.stats.cameras} cameras`,
          );
        }
        doneBuild();
      }
      // the first screen's text as laid out on the site (with your own screenshot, read on both of the site's paths)
      const layoutCandidates = (
        opts.reference
          ? await timed('read the text layout', () =>
              Promise.all([readLayout(browser, url, vp, opts.section ?? null, 8000, true), readLayout(browser, url, vp, opts.section ?? null, 8000, false)]),
            )
          : [ref.layout]
      )
        .filter((l): l is HeroLayout => Boolean(l?.boxes.length || l?.canvas || l?.background))
        // Round 54: the debug panels' rows are not the site's text (a cached read from before Round 54 still has them)
        .map((l) => withoutUi(l, (ref.layout as { overlays?: UiOverlay[] } | null)?.overlays))
        // --own-assets: the site's logos and images on the first screen become placeholders of the same size
        .map((l) =>
          opts.ownAssets
            ? {
                ...l,
                graphics: (l.graphics ?? []).map((g) => ({ k: g.k, kind: 'placeholder' as const, x: g.x, y: g.y, w: g.w, h: g.h, opacity: g.opacity })),
                // a picture painted as a background is the site's own file too: a flat grey stands in
                shapes: (l.shapes ?? []).map((s) =>
                  /url\(/.test(s.gradient ?? '') ? { ...s, gradient: null, background: 'rgb(128, 128, 128)', bgSize: undefined } : s,
                ),
              }
            : l,
        );
      say('rendering the rebuild and comparing it with the original first screen');
      const doneScore = mark('render and score');
      let renders = 0;
      const server = await serveDir(out);
      const cmp = await browser.newPage();
      let lastPng = '';
      let renderError: string | undefined;
      let lastErr: string | undefined;
      let lastCmp: Similarity | null = null;
      /** every frame the kit drew, for the frame-by-frame self-check at the end */
      const renderedFrames: Array<{ name: string; png: string; error?: string }> = [];
      const render = async (p: Params) => {
        renders++;
        const r = await renderPreview(browser, server.url, p, vp);
        renderError ??= r.error;
        lastErr = r.error;
        lastPng = r.png;
        // Round 73: a program parameter is a shader module drawn alone (helper: not a graph pass), and its frame says so
        renderedFrames.push({ name: p.program != null ? `${String(p.program)}${MODULE_PREVIEW}` : 'kit', png: r.png, ...(r.error ? { error: r.error } : {}) });
        lastCmp = await compareImages(cmp, original, r.png, uiMask);
        return lastCmp.similarity;
      };
      try {
        const hexOf = (k: string) => String((design?.tokens?.color?.[k] as { $value?: string } | undefined)?.$value ?? '');
        const sizes = Object.keys(design?.tokens?.fontSize ?? {})
          .map(Number)
          .filter(Number.isFinite);
        let params: Params = {
          background: hexOf('background') || '#ffffff',
          text: hexOf('text') || '#111111',
          font: String((design?.tokens?.fontFamily?.primary as { $value?: string } | undefined)?.$value ?? 'system-ui'),
          size: sizes.length ? Math.max(...sizes) : 64,
          program: mods[0]?.name ?? '',
          opacity: 1,
          heading,
        };
        // rebuild the site's text in the project and the preview with the reading that matches the original best,
        // and only when it beats the plain heading
        if (layoutCandidates.length && !costOnly) {
          // the text is judged over the site's own picture when DEA recorded it (the capture replay), so a stand-in
          // canvas does not decide which text layout reads closest
          const judge: Params = recDoc && replay ? { program: '__replay' } : {};
          let pick: HeroLayout | null = null;
          let pickScore = await render({ ...params, ...judge });
          const headingScore = pickScore;
          let best: HeroLayout | null = null;
          let bestScore = -1;
          for (const l of layoutCandidates) {
            await put('preview/index.html', previewHtml(mods, threeVersion, heroHtml(l)));
            const sc = await render({ ...params, ...judge, background: rgbHex(l.background) ?? params.background });
            if (sc > bestScore) {
              bestScore = sc;
              best = l;
            }
            if (sc > pickScore) {
              pickScore = sc;
              pick = l;
            }
          }
          // Round 55: the scores compare 96x60 pictures, where a 13 px line of text is about one pixel tall: a site layout
          // within 0.2 points of the invented plain heading is a tie, and a tie goes to the site's own text
          if (!pick && best && bestScore >= headingScore - 0.002) {
            pick = best;
            pickScore = bestScore;
            say(
              `the site's text layout ties the plain heading (${(bestScore * 100).toFixed(1)}% vs ${(headingScore * 100).toFixed(1)}%); keeping the site's own text`,
            );
          } else if (best) say(`text layout: the site's ${(bestScore * 100).toFixed(1)}% vs the plain heading ${(headingScore * 100).toFixed(1)}%`);
          layout = pick;
          if (layout && 'layoutScroll' in ref && ref.layoutScroll) {
            layout = withScroll(layout, ref.layoutScroll);
            if (layout.scroll)
              say(
                `first screen: ${Object.keys(layout.scroll.items).length} element(s) move with scroll (keyframes at ${layout.scroll.positions.join(', ')} px)`,
              );
          }
          // the whole page, not only the first screen: every element read at a series of scroll stops (fresh load, settled).
          // When no first-screen reading beat the plain heading, the page read can still stand on its own: it starts from no
          // first-screen items and the page supplies all of them, kept only when the first screen is not worse than the heading
          if (!quick && !costOnly && !opts.noPage && !opts.reference && !opts.section && ref.loader) {
            // a page read behind a loading screen copies the loading screen at every stop: better no page layer than a wrong one
            say('the original is still behind its loading screen: not reading the page below it (the read would copy the loader at every stop)');
          }
          if (!quick && !costOnly && !opts.noPage && !opts.reference && !opts.section && !ref.loader && !budgetSkip('whole-page read')) {
            fullPage = await timed('read the whole page (scroll stops)', () =>
              readFullPage(browser as Browser, url, vp, { shots: true, onProgress: say, reference: ref.loader ? null : ref.png }).catch((e) => {
                say(`whole-page read failed: ${(e as Error).message.split('\n')[0]}`);
                return null;
              }),
            );
            if (fullPage && pageIsWorthKeeping(fullPage.layer)) {
              const standalone = !layout;
              const hero: HeroLayout = layout ?? { ...layoutCandidates[0], boxes: [], shapes: [], graphics: [] };
              const withPage: HeroLayout = { ...hero, page: opts.ownAssets ? ownAssetsPage(fullPage.layer) : fullPage.layer };
              if (standalone) {
                await put('preview/index.html', previewHtml(mods, threeVersion, heroHtml(withPage)));
                const sc = await render({ ...params, ...judge, background: rgbHex(withPage.background) ?? params.background });
                // the plain heading has nothing below the first screen, so a slightly lower first screen is still the better kit
                if (sc >= pickScore - 0.1) {
                  layout = withPage;
                  say(
                    `no first-screen reading beat the plain heading; the whole-page read is kept for what it adds below the first screen (first screen ${Math.round(sc * 100)}% vs ${Math.round(pickScore * 100)}% for the heading)`,
                  );
                } else {
                  say(
                    `the whole-page read (${Math.round(sc * 100)}% on the first screen) is more than 10 points under the plain heading (${Math.round(pickScore * 100)}%); leaving it out`,
                  );
                  fullPage = null;
                }
              } else layout = withPage;
            } else if (fullPage) {
              say('the page has no more than its first screen to scroll through; keeping the first-screen kit');
              fullPage = null;
            }
          }
          // Round 74: no page layer (a --quick run reads no stops) used to leave the architecture saying `Scroll: unknown`
          // about a site whose every section a virtual scroll moves. One wheel step in a fresh page decides it.
          if (!layout?.page && !costOnly && !opts.reference && !opts.section && !budgetSkip('scroll probe')) {
            const doneProbe = mark('scroll probe (one wheel step)');
            try {
              const ctx = await (browser as Browser | null)?.newContext({ viewport: vp }).catch(() => null);
              if (ctx) {
                const page = await ctx.newPage();
                await page.goto(url, { waitUntil: 'load', timeout: 45_000 }).catch(() => null);
                const raw = await probeScroll(page, vp, { settleMs: quick ? 1500 : 2500 }).catch(() => null);
                await ctx.close().catch(() => {});
                if (raw) {
                  scrollProbe = summarizeScrollProbe(raw);
                  await put('scroll-probe.json', `${JSON.stringify({ raw, verdict: scrollProbe }, null, 2)}\n`);
                  files.push('scroll-probe.json');
                  say(
                    `scroll probe: ${scrollProbe.mechanism}${scrollProbe.wheelRatio != null ? ` (${scrollProbe.wheelRatio} px per wheel px)` : ''} — ${scrollProbe.evidence[scrollProbe.evidence.length - 1] ?? ''}`,
                  );
                }
              }
            } catch (e) {
              say(`scroll probe failed: ${(e as Error).message.split('\n')[0]}`);
            } finally {
              doneProbe();
            }
          }
          // Round 85: what answers the pointer. Every :hover rule the page's stylesheets hold is read on a fresh load and
          // mapped onto this layout's items (one evaluate, no pointer); with the pointer test a real pointer is then moved
          // over each pointing element and the computed style read before and after, which proves the declared rule and
          // catches the states a site turns on from JavaScript. It runs on its own page so the recording is never disturbed.
          if (layout && !costOnly && !opts.reference && !opts.section && !budgetSkip(':hover states')) {
            const doneHover = mark(':hover states (stylesheet rules + pointer test)');
            try {
              const ctx = await (browser as Browser | null)?.newContext({ viewport: vp }).catch(() => null);
              if (ctx) {
                const page = await ctx.newPage();
                await page.goto(url, { waitUntil: 'load', timeout: 45_000 }).catch(() => null);
                await page.waitForTimeout(quick ? 1500 : 2500);
                const read = (await page.evaluate(HOVER_READ(hoverKeys(layout))).catch(() => null)) as {
                  states?: HoverState[];
                  rules?: number;
                  sheets?: number;
                  limits?: string[];
                } | null;
                if (read?.states?.length) layout.hover = read.states;
                if (read)
                  say(
                    `:hover: ${read.states?.length ?? 0} state(s) from ${read.rules ?? 0} rule(s) in ${read.sheets ?? 0} stylesheet(s)${read.limits?.length ? `; ${read.limits.join('; ')}` : ''}`,
                  );
                // a loading screen covers the page: a pointer there hovers the loader, not the site (lusion.co's intro is 83 s)
                const loading = (await page.evaluate(LOADER_VISIBLE).catch(() => false)) as boolean;
                if (loading)
                  say('hover: the original is still behind its loading screen, so the pointer test moved nothing (only the stylesheet rules are carried)');
                if (!loading && layout.hover?.length && (opts.hoverMeasure || (!quick && !costOnly && !opts.reference && !opts.section))) {
                  const m = await probeHoverStates(page, layout, { budgetMs: opts.hoverMs ?? 25_000, max: 8 });
                  if (m.states.length) layout.hover = mergeHover(layout.hover, m.states);
                  say(
                    `hover: ${m.states.length} of ${m.tried} element(s) measured with a real pointer (${Math.round(m.ms / 1000)} s)${m.limits.length ? `; ${m.limits.join('; ')}` : ''}`,
                  );
                }
                await ctx.close().catch(() => {});
                if (layout.hover?.length) {
                  await put('report/hover.json', `${JSON.stringify(layout.hover, null, 2)}\n`);
                  files.push('report/hover.json');
                }
              }
            } catch (e) {
              say(`:hover read failed: ${(e as Error).message.split('\n')[0]}`);
            } finally {
              doneHover();
            }
          }
          if (layout) {
            // ✔ the page's own background, read from the live page
            params = { ...params, background: rgbHex(layout.background) ?? params.background };
            await put('layout.json', `${JSON.stringify(layout, null, 2)}\n`);
            const pf = projectFiles(target, {
              mods,
              title,
              site: url,
              threeVersion,
              hasMotion,
              heading,
              layout,
              preloader,
              ...(target === 'next' ? { architecture: await architectureForKit() } : {}),
            });
            for (const f of Object.keys(pf)) await put(f, pf[f]);
            await put('preview/index.html', previewHtml(mods, threeVersion, heroHtml(layout)));
          } else {
            say("the site's text layout did not match the original better than a plain heading; leaving it out");
            await put('preview/index.html', previewHtml(mods, threeVersion));
          }
        }
        // Round 63: --own-assets-cost-only skipped the parameter sweep and the text-layout pick, so (a), the shipped kit and every
        // cost line were scored with untuned defaults: lusion.co read (a) 94.9 / (b) 90.4 in the cost pass and 99.3 / 94.3 in a
        // full run of the same recording. The full run's tuning (settings and text layout) is cached and reused here
        if (costOnly) {
          const t = cache ? await readTuning(cache, tuningKey(url, vp, opts.section ?? null)) : null;
          if (t) {
            const { program: _p, rebuildBase: _r, ...keep } = t.params as Params & { rebuildBase?: unknown };
            params = { ...params, ...keep };
            layout = t.layout;
            if (layout) {
              params = { ...params, background: rgbHex(layout.background) ?? params.background };
              await put('preview/index.html', previewHtml(mods, threeVersion, heroHtml(layout)));
            } else await put('preview/index.html', previewHtml(mods, threeVersion));
            say(
              `--own-assets-cost-only: reusing the full run's tuning from ${t.made}${t.quick ? ' (a --quick run)' : ''} (settings${t.layout ? ' and text layout' : ', plain heading'})`,
            );
          } else
            say(
              '--own-assets-cost-only: no cached full run to take the tuning from; scoring with the default settings (run once without --own-assets-cost-only first)',
            );
        }
        const start = await render(params);
        // the canvas-only score: the WebGL picture alone, with the site's text hidden
        // Round 51: the debug panels are hidden like text in the canvas score too
        const textBoxes = [...((layout ?? layoutCandidates[0] ?? null)?.boxes ?? []), ...uiOverlays];
        const canvasBox =
          (layout ?? layoutCandidates[0] ?? null)?.canvas ??
          (recDoc ? { x: recDoc.canvas.x, y: recDoc.canvas.y, w: recDoc.canvas.cssW, h: recDoc.canvas.cssH } : null);
        const canvasStart = await compareCanvas(cmp, original, lastPng, canvasBox, textBoxes, vp, canvasRef);
        if (canvasStart?.reference === 'canvas')
          say(
            'the reference screenshot does not show the canvas (a loading screen or an overlay is painted over it), so the canvas DEA copied at the recorded frame is what the replay and the rebuild are scored against',
          );
        let best = start;
        // the replay of the site's own frames, and the recovered 3D scene: kept when the canvas gets closer
        let replayKept = false;
        const doneRR = mark('score the replay and the rebuild', doneScore);
        if (recDoc && replay) {
          const sR = await render({ ...params, program: '__replay' });
          const cR = await compareCanvas(cmp, original, lastPng, canvasBox, textBoxes, vp, canvasRef);
          const replayPng = lastPng;
          replay.page = sR;
          replay.canvas = cR?.score ?? null;
          if (cR?.reference) replay.canvasRef = cR.reference;
          if (replay.scene && hasScene) {
            const sS = await render({ ...params, program: '__scene' });
            const cS = await compareCanvas(cmp, original, lastPng, canvasBox, textBoxes, vp, canvasRef);
            replay.scene.page = sS;
            replay.scene.canvas = cS?.score ?? null;
            await put('preview/scene.png', Buffer.from(lastPng.slice(lastPng.indexOf(',') + 1), 'base64'));
          }
          say(`(a) capture replay (the recorded frames played back): canvas ${cR ? pct(cR.score) : 'n/a'}, page ${pct(sR)}`);
          await put('preview/replay.png', Buffer.from(replayPng.slice(replayPng.indexOf(',') + 1), 'base64'));
          await put(
            'preview/side-by-side-replay.png',
            await sideBySide(cmp, original, replayPng, [
              `original (${url})`,
              `(a) capture replay, recorded frames played back: page ${pct(sR)}, canvas ${cR ? pct(cR.score) : 'n/a'}`,
            ]),
          );
          // (b) the editable rebuild, scored on its own
          let cB: CanvasScore | null = null;
          let sB = 0;
          if (replay.rebuild && rebuildDoc) {
            sB = await render({ ...params, program: '__rebuild' });
            cB = await compareCanvas(cmp, original, lastPng, canvasBox, textBoxes, vp, canvasRef);
            replay.rebuild.page = sB;
            replay.rebuild.canvas = cB?.score ?? null;
            replay.rebuild.errors = lastErr ? [lastErr] : [];
            const rebuildPng = lastPng;
            // Round 38: what each placeholder kind costs: score the never-shipped variants, then put the shipped files back
            if (ownCostVariants.length) {
              // each variant gets its own folder: the preview browser caches /public/rebuild/ by URL, so rewriting the shipped
              // folder in place scored the shipped files again (first try: real images "+0 points" on keyframes)
              const cost: Array<{ what: string; canvas: number | null; page: number; skipped?: string }> = [];
              const budget = ownCostBudget(opts.ownAssetsCostBudget);
              const costStart = Date.now();
              let slowest = 0;
              for (const [i, v0] of ownCostVariants.entries()) {
                const spent = Date.now() - costStart;
                if (!costFits(spent, slowest, budget)) {
                  cost.push({ what: v0.what, canvas: null, page: 0, skipped: `over the ${budget} s budget: --own-assets-cost-budget` });
                  continue;
                }
                const vStart = Date.now();
                const dir = `public/rebuild-cost-${i}`;
                const built = v0.build();
                const v = { what: v0.note ? `${v0.what}; ${v0.note(built)}` : v0.what, files: built };
                await put(`${dir}/pipeline.json`, v.files.pipeline);
                for (const [n, src] of Object.entries(v.files.shaders)) await put(`${dir}/${n}`, src);
                await put(`${dir}/data.bin`, Buffer.from(v.files.data.buffer, v.files.data.byteOffset, v.files.data.byteLength));
                const sv = await render({ ...params, program: '__rebuild', rebuildBase: `../${dir}/` });
                const cv = await compareCanvas(cmp, original, lastPng, canvasBox, textBoxes, vp, canvasRef);
                cost.push({ what: v.what, canvas: cv?.score ?? null, page: sv });
                slowest = Math.max(slowest, Date.now() - vStart);
                // never shipped: the kit keeps only the real --own-assets rebuild
                await rm(join(out, dir), { recursive: true, force: true }).catch(() => {});
                // and out of the kit's file list (Round 38 left 120 entries that were not on disk)
                for (let j = files.length - 1; j >= 0; j--) if (files[j].startsWith(`${dir}/`)) files.splice(j, 1);
              }
              replay.rebuild.ownCost = cost;
              const line = ownCostLine(cB?.score ?? null, cost);
              say(line);
              const advice = gridAdvice(cB?.score ?? null, cost, standInGrid ?? PROXY_GRID);
              if (advice) say(advice);
              // Round 71: the advised grid is stored for this page; later runs ship it without the flag
              const pick = gridPick(cB?.score ?? null, cost);
              if (pick && cache && pick.grid !== (standInGrid ?? PROXY_GRID))
                await cache
                  .put(
                    'grid',
                    gridKey(url, vp, opts.section ?? null),
                    { made: new Date().toISOString() },
                    {
                      'grid.json': JSON.stringify({ ...pick, made: new Date().toISOString().slice(0, 10) }),
                    },
                  )
                  .catch(() => {});
              currentTimings()?.note(line);
              ownCostVariants = [];
            }
            // how close (b) comes to (a), pixel structure only: what the three.js translation itself loses
            const agree = await compareCanvas(cmp, replayPng, rebuildPng, canvasBox, textBoxes, vp);
            replay.rebuild.vsReplay = agree?.score ?? null;
            say(
              `(b) editable rebuild (three.js from the render graph): canvas ${cB ? pct(cB.score) : 'n/a'}, page ${pct(sB)}; against (a) itself: ${replay.rebuild.vsReplay != null ? pct(replay.rebuild.vsReplay) : 'n/a'}`,
            );
            // a rebuild that never ran scores like a bad one: say why, so a low number is not read as a bad translation
            if (lastErr) say(`(b) did not run, so its score says nothing about the rebuild: ${rebuildErrorText(lastErr)}`);
            await put('preview/rebuild.png', Buffer.from(rebuildPng.slice(rebuildPng.indexOf(',') + 1), 'base64'));
            // Round 75: the kit's own still, for KitErrorBoundary's fallback (a scene that fails shows this instead of a blank hole)
            await put('public/rebuild/poster.png', Buffer.from(rebuildPng.slice(rebuildPng.indexOf(',') + 1), 'base64'));
            await put(
              'preview/side-by-side-rebuild.png',
              await sideBySide(cmp, original, rebuildPng, [
                `original (${url})`,
                `(b) editable rebuild, three.js from the render graph: page ${pct(sB)}, canvas ${cB ? pct(cB.score) : 'n/a'}`,
              ]),
            );
            await put('rebuild.md', rebuildMd(rebuildDoc.pipeline, rebuildDoc.stats, { canvas: cB?.score ?? null, page: sB }, Boolean(opts.ownAssets)));
          }
          // the project runs the editable rebuild when it beats DEA's own start; the capture replay only when the rebuild
          // could not and the recorded bytes may ship
          const beats = (x: CanvasScore | null) => Boolean(x && (!canvasStart || x.score > canvasStart.score + 0.005));
          if (replay.rebuild && beats(cB)) {
            replayKept = true;
            replay.rebuild.kept = true;
            params = { ...params, program: '__rebuild' };
            best = sB;
            say(`keeping the editable rebuild: canvas ${pct((cB as CanvasScore).score)} (DEA's start: ${canvasStart ? pct(canvasStart.score) : 'n/a'})`);
          } else if (!opts.ownAssets && beats(cR)) {
            replayKept = true;
            replay.kept = true;
            params = { ...params, program: '__replay' };
            best = sR;
            say(`keeping the capture replay (the editable rebuild scored lower): canvas ${pct((cR as CanvasScore).score)}`);
          } else say(`neither the rebuild nor the replay beat the start on the canvas; keeping the shader rebuild`);
        }
        // analysis first: DEA's own facts as candidates (the screen's mean colour, other palette colours, each shader, opacity)
        doneRR();
        const doneSweep = mark('parameter sweep (+ stand-in search)', doneScore);
        const meanOriginal = (await compareImages(cmp, original, original)).meanA;
        const palette = Object.values(design?.tokens?.color ?? {}).map((v) => String((v as { $value?: string }).$value));
        const candidates: Array<[string, Array<string | number>]> = [
          ['background', [meanOriginal, ...palette]],
          ['program', ['', ...(passes.length ? ['__pipeline'] : []), ...mods.map((m) => m.name)]],
          ['opacity', [0.6, 0.3]],
          ['text', palette],
        ];
        let skipped = 0;
        for (const [k, vals] of quick || costOnly ? [] : candidates.filter(([k]) => !replayKept || (k !== 'program' && k !== 'opacity'))) {
          // a knob whose first two values change nothing on screen (the background under an opaque full-screen canvas)
          // is not swept further
          let unseen = 0;
          for (const [vi, v] of vals.entries()) {
            if (params[k] === v) continue;
            const s = await render({ ...params, [k]: v });
            if (Math.abs(s - best) < 0.0003) unseen++;
            if (s > best + 0.002) {
              best = s;
              params = { ...params, [k]: v };
            }
            if (unseen >= 2 && unseen === vi + 1 - (vals.slice(0, vi + 1).includes(params[k] as never) ? 1 : 0)) {
              skipped += vals.length - vi - 1;
              break;
            }
          }
        }
        if (skipped) currentTimings()?.note(`sweep: ${skipped} renders skipped (knobs that changed nothing on screen)`);
        // a technique stand-in where the site runs a system DEA does not rebuild (a GPGPU particle simulation): try it,
        // keep it only when the diff improves
        if (!quick && !costOnly && !replayKept && techniques.some((t) => t.id === 'gpgpu' || t.id === 'points')) {
          await put('standins/particles.js', particlesStandin());
          const light = [...palette].sort((a, b) => lum(b) - lum(a))[0] ?? '#ffffff';
          let tp: Params = { ...params, standin: 'particles', spread: 0.8, standinX: 0, standinY: 0, standinColor: light };
          let sBest = await render(tp);
          for (const [k, vals] of [
            ['spread', [0.5, 1.2, 1.7]],
            ['standinX', [-0.7, -0.35, 0.35, 0.7]],
            ['standinY', [-0.35, 0.35]],
          ] as Array<[string, number[]]>)
            for (const v of vals) {
              const s2 = await render({ ...tp, [k]: v });
              if (s2 > sBest + 0.002) {
                sBest = s2;
                tp = { ...tp, [k]: v };
              }
            }
          if (sBest > best + 0.002) {
            best = sBest;
            params = tp;
            standin = { kind: 'particles', spread: Number(tp.spread), x: Number(tp.standinX), y: Number(tp.standinY), color: String(tp.standinColor) };
            say(`a particle stand-in (≈, not the site's code) raised the match to ${Math.round(best * 1000) / 10}%`);
          }
        }
        const afterAnalysis = best;
        say(`rebuild is ${Math.round(best * 1000) / 10}% similar to the original first screen`);
        // research when still off
        const host = new URL(url).hostname;
        // with the site's own text layout in place, only the backdrop is left to look up
        const knobs: Knob[] = [
          { name: 'background', kind: 'color', near: /background|bg|dark|theme/i },
          ...(layout ? [] : [{ name: 'text', kind: 'color', near: /text|foreground|font colou?r|ink/i } as Knob, { name: 'font', kind: 'font' } as Knob]),
        ];
        doneSweep();
        const providers = opts.providers ?? providersFromEnv();
        const doneResearch = mark('research loop', doneScore);
        const research = await researchLoop({
          params,
          render,
          knobs,
          providers,
          rounds: quick || costOnly ? 0 : (opts.rounds ?? 3),
          target: 0.92,
          onStep: say,
          relevant: (f) => {
            const hay = `${f.url} ${f.title} ${f.snippet}`.toLowerCase();
            const name = title
              .split(/[—|–-]/)[0]
              .trim()
              .toLowerCase();
            return hay.includes(host.replace(/^www\./, '')) || (name.length > 3 && hay.includes(name));
          },
          queries: (_p, round) =>
            [
              [`"${host}" background color hex`, `${title} brand colors`],
              [`${host} css font-family`, `${title} website design colors fonts`],
              [`${mods[0]?.name ?? 'webgl'} three.js shader background color`, `${host} design system`],
            ][round - 1] ?? [],
        });
        doneResearch();
        citations.push(...research.citations);
        params = research.params;
        const final = research.best;
        await render(params);
        if (replayKept) {
          const pf = projectFiles(target, {
            mods,
            title,
            site: url,
            threeVersion,
            hasMotion,
            heading,
            layout,
            preloader,
            replay: params.program === '__replay',
            rebuild: params.program === '__rebuild',
            bothViews: params.program === '__rebuild' && Boolean(replay) && !opts.ownAssets,
            ...(target === 'next' ? { architecture: await architectureForKit() } : {}),
          });
          for (const f of Object.keys(pf)) await put(f, pf[f]);
        }
        if (standin) {
          const pf = projectFiles(target, {
            mods,
            title,
            site: url,
            threeVersion,
            hasMotion,
            heading,
            layout,
            standin,
            preloader,
            ...(target === 'next' ? { architecture: await architectureForKit() } : {}),
          });
          for (const f of Object.keys(pf)) await put(f, pf[f]);
        } else if (files.includes('standins/particles.js')) {
          await rm(join(out, 'standins'), { recursive: true, force: true });
          files.splice(files.indexOf('standins/particles.js'), 1);
        }
        const canvasFinal = await compareCanvas(cmp, original, lastPng, canvasBox, textBoxes, vp, canvasRef);
        await put('preview/final.png', Buffer.from(lastPng.slice(lastPng.indexOf(',') + 1), 'base64'));
        await put(
          'preview/side-by-side.png',
          await sideBySide(cmp, original, lastPng, [
            `original (${url})`,
            `${params.program === '__rebuild' ? '(b) editable rebuild' : params.program === '__replay' ? '(a) capture replay' : 'DEA rebuild'}: page ${pct(final)}, canvas ${canvasFinal ? pct(canvasFinal.score) : 'n/a'}`,
          ]),
        );
        // Round 63: the tuning a later --own-assets-cost-only run of this page reuses. --quick runs store it too (every full pass
        // in the PC loop runs with --quick, so a !quick guard stored nothing). Fix 2: the text layout carries the whole gain (lusion.co: settings alone +0; settings and layout 95.0 -> 99.4, because the
        // layout's canvas rect also places the canvas), so a run without one (--reference records nothing) never replaces one with
        // it, and a --quick run never replaces a full sweep of the same kind
        if (!costOnly && cache) {
          const tk = tuningKey(url, vp, opts.section ?? null);
          const prev = await readTuning(cache, tk);
          if (!prev || tuningRank(!!layout, quick) >= tuningRank(!!prev.layout, prev.quick))
            await cache.put('tuning', tk, { made: new Date().toISOString() }, { 'tuning.json': JSON.stringify({ params, layout, quick }) }).catch(() => {});
        }
        diff = {
          start,
          afterAnalysis,
          final,
          params,
          research,
          error: renderError,
          parts: lastCmp ?? undefined,
          referenceAtMs: ref.atMs,
          referenceLoader: ref.loader,
          ...(ref.flat ? { referenceFlat: true } : {}),
          ...(ref.env ? { referenceEnv: ref.env } : {}),
          canvas: { start: canvasStart, final: canvasFinal },
        };
        // per-stop score of the whole page: the kit scrolled to each stop the original was read at, against the original's screenshot there
        if (layout?.page && fullPage?.shots.length && !budgetSkip('per-stop page score')) {
          const doneP = mark('score the page at each scroll stop', doneScore);
          try {
            say(`scoring the kit at each of the ${fullPage.layer.stops.length} scroll stops`);
            const shipsCanvas = params.program === '__replay' || params.program === '__rebuild';
            const views = [...(shipsCanvas ? [] : ['']), ...(replay && recDoc ? ['__replay'] : []), ...(replay?.rebuild && rebuildDoc ? ['__rebuild'] : [])];
            pageStops = await scorePageStops(browser as Browser, server.url, views, fullPage.layer.stops, fullPage.shots, vp, cmp, params, compareImages);
            const labels = fullPage.layer.stops.map((s) => `${s.y}px`);
            // only stops the kit was scored at can stand in the sheet (a view that draws a canvas scores an even sample)
            const scoredAt = [...Array(fullPage.layer.stops.length).keys()].filter((i) =>
              Object.values(pageStops?.stops[i]?.scores ?? {}).some((x) => typeof x === 'number'),
            );
            const universe = scoredAt.length ? scoredAt : [...Array(fullPage.layer.stops.length).keys()];
            const n = universe.length;
            const worst = universe
              .map((i) => ({ i, v: Math.min(...Object.values(pageStops?.stops[i]?.scores ?? {}).filter((x): x is number => typeof x === 'number'), 1) }))
              .sort((a, b) => a.v - b.v)
              .slice(0, 2)
              .map((x) => x.i);
            // at most 8 columns: the first and last stops, the two the kit gets worst, and an even spread for the rest
            const cols =
              n <= 8
                ? universe
                : (() => {
                    const pick = new Set([universe[0] as number, universe[n - 1] as number, ...worst]);
                    for (const k of [...Array(8).keys()]) if (pick.size < 8) pick.add(universe[Math.round((k * (n - 1)) / 7)] as number);
                    return [...pick].sort((a, b) => a - b);
                  })();
            const rowsP = [
              { label: 'original', frames: fullPage.shots },
              ...views.map((v) => ({
                label: v === '__replay' ? 'replay' : v === '__rebuild' ? 'rebuild' : 'kit',
                frames: pageStops?.kitShots[v || 'kit'] ?? [],
              })),
            ];
            await put('preview/page-stops.jpg', await stopsSheet(cmp, rowsP, labels, cols));
            await put(
              'page-stops.json',
              `${JSON.stringify({ stops: pageStops.stops, mean: pageStops.mean, page: { stops: fullPage.layer.stops, extent: fullPage.layer.extent, documentHeight: fullPage.layer.documentHeight, counts: fullPage.layer.counts, limits: fullPage.layer.limits, mechanism: fullPage.layer.mechanism, ratio: fullPage.layer.ratio } }, null, 2)}\n`,
            );
            say(
              `page at each stop (similarity to the original, mean): ${Object.entries(pageStops.mean)
                .map(([k, v]) => `${k === 'kit' ? 'kit' : k.replace('__', '')} ${v != null ? pct(v) : 'n/a'}`)
                .join(', ')}`,
            );
          } catch (e) {
            say(`per-stop score failed: ${(e as Error).message.split('\n')[0]}`);
          } finally {
            doneP();
          }
        }
        // live interaction: the same scripted pointer and scroll on the kit (replay and rebuild, running live) as on the site
        if (!quick && !costOnly && replay && 'interaction' in ref && ref.interaction?.length && !budgetSkip('interaction check')) {
          const doneI = mark('interaction check (scripted pointer + scroll, site vs kit)', doneScore);
          try {
            say('interaction check: the same pointer and scroll script on the kit, running live');
            const siteFrames = ref.interaction;
            // the site's script had a drag step when its page listens for a press (one more frame than the base script)
            setDragStep(siteFrames.length > 4);
            const siteState = 'interactionState' in ref ? (ref.interactionState ?? null) : null;
            const rows: Array<{ label: string; frames: Buffer[] }> = [{ label: 'original', frames: siteFrames }];
            const { program: _p, ...rest } = params;
            const res: InteractionResult = {
              script: INTERACTION_SCRIPT.map((x) => ({ name: x.name, does: x.does })),
              replay: null,
              rebuild: null,
              inputs: [],
              unexplained: probeReport?.unexplained ?? [],
              phase: 'phase' in ref ? (ref.phase ?? null) : null,
            };
            for (const prog of ['__replay', '__rebuild'] as const) {
              if (prog === '__rebuild' && !replay.rebuild) continue;
              // is the live picture steady? 8 consecutive frames, held (the kit's default) and alternating (the old way)
              let steady = await kitSteadiness(browser, server.url, prog, vp).catch(() => null);
              let heldLast = false;
              if (prog === '__replay' && steady?.shaking && recDoc) {
                // the two recorded frames differ in more than uniforms (lusion.co places instances from simulation state):
                // play the last recorded frame alone and check again
                recDoc.hold = 'last';
                await put('public/replay/capture.json', JSON.stringify(recDoc));
                const again = await kitSteadiness(browser, server.url, prog, vp).catch(() => null);
                if (again && !again.shaking) {
                  steady = again;
                  heldLast = true;
                  say('the replay flipped between its two recorded frames even with held uniforms: it now plays the last recorded frame alone (steady)');
                } else {
                  recDoc.hold = undefined;
                  await put('public/replay/capture.json', JSON.stringify(recDoc));
                }
              }
              const alternating = await kitSteadiness(browser, server.url, prog, vp, { steady: false }).catch(() => null);
              const k = await kitInteraction(browser, server.url, prog, vp, rest);
              const steps = await scoreInteraction(cmp, siteFrames, k.frames);
              if (siteState) (res.stateDiff ??= {})[prog === '__replay' ? 'replay' : 'rebuild'] = diffStates(siteState, k.states);
              res[prog === '__replay' ? 'replay' : 'rebuild'] = {
                steps,
                response: meanResponse(steps),
                steady,
                alternating,
                ...(heldLast ? { heldLast } : {}),
                ...(k.error ? { error: k.error } : {}),
              };
              rows.push({ label: prog === '__replay' ? '(a) replay' : '(b) rebuild', frames: k.frames });
            }
            const siteSteps = (res.rebuild ?? res.replay)?.steps ?? null;
            res.inputs = classifyInputs(replay.inputs ?? [], probeReport, replay.clocks ?? 0, siteSteps, tapeDriven);
            await put('preview/interaction.jpg', await framesStrip(cmp, rows));
            if (siteState) res.siteState = siteState;
            await put('interaction.json', JSON.stringify(res, null, 2));
            interaction = res;
            const fmt = (x: { response: number | null } | null) => (x?.response != null ? pct(x.response) : 'n/a');
            say(`interaction (where the picture changed after each move, site vs kit): replay ${fmt(res.replay)}, rebuild ${fmt(res.rebuild)}`);
          } catch (e) {
            say(`interaction check failed: ${(e as Error).message.split('\n')[0]}`);
          } finally {
            doneI();
          }
        }

        // ---------- the frame-by-frame self-check, and the one rebuild it can trigger (Round 67)
        let frameCheck: FrameCheckReport | null = null;
        let rebuildDecision: RebuildDecision | null = null;
        let framesAfter: FrameCheckReport | null = null;
        if (opts.selfCheck !== false) {
          const doneSelf = mark('frame check (every frame, then one rebuild if a frame or an asset came back broken)', doneScore);
          try {
            frameCheck = checkFrames(await timed('frame check', () => frameStats(cmp, renderedFrames)));
            const bad = frameCheck.findings.filter((f) => f.severity === 'error');
            say(
              `frame check: ${frameCheck.checked} frame(s), ${frameCheck.good} with a picture${frameCheck.blank ? `, ${frameCheck.blank} blank` : ''}${frameCheck.stuck ? `, ${frameCheck.stuck} stuck` : ''}${frameCheck.failed ? `, ${frameCheck.failed} failed` : ''}${
                bad.length
                  ? `: ${bad
                      .slice(0, 3)
                      .map((f) => `${f.name} (${f.code})`)
                      .join(', ')}`
                  : ''
              }`,
            );
            for (const f of frameCheck.findings.slice(0, 6)) say(`  frame ${f.name}: ${f.code}: ${f.detail}`);
            rebuildDecision = shouldRebuild({ recovery, frames: frameCheck, quick });
            if (rebuildDecision.rebuild && replay?.rebuild) {
              say(`building the kit once more: ${rebuildDecision.reasons.join('; ')}`);
              const t1 = Date.now();
              const again = await render({ ...params, program: '__rebuild' });
              const cAgain = await compareCanvas(cmp, original, lastPng, canvasBox, textBoxes, vp, canvasRef);
              replay.rebuild.page = again;
              replay.rebuild.canvas = cAgain?.score ?? replay.rebuild.canvas;
              await put('preview/rebuild.png', Buffer.from(lastPng.slice(lastPng.indexOf(',') + 1), 'base64'));
              framesAfter = checkFrames(await frameStats(cmp, renderedFrames.slice(-1)));
              say(
                `second build scored: page ${pct(again)}, canvas ${cAgain ? pct(cAgain.score) : 'n/a'}${framesAfter.ok ? '; its frame is a picture' : `; still ${framesAfter.findings.filter((f) => f.severity === 'error').length} frame problem(s)`} (${Math.round((Date.now() - t1) / 1000)} s)`,
              );
            } else if (rebuildDecision.rebuild) {
              say(`no editable rebuild to run again: ${rebuildDecision.reasons.join('; ')}`);
              rebuildDecision = { ...rebuildDecision, rebuild: false };
            }
          } catch (e) {
            say(`frame check skipped: ${String((e as Error).message).split('\n')[0]}`);
          } finally {
            doneSelf();
          }
          // ---------- Round 74: the playback check — over time, does the kit move like the site? --------------------------
          // The self-check above looks at each frame on its own: one still screenshot per state. This one takes a sequence
          // from each side and asks the question a still cannot answer — whether the kit keeps moving the way the site does
          // (a rebuild that is right at rest and frozen at play is the failure this catches).
          let playback: PlaybackReport | null = null;
          if ((opts.playback || !quick) && !costOnly && !opts.reference && !budgetSkip('playback check') && server) {
            const donePlayback = mark('playback check (site and kit, frame by frame)', doneScore);
            try {
              const program = replay?.rebuild ? '__rebuild' : '__replay';
              const capture = { frames: 6, intervalMs: 350, settleMs: 3000 };
              say(`playback check: ${capture.frames} frames of the site, then of the kit (${program === '__rebuild' ? 'editable rebuild' : 'capture replay'})`);
              const sitePngs = await captureSiteFrames(browser as Browser, url, vp, capture);
              const kitPngs = await captureKitFrames(browser as Browser, server.url, program, vp, capture);
              const siteFrames = decodeFrames(sitePngs);
              const kitFrames = decodeFrames(kitPngs);
              for (const s of [...siteFrames.skipped, ...kitFrames.skipped]) say(`  playback frame not read: ${s}`);
              if (siteFrames.frames.length && kitFrames.frames.length) {
                playback = scorePlayback(siteFrames.frames, kitFrames.frames);
                await put('motion.json', `${JSON.stringify({ program, ...playback }, null, 2)}\n`);
                await put(
                  'motion.md',
                  renderPlaybackMd(playback, { site: `site (${url})`, kit: program === '__rebuild' ? 'editable rebuild' : 'capture replay' }),
                );
                files.push('motion.json', 'motion.md');
                say(playbackLine(playback));
                for (const note of playback.notes.slice(1, 3)) say(`  ${note}`);
              } else say('playback check: no frames came back from the site or the kit');
            } catch (e) {
              say(`playback check failed: ${(e as Error).message.split('\n')[0]}`);
            } finally {
              donePlayback();
            }
          }
          // ---------- P3: the same input script on both sides, on one fixed clock ----------------------------------
          // The playback check above compares two sequences taken on two clocks. This one puts both pages on the same
          // clock, freezes them, and plays the same idle / pointer / scroll script at the same fixed steps, scoring each
          // pair on a 16 x 16 grid. A held cell is one the site moved and the kit did not; the scoreboard keeps the three
          // modes' numbers beside the still-frame ones.
          if (opts.motionModes !== false && (opts.playback || !quick) && !costOnly && !opts.reference && !budgetSkip('motion modes') && server) {
            const doneModes = mark('motion modes (idle, pointer, scroll on one fixed clock)', doneScore);
            try {
              const program = replay?.rebuild ? '__rebuild' : '__replay';
              say(
                `motion modes: the same idle / pointer / scroll script on both sides, ${program === '__rebuild' ? 'editable rebuild' : 'capture replay'} on a shared fixed clock`,
              );
              motionModes = await compareModes(browser as Browser, {
                url,
                kitBase: server.url,
                program,
                viewport: vp,
                settleMs: quick ? 2000 : 3000,
                // Round 88 (Phase B): the site's CSS motion (named as unmeasured) and its measured scroll mechanism, so the
                // scroll mode is scored only when both sides were given the same scroll
                cssMotion: motion?.css ?? null,
                scroll: {
                  // Round 88: the site's own mechanism, measured twice: the scroll probe (a quick run, or a run with no page
                  // layer) and the whole-page read's wheel test (a full run). Neither is a guess about the page.
                  ...siteScrollMechanism(scrollProbe, layout?.page ?? null),
                  kitVirtual: Boolean(opts.virtualScroll),
                },
                onProgress: say,
              });
              await put('motion-modes.json', `${JSON.stringify(motionModes, null, 2)}\n`);
              await put('motion-modes.md', renderMotionModesMd(motionModes));
              files.push('motion-modes.json', 'motion-modes.md');
              say(motionModesLine(motionModes));
              if (motionModes.console.kit.length) say(`  the kit logged ${motionModes.console.kit.length} console error(s) while the scripts ran`);
              if (motionModes.console.site.length) say(`  the site logged ${motionModes.console.site.length} console error(s) while the scripts ran`);
            } catch (e) {
              say(`motion modes failed: ${(e as Error).message.split('\n')[0]}`);
            } finally {
              doneModes();
            }
          }
          if (frameCheck) {
            const report = {
              frames: renderedFrames.map(({ png: _png, ...f }) => f),
              check: frameCheck,
              decision: rebuildDecision,
              after: framesAfter,
              recovery: recovery
                ? {
                    checked: recovery.checked,
                    verified: recovery.verified,
                    fetched: recovery.fetched,
                    recovered: recovery.recovered,
                    unrecoverable: recovery.unrecoverable,
                  }
                : null,
              quick,
              motion: playback,
            };
            await put('self-check.json', `${JSON.stringify(report, null, 2)}\n`);
            await put('self-check.md', renderFrameCheckMd(frameCheck, rebuildDecision ?? undefined, playback));
            files.push('self-check.json', 'self-check.md');
          }
        }
      } finally {
        const stackHints = [
          ...(threeVersion ? [`three.js ${threeVersion}`] : []),
          ...(hasMotion ? ['GSAP / CSS Motion'] : []),
          ...(layout?.page?.wheelRatio ? ['Virtual / Smooth Scroll'] : []),
        ];
        const teardownHint = await loadTeardownOnce();
        if (opts.teardownDir && !teardownHint)
          say(
            `--teardown ${opts.teardownDir}: no classes.json found there; pass a \`dea code\` run, its code/teardown folder, or a teardown bundle folder (the passes are classified from their own evidence only)`,
          );
        const rawArch = analyzeArchitecture({
          site: url,
          stack: stackHints,
          passes,
          programs,
          mods,
          pageLayer: layout?.page ?? null,
          network: await readNetworkSummary(assetsDir),
          teardown: teardownHint,
          scroll: scrollProbe ?? null,
        });
        const owned = rawArch.postChain.filter((p) => p.owner).length;
        if (owned) {
          const who = [...new Set(rawArch.postChain.map((p) => p.owner).filter(Boolean))];
          say(`render graph: ${owned} of ${rawArch.postChain.length} pass(es) matched to the app class that owns them (${who.join(', ')})`);
        }
        const shaderLed = rawArch.postChain.filter((p) => p.shader).length;
        if (shaderLed) say(`render graph: ${shaderLed} of ${rawArch.postChain.length} pass(es) matched the teardown's GLSL by fingerprint`);
        say(
          `DOM-to-WebGL sync: ${rawArch.domSyncDetected ? 'yes' : 'no'}${rawArch.domSync.signals.length ? ` — ${rawArch.domSync.signals.slice(0, 3).join('; ')}` : ''}`,
        );
        for (const p of rawArch.postChain.filter((x) => x.owner).slice(0, 6))
          say(`  pass ${p.index + 1} ${p.target}: ${p.role} ← ${p.owner} (${p.reason ?? ''})`);
        const arch = !opts.noResearch && rawArch.techniques.length ? await researchArchitecture(rawArch, { maxTechniques: 2 }).catch(() => rawArch) : rawArch;
        await put('architecture.json', `${JSON.stringify(arch, null, 2)}\n`);
        await put('architecture.md', renderArchitectureMd(arch));
        // Phase C: the hero's passes, each with its evidence, and a three.js module for every pass whose owning class
        // translates in full. The passes that do not translate stay on the recorded tape and are named in report/hero.md.
        await runHero(arch.postChain);
        doneScore();
        currentTimings()?.note(`${renders} preview renders`);
        await cmp.close();
        await server.close();
      }
    }
  } finally {
    await releaseBrowser(browser);
  }

  // with --own-assets the capture replay was only a yardstick: its recorded bytes leave the kit
  if (opts.ownAssets && replay) {
    await rm(join(out, 'public', 'replay'), { recursive: true, force: true });
    await rm(join(out, 'replay'), { recursive: true, force: true });
    for (let i = files.length - 1; i >= 0; i--) if (/^(public\/)?replay\//.test(files[i])) files.splice(i, 1);
  }

  // Phase C, second entrance: a run whose preview block was skipped (a --quick run with --no-diff) has no pass map yet.
  // The hero's pass list needs only the pass map, not a rendered preview, so it is read here from the recording itself.
  if (!heroDone && passes.length) {
    const cheap = analyzeArchitecture({
      site: url,
      passes,
      programs,
      mods,
      pageLayer: layout?.page ?? null,
      teardown: await loadTeardownOnce(),
      scroll: scrollProbe ?? null,
    });
    await runHero(cheap.postChain).catch(() => {});
  }

  // Phase 4 (Round 92): the site's DOM, CSS, routes, content and fonts as a real codebase (`site/`), from what the design run
  // measured and the fonts the assets stage kept. The report is written either way; the files only with --site-code, which is
  // how the other code stages are asked for.
  //
  // Round 94: the stage's exact inputs are saved (`kit/codegen-inputs.json`) and the stage runs through the content-hash cache,
  // so the same evidence under the same generator is served from the cache instead of being emitted again — and `dea generate`
  // can write this codebase later from the run folder alone, with no browser and no capture.
  const codegenFiles: Record<string, string> = {};
  {
    const heroJsonText = await readFile(join(out, 'public/rebuild/hero.json'), 'utf8').catch(() => null);
    const heroJson = heroJsonText ? (JSON.parse(heroJsonText) as { schema?: string }) : null;
    const layerCode = await readFile(join(out, 'public/rebuild/hero/singletons.js'), 'utf8').catch(() => null);
    const swapPath = opts.swapFont ?? null;
    // Round 97: the local bytes this run kept (its textures) — the site's shader modules name them by path
    const localAssets = await localAssetPaths(out);
    const swapFont: FontFile | null = swapPath
      ? { family: basename(swapPath).replace(/\.[^.]+$/, ''), weight: '400', style: 'normal', file: `public/fonts/${basename(swapPath)}`, source: swapPath }
      : null;
    const inputs = {
      site: url,
      target,
      design: relative(out, designDir),
      rebuild: 'public/rebuild',
      stack: 'kit/stack.json',
      fonts: siteFontFiles,
      swapFont,
      shaderModules: mods.map((m) => ({ file: m.file, name: m.name, fullscreen: m.fullscreen, points: m.points, code: m.code })),
      hero: { manifest: heroJson ? 'public/rebuild/hero.json' : null, layer: layerCode ? 'public/rebuild/hero/singletons.js' : null },
    };
    await writeCodegenInputs(out, inputs).catch(() => {});
    const site = await runCodegenStage({
      stage: 'site',
      fingerprint: await siteFingerprint({ ...inputs, schema: 'dea.codegen-inputs/1' }, designDir, { manifest: heroJsonText, layer: layerCode }, localAssets),
      cache,
      produce: async () => {
        const s = await siteCodegen({
          site: url,
          designDir,
          fonts: siteFontFiles,
          swapFont,
          hero: { manifest: heroJson as never, layerModule: layerCode },
          shaderModules: inputs.shaderModules,
          localAssets,
          assetRoot: out,
          target,
        }).catch((e) => {
          say(
            `site: skipped (${String((e as Error)?.message ?? e)
              .split('\n')[0]
              .slice(0, 120)})`,
          );
          return null;
        });
        return s ? { files: s.files, report: s.report, line: s.line, assets: s.assets } : null;
      },
    });
    if (site) {
      Object.assign(codegenFiles, site.files);
      await put('report/site.md', site.report);
      if (opts.siteCode) {
        for (const [f, code] of Object.entries(site.files)) await put(f, code);
        // Round 96: the font files the site's @font-face rules point at are bytes, not text, and stay bytes — copied into
        // site/public/fonts/ so a served build finds them instead of answering 404 for every face
        const carried = await copySiteAssets(join(out, 'site'), site.assets ?? [], out);
        say(
          `site code: ${Object.keys(site.files).length} file(s) under site/ — ${site.line}${site.reused ? ' (from the codegen cache)' : ''}${carried.copied.length ? `; ${carried.copied.length} font file(s) copied byte for byte` : ''}`,
        );
        for (const path of carried.missing) say(`  site gap: file ${path} was not in the run, so the path the codebase names for it 404s`);
      } else say(site.line);
      const gaps = (site as { plan?: { gaps?: string[] } }).plan?.gaps ?? [];
      for (const g of gaps.slice(0, 4)) say(`  site gap: ${g}`);
    }
  }

  // Phase 5 (Round 93): the custom-engine plugin. A site that renders with its own WebGL2 engine (Buttermax) is ported to
  // three.js — the site's own shaders, render targets, pass graph, repeats and ping-pong loops — because the engine is not on
  // npm and v5 3.7 asks for the closest honest equivalent, labelled port:. The report is written every run; the modules are
  // written with --site-code, like the other code stages. Round 94 runs it through the same content-hash cache.
  {
    const stackText = await readFile(join(out, 'kit/stack.json'), 'utf8').catch(() => null);
    const stackDoc = stackText ? (JSON.parse(stackText) as StackDoc) : null;
    const rebuildDir = join(out, 'public/rebuild');
    const engine = await runCodegenStage({
      stage: 'engine',
      fingerprint: await engineFingerprint(rebuildDir, stackText, opts.engine ?? null),
      cache,
      produce: async () => {
        const e = await engineCodegen({
          site: url,
          rebuildDir,
          stack: stackDoc,
          only: opts.engine ?? null,
        }).catch((err) => {
          say(
            `engine: skipped (${String((err as Error)?.message ?? err)
              .split('\n')[0]
              .slice(0, 120)})`,
          );
          return null;
        });
        return e ? { files: e.files, report: e.report, line: e.line } : null;
      },
    });
    if (engine) {
      Object.assign(codegenFiles, engine.files);
      await put('report/engine.md', engine.report);
      if (Object.keys(engine.files).length && opts.siteCode) {
        for (const [f, code] of Object.entries(engine.files)) await put(f, code);
        say(`engine code: ${Object.keys(engine.files).length} file(s) under site/ — ${engine.line}${engine.reused ? ' (from the codegen cache)' : ''}`);
      } else say(engine.line);
    }
  }

  // Phase 6 (Round 94): L4 — v5 2.3's quality checks over the codebase the two stages just wrote. The gate is measured, not
  // promised: a rule with a finding fails the level, and the two rules that are commands read `skipped` here because this
  // process does not run them (CI's `pnpm typecheck` / `pnpm lint` do, and `dea verify --tools` runs them over the folder).
  if (Object.keys(codegenFiles).length) {
    const l4 = checkL4(codegenFiles, { maxLines: opts.l4MaxLines });
    await put('report/l4.md', renderL4Md(l4));
    await put('l4.json', `${JSON.stringify(l4, null, 2)}\n`);
    say(l4Line(l4));
    for (const r of l4.rules.filter((x) => x.status === 'fail').slice(0, 3))
      for (const f of r.findings.slice(0, 3)) say(`  l4 ${r.rule}: ${f.file}${f.line ? `:${f.line}` : ''} — ${f.message}`);
  }

  // 5. techniques behind it, researched in free sources (cited; values and pointers only, no code copied)
  const providersT = opts.providers ?? providersFromEnv();
  if (techniques.length && providersT.length && !opts.noResearch && !quick && !costOnly && !budgetSkip('technique research')) {
    say(`researching ${techniques.length} technique(s) seen in the pipeline`);
    techniques = await timed('technique research', () => researchTechniques(techniques, providersT, { onStep: say }));
  }

  // 6. does the project build?
  let build: BuildCheck | null = null;
  if (opts.verifyBuild && !quick && !costOnly && !budgetSkip('build check')) {
    if (target === 'framer') build = { ok: true, skipped: 'Framer components build inside Framer', ms: 0, log: '' };
    else {
      say('checking the project builds (npm install, npm run build)');
      build = await timed('verify build (npm install + build)', () => verifyBuild(out));
      say(build.ok ? `npm run build passed in ${Math.round(build.ms / 1000)} s` : `npm run build failed (${build.step})`);
    }
  }

  // 7. README + extract.md + dea-kit.json
  const doneWrite = mark('write the kit and report');
  const extractedAt = new Date().toISOString();
  const gaps = extractGaps({
    url,
    mods,
    diff,
    build,
    hasMotion,
    trace,
    passes: passes.length,
    referenceLoader: diff?.referenceLoader ?? false,
    replay,
    replayError,
  });
  const mdBase = renderExtractMd({
    url,
    target,
    files,
    mods,
    diff,
    citations,
    design: designDir,
    motion: motionDir,
    assets: assetsDir,
    trace: traceDir,
    ownAssets: Boolean(opts.ownAssets),
    quick,
    reused: cache?.stats.reused ?? [],
    section: opts.section,
    hasMotion,
    techniques,
    build,
    gaps,
    extractedAt,
    replay,
    replayError,
    ufx: (kitArchitecture as { domSync: { detected: boolean; quads: number; signals: string[] } } | null)?.domSync ?? null,
    motionModes,
    hover: (layout as HeroLayout | null)?.hover ?? null,
    hero: heroLine,
  });
  const mdI = interaction ? `${mdBase.trimEnd()}\n\n${interactionMd(interaction)}\n` : mdBase;
  const md = (layout as HeroLayout | null)?.page
    ? `${mdI.trimEnd()}\n\n${pageStopsMd((layout as HeroLayout).page as NonNullable<HeroLayout['page']>, pageStops)}`
    : mdI;
  // the evidence ledger: the same facts as data (label, measurement, coverage, limits, next probe), for agents and for the MCP
  const layoutPage = (layout as HeroLayout | null)?.page ?? null;
  const ledger = await buildLedger({
    url,
    runId: w.id,
    quick,
    ownAssets: Boolean(opts.ownAssets),
    machine: `${platform()} · ${cpus().length} CPUs · ${Math.round(totalmem() / 1e9)} GB`,
    diff: diff
      ? { start: diff.start, final: diff.final, referenceLoader: diff.referenceLoader, referenceFlat: diff.referenceFlat, referenceAtMs: diff.referenceAtMs }
      : null,
    replay,
    interaction,
    phase: interaction?.phase
      ? {
          aligned: interaction.phase.aligned,
          refDiff: interaction.phase.refDiff,
          bestDiff: interaction.phase.bestDiff,
          waitedMs: interaction.phase.waitedMs,
          note: interaction.phase.note,
          stable: interaction.phase.settle.stable,
          timeDriven: interaction.phase.settle.timeDriven,
        }
      : null,
    pageStops: pageStops
      ? {
          views: pageStops.mean,
          stops: pageStops.stops,
          extent: layoutPage?.extent ?? 0,
          documentHeight: layoutPage?.documentHeight ?? 0,
          elements: layoutPage ? layoutPage.boxes.length + layoutPage.shapes.length + layoutPage.graphics.length : 0,
          counts: layoutPage?.counts ?? { static: 0, fixed: 0, moving: 0 },
          limits: layoutPage?.limits ?? [],
          mechanism: layoutPage?.mechanism ?? 'native',
        }
      : null,
    build,
    gaps,
    map: replay?.map ?? domMapInfo,
    boot: replay?.boot ?? null,
    hashFiles: files.filter((f) => !/\.(woff2?|ttf|otf|jpe?g|png|webp)$/i.test(f)).map((rel) => ({ rel, abs: join(out, rel) })),
  });
  const kit: KitManifest = {
    url,
    extractedAt,
    target,
    title,
    score: diff?.final ?? null,
    canvasScore: diff?.canvas?.final?.score ?? null,
    shaders: mods.map((m) => ({
      name: m.name,
      uniforms: m.uniforms.map((u) => u.name),
      drivers: Object.fromEntries(m.uniforms.filter((u) => u.driver).map((u) => [u.name, (u.driver as Driver).kind])),
    })),
    eases: easesOf(tree),
    colors: Object.values(design?.tokens?.color ?? {}).map((v) => String((v as { $value?: string }).$value)),
    fonts: Object.values(design?.tokens?.fontFamily ?? {}).map((v) => String((v as { $value?: string }).$value)),
    techniques: techniques.map((t) => t.name),
    ownAssets: Boolean(opts.ownAssets),
    provenance: `Extracted from ${url} on ${extractedAt.slice(0, 10)} by DEA. Third-party code, shaders, fonts and assets belong to their owners.`,
  };
  await put('dea-kit.json', `${JSON.stringify(kit, null, 2)}\n`);
  await put('README.md', md);
  await put('evidence.json', `${JSON.stringify(ledger, null, 2)}\n`);
  await put('evidence.md', renderLedgerMd(ledger));
  await w.text('extract.md', md, 'extractMd');
  await w.json(
    'extract.json',
    {
      url,
      target,
      extractedAt,
      files,
      shaders: mods.map((m) => ({ name: m.name, file: m.file, fullscreen: m.fullscreen, uniforms: m.uniforms, textures: m.textures })),
      diff,
      // the two WebGL results scored on their own, for dea scoreboard: (a) the capture replay, (b) the editable rebuild
      replay: replay
        ? {
            canvas: replay.canvas,
            page: replay.page,
            kept: replay.kept,
            rebuild: replay.rebuild
              ? {
                  canvas: replay.rebuild.canvas,
                  page: replay.rebuild.page,
                  vsReplay: replay.rebuild.vsReplay ?? null,
                  kept: replay.rebuild.kept,
                  stats: replay.rebuild.stats,
                  ...(replay.rebuild.ownCost?.length ? { ownCost: replay.rebuild.ownCost } : {}),
                  // Round 68: Round 67 computed this and never wrote it (the projection lists fields one by one)
                  ...(replay.rebuild.ramps ? { ramps: replay.rebuild.ramps } : {}),
                  ...(replay.rebuild.matrixTape ? { matrixTape: replay.rebuild.matrixTape } : {}),
                  ...(replay.rebuild.perDraw ? { perDraw: replay.rebuild.perDraw } : {}),
                  ...(replay.rebuild.textAtlases ? { textAtlases: replay.rebuild.textAtlases } : {}),
                }
              : null,
            // P3: the three-mode motion scores (idle, pointer, scroll) on a 16 x 16 grid, read by dea scoreboard
            ...(motionModes
              ? {
                  motionModes: {
                    grid: motionModes.grid,
                    clock: motionModes.clock,
                    kit: motionModes.kit,
                    modes: modeScores(motionModes),
                    // Round 88: a mode that was not a comparison is named here, so a missing mode is never read as a zero
                    ...(motionModes.modes.some((m) => m.scored === false)
                      ? { notComparable: motionModes.modes.filter((m) => m.scored === false).map((m) => ({ mode: m.mode, reason: m.notComparable ?? null })) }
                      : {}),
                    consoleErrors: { site: motionModes.console.site.length, kit: motionModes.console.kit.length },
                  },
                }
              : {}),
          }
        : null,
      quick: Boolean(quick),
      build,
      techniques,
      gaps,
      sources: { design: designDir, motion: motionDir, assets: assetsDir, trace: traceDir },
    },
    'extract',
  );
  await w.json(
    'run.json',
    {
      meta: {
        id: w.id,
        kind: 'extract',
        url,
        finalUrl: url,
        title,
        startedAt: runStartedAt,
        finishedAt: new Date().toISOString(),
        files: { ...w.files, run: 'run.json' },
      },
      facts: [],
    },
    'run',
  );
  // ---------- Round 75: kit/stack.json + report/stack.md ---------------------------------------------------------
  // What the site is built with for the kit's shell, read after the recording is done: the design run's markers (three's own
  // devtools hook, React's, the DOM) plus the site's own scripts, so a chunk that arrived late counts (igloo.inc loads
  // three.js in App3D after the first paint). Nothing here decides what a pass does; it decides which shell the kit is
  // written for, and says why (chapter 13 of the Playback plan).
  const designStack = ((designRun as { stack?: StackHit[] } | null)?.stack ?? []) as StackHit[];
  const scriptAssets = (manifest?.network ?? [])
    .filter((a) => a.kind === 'script' && /^https?:/i.test(a.url))
    .sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0))
    .slice(0, 3);
  const bundles: Array<{ url: string; text: string }> = [];
  for (const a of scriptAssets) {
    if (bundles.reduce((n, b) => n + b.text.length, 0) > 12_000_000) break;
    try {
      const r = await fetch(a.url, { signal: AbortSignal.timeout(10_000) });
      if (!r.ok) continue;
      const text = await r.text();
      if (text.length <= 8_000_000) bundles.push({ url: a.url, text });
    } catch {
      /* one unreadable chunk never fails a run: the markers that were already read stay */
    }
  }
  const stackHits = mergeStack(designStack, bundleStack(bundles));
  const evidenceTarget = chooseStackTarget(stackHits);
  // P3: the report names the shell this run actually built. With --to auto that is the design run's pick; with an explicit
  // --to it is what the user asked for. When the later bundle read disagrees, it is said here, not silently acted on.
  const stackTarget: typeof evidenceTarget = targetChoice
    ? targetChoice.auto
      ? {
          ...evidenceTarget,
          value: targetChoice.picked,
          source: evidenceTarget.value === targetChoice.picked ? 'auto' : `auto (${targetChoice.picked}; the design run's markers)`,
          why:
            evidenceTarget.value === targetChoice.picked
              ? targetChoice.why
              : `${targetChoice.why} — the bundle read after the recording says ${evidenceTarget.value}; pass --to ${evidenceTarget.value} to build that shell`,
        }
      : {
          ...evidenceTarget,
          value: targetChoice.picked,
          source: `you (--to ${target})`,
          why: `you chose the ${target} shell; the site's own evidence reads ${evidenceTarget.value}`,
        }
    : evidenceTarget;
  const stackReport = stackDoc({
    site: url,
    hits: stackHits,
    target: stackTarget,
    kitThree: kitThreeRevision(threeVersion || null, Boolean(replay?.rebuild?.kept)),
  });
  await put('kit/stack.json', `${JSON.stringify(stackReport, null, 2)}\n`);
  await put('report/stack.md', stackMd(stackReport));
  say(stackLine(stackReport));

  // ---------- P1: kit/dom-sync.json + report/inputs.md ---------------------------------------------------------------
  // Which element each DOM quad is placed from, and every input the kit runs on: what the probe measured (or the trace, when the
  // probe did not run), including the uniforms that missed the |r| ≥ 0.9 bar, with the best r they reached.
  if (domSync?.quads) {
    await put(
      'kit/dom-sync.json',
      `${JSON.stringify(
        {
          site: url,
          at: extractedAt,
          quads: domSync.quads,
          boxes: domSync.boxes,
          matched: domSync.matched.map((m) => ({
            program: m.program,
            xy: m.xy,
            wh: m.wh,
            selector: m.selector,
            selectors: m.selectors,
            tag: m.tag,
            id: m.id,
            classes: m.classes,
            rect: m.rect,
            matched: m.matched,
            iou: m.iou,
          })),
          unmatched: domSync.missed,
        },
        null,
        2,
      )}\n`,
    );
    files.push('kit/dom-sync.json');
  }
  const inputsMdText = inputsMd({
    site: url,
    target,
    at: extractedAt,
    quick: Boolean(quick),
    probe: probeReport,
    inputs: replay?.inputs ?? [],
    clocks: replay?.clocks ?? 0,
    scroll: scrollProbe,
    tape: tapeInfo,
    dom: domSync ? { quads: domSync.quads, matched: domSync.matched, missed: domSync.missed } : null,
    trace: trace ? { uniforms: trace.uniforms, durationMs: trace.durationMs } : null,
    virtualScroll: Boolean(opts.virtualScroll),
  });
  await put('report/inputs.md', inputsMdText);
  files.push('report/inputs.md');
  say(
    `inputs: ${replay?.inputs?.length ?? 0} component(s) measured or read from a name, ${replay?.clocks ?? 0} clock(s)${domSync?.boxes ? `, ${domSync.boxes} live DOM box(es)` : ''} (report/inputs.md)`,
  );

  // ---------- Round 78: kit/motion.json + report/motion.md ------------------------------------------------------------
  // What the kit moves and what it holds. Every value the live pin freezes is named with where it is and where it came from, so
  // a kit that scores well and sits still says which of its channels are still (the P2 ask: "nothing pinned is hidden").
  if (replayPipeline) {
    // Round 88 (Phase B): the design run's CSS motion goes in as the channels the fixed clock cannot step
    const channels = motionChannels(replayPipeline, { site: url, target, css: motion?.css ?? null });
    await put(
      'kit/motion.json',
      `${JSON.stringify(
        {
          site: url,
          at: extractedAt,
          target,
          intro: channels.intro,
          counts: channels.counts,
          held: channels.held,
          animated: channels.animated,
          loops: channels.loops,
          matrices: channels.matrices,
          perDraw: channels.perDraw,
          feedback: channels.feedback,
          inputs: channels.inputs,
          unmeasured: channels.unmeasured,
        },
        null,
        2,
      )}\n`,
    );
    files.push('kit/motion.json');
    await put('report/motion.md', renderMotionChannelsMd(channels));
    files.push('report/motion.md');
    say(
      `motion: ${channels.counts.held} held value(s), ${channels.counts.clocks} clock(s), ${channels.counts.ramps} ramp(s) (${channels.counts.loops} looping), ${channels.counts.matrices} matrix channel(s), ${channels.counts.feedback} live feedback pass(es), ${channels.unmeasured.length} CSS channel(s) the clock cannot step (report/motion.md)`,
    );
  }

  if (opts.library) await libraryAdd(out, { name: opts.library, tags: opts.tags });
  const driven = mods.flatMap((m) => m.uniforms.filter((u) => u.driverFrom === 'trace').map((u) => `${u.name} ← ${driverText(u.driver as Driver)}`));
  const summary = [
    ...(quick
      ? [
          'QUICK MODE (rough): 2 frames, a short uniform trace (10 s of watching by default; --trace-ms), no motion/sweep/research/build check; run without --quick for the full result',
        ]
      : []),
    ...(cache?.stats.reused.length
      ? [`reused from the cache: ${cache.stats.reused.map((r) => `${r.what} (${r.at})`).join(', ')} · --no-cache observes everything again`]
      : []),
    ...(givenStages.length ? [`handed in: ${givenStages.join(', ')}`] : []),
    `Extracted ${url} for ${target}: ${files.length} files in ${out}`,
    // Round 75: what the site is built with and which kit shell that calls for (kit/stack.json, report/stack.md)
    stackLine(stackReport),
    // Round 87: with an intro tape every tape time below is on the page's own clock, so say where the recorded moment is
    ...(replayPipeline?.intro
      ? [
          `intro tape: the page's own intro plays from ${(replayPipeline.intro.from / 1000).toFixed(1)} s of its load to the recorded moment at ${(replayPipeline.intro.ms / 1000).toFixed(1)} s; the tape times below are on that clock`,
        ]
      : []),
    // Round 67: the kit's timeline (uniform ramps), so extract.md shows whether the kit plays or holds one frame
    ...(replay?.rebuild?.ramps ? [rampsText(replay.rebuild.ramps)] : []),
    ...(replay?.rebuild?.matrixTape ? [matrixText(replay.rebuild.matrixTape)] : []),
    ...(replay?.rebuild?.perDraw ? [perDrawText(replay.rebuild.perDraw)] : []),
    `tokens: tokens.css, tailwind.preset.js, tokens.json · motion: ${mdoc?.gsap?.tree.length ?? 0} GSAP timelines/tweens, ${mdoc?.gsap?.scrollTriggers.length ?? 0} ScrollTriggers, ${motion?.css?.keyframes.length ?? 0} keyframes · shaders: ${mods.map((m) => m.name).join(', ') || 'none'}`,
    ...(driven.length ? [`uniform drivers from the live trace: ${driven.slice(0, 6).join('; ')}`] : []),
    // Round 88 (Phase B): the channels of the site's motion the fixed clock cannot step are named, never silently dropped
    unmeasuredLine(cssMotionChannels(motion?.css ?? null, { max: 60 })),
    ...(mods.flatMap((m) => m.gaps).length
      ? [
          `uniform gaps: ${mods.flatMap((m) => m.gaps).length} uniform(s) nothing measured, left at their GL default (${mods
            .flatMap((m) => m.gaps)
            .slice(0, 6)
            .join(', ')}${mods.flatMap((m) => m.gaps).length > 6 ? ' …' : ''})`,
        ]
      : []),
    ...(techniques.length ? [`techniques: ${techniques.map((t) => t.id).join(', ')}`] : []),
    build
      ? `build: ${build.skipped ? build.skipped : build.ok ? `npm run build passed (${Math.round(build.ms / 1000)} s)` : `failed at ${build.step}`}`
      : 'build: not checked (add --verify-build)',
    diff
      ? `visual diff (page): ${pct(diff.start)} → ${pct(diff.afterAnalysis)} after analysis → ${pct(diff.final)} after research (${diff.research?.stoppedBecause ?? ''})`
      : 'visual diff: skipped',
    ...(diff
      ? [
          `visual diff (${canvasLine(diff.canvas?.final)})${diff.canvas?.start && diff.canvas.final ? `, from ${pct(diff.canvas.start.score)} at the start` : ''}${!replay && diff.canvas?.final ? ` ${UNRECORDED_CANVAS_NOTE}` : ''}`,
        ]
      : []),
    ...(replay
      ? [
          `(a) capture replay, the recorded frames played back (ground truth, not editable): canvas ${replay.canvas != null ? pct(replay.canvas) : 'n/a'}, page ${replay.page != null ? pct(replay.page) : 'n/a'} · ${replay.passes} passes, ${replay.draws} draws, ${replay.programs} programs, ${(replay.bytes / 1e6).toFixed(1)} MB (render-graph.md)${replay.shipped ? '' : ', scored but not in the kit (--own-assets)'}`,
          replay.rebuild
            ? `(b) editable rebuild, three.js from the render graph (rebuild.md): canvas ${replay.rebuild.canvas != null ? pct(replay.rebuild.canvas) : 'n/a'}, page ${replay.rebuild.page != null ? pct(replay.rebuild.page) : 'n/a'}${replay.rebuild.vsReplay != null ? `, ${pct(replay.rebuild.vsReplay)} against (a)` : ''} · ${replay.rebuild.stats.materials} RawShaderMaterials, ${replay.rebuild.stats.cameras} cameras, ${replay.rebuild.stats.renderTargets} render targets; recorded bytes still used: ${(replay.rebuild.stats.recordedBufferBytes / 1e6).toFixed(1)} MB geometry, ${(replay.rebuild.stats.recordedTextureBytes / 1e6).toFixed(1)} MB textures${opts.ownAssets ? ` (--own-assets: images are coarse colour grids, ${standinSummary(replay.rebuild.stats)})` : ''}${replay.rebuild.kept ? ' · what the project runs' : ''}${replay.rebuild.errors.length ? ` · DID NOT RUN: ${rebuildErrorText(replay.rebuild.errors[0])}` : ''}`
            : '(b) editable rebuild: not made',
          ...(replay.rebuild?.ownCost?.length ? [ownCostLine(replay.rebuild.canvas ?? null, replay.rebuild.ownCost)] : []),
          ...(replay.scene
            ? [
                `scene: ${replay.scene.meshes} meshes + camera in public/scene/scene.glb${replay.scene.canvas != null ? ` (canvas ${pct(replay.scene.canvas)} with a plain material)` : ''}`,
              ]
            : []),
        ]
      : [`replay: not recorded${replayError ? ` (${replayError})` : ''}`]),
    ...(replayFitNote ? [`replay shrunk to fit: ${replayFitNote}`] : []),
    ...(interaction
      ? [
          `interaction (scripted pointer + scroll, where the picture changed, site vs kit): replay ${interaction.replay?.response != null ? pct(interaction.replay.response) : 'n/a'}, rebuild ${interaction.rebuild?.response != null ? pct(interaction.rebuild.response) : 'n/a'} (preview/interaction.jpg)`,
          `inputs: ${interaction.inputs.map((v) => `${v.input} ${v.status === 'verified' ? '✔ verified' : v.status === 'inferred' ? '≈ inferred' : v.status === 'frozen' ? '✖ frozen' : '– not used'}`).join(' · ')}`,
        ]
      : []),
    gaps.length ? `open gaps: ${gaps.length} (see "Gap → path to result" in the report)` : 'open gaps: none',
  ].join('\n');
  w.emit({ type: 'run.finished', runId: w.id, dir: w.dir, summary, at: new Date().toISOString() });
  doneWrite();
  return {
    runId: w.id,
    dir: w.dir,
    out,
    target,
    files,
    shaders: mods,
    diff,
    replay,
    build,
    gaps,
    techniques,
    extractMd: md,
    summary,
    quick,
    interaction,
    pageStops,
  };
}

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

export interface BuildCheck {
  ok: boolean;
  ms: number;
  log: string;
  step?: 'install' | 'build';
  skipped?: string;
}

function runCmd(cmd: string, args: string[], cwd: string, timeoutMs: number): Promise<{ code: number | null; out: string }> {
  return new Promise((done) => {
    const p = spawn(cmd, args, { cwd, shell: process.platform === 'win32', env: { ...process.env, CI: '1', NO_COLOR: '1' } });
    let out = '';
    const keep = (b: Buffer) => {
      out = (out + b.toString()).slice(-20_000);
    };
    p.stdout.on('data', keep);
    p.stderr.on('data', keep);
    const t = setTimeout(() => p.kill('SIGKILL'), timeoutMs);
    p.on('close', (code) => {
      clearTimeout(t);
      done({ code, out });
    });
    p.on('error', (e) => {
      clearTimeout(t);
      done({ code: -1, out: `${out}\n${e.message}` });
    });
  });
}

/** npm install + npm run build in the generated project; node_modules and dist are removed afterwards. */
export async function verifyBuild(dir: string): Promise<BuildCheck> {
  const t0 = Date.now();
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  try {
    const i = await runCmd(npm, ['install', '--no-audit', '--no-fund', '--loglevel=error'], dir, 300_000);
    if (i.code !== 0) return { ok: false, ms: Date.now() - t0, log: i.out.slice(-3000), step: 'install' };
    const b = await runCmd(npm, ['run', 'build'], dir, 240_000);
    return { ok: b.code === 0, ms: Date.now() - t0, log: b.out.slice(-3000), step: 'build' };
  } finally {
    await rm(join(dir, 'node_modules'), { recursive: true, force: true }).catch(() => {});
    await rm(join(dir, 'dist'), { recursive: true, force: true }).catch(() => {});
  }
}

/** "Gap → path to result" for an extract: what is Verified, what DEA filled in, and the next probe for each gap. */
export function extractGaps(o: {
  url: string;
  mods: ShaderModule[];
  diff: ExtractResult['diff'];
  build: BuildCheck | null;
  hasMotion: boolean;
  trace: TraceDoc | null;
  passes: number;
  referenceLoader: boolean;
  replay?: ReplayInfo | null;
  replayError?: string | null;
}): Gap[] {
  const gaps: Gap[] = [];
  const site = o.url;
  if (!o.replay && o.replayError && !/reference image/.test(o.replayError))
    gaps.push({
      area: 'extract',
      topic: "The site's WebGL frames were not recorded",
      known: ['✔ The shader modules hold the exact GLSL; the pipeline order is in pipeline.js.'],
      missing: o.replayError,
      next: [
        { why: 'give a slow intro more time before recording', command: `dea extract ${site} --reference-ms 180000` },
        { why: 'see whether the canvas draws continuously', command: `dea trace ${site} --ms 20000` },
      ],
    });
  if (o.replay?.kept)
    gaps.push({
      area: 'extract',
      topic: 'The replay is a recording, not the site’s logic',
      known: [
        `✔ ${o.replay.frames} frames, ${o.replay.passes} passes and ${o.replay.draws} draws replay call for call with the site's shaders, buffers and textures.`,
        '✔ Clock uniforms advance with real time (≈ named like time and growing between frames).',
      ],
      missing:
        'Values the site drives from the pointer, scroll or its own state replay as recorded; the drawing buffer keeps the recorded size; content that appears after the recorded moment is not in it.',
      approximation: {
        text: 'Drive values yourself with replay.setUniform(program, name, value); the drivers DEA traced are in the shader modules and the trace report.',
      },
      next: [
        { why: 'find what drives each uniform (clock, scroll, pointer)', command: `dea trace ${site} --ms 30000` },
        { why: 'record another moment (after scrolling to a section)', command: `dea extract ${site} --section <selector>` },
      ],
    });
  if (o.build && !o.build.ok && !o.build.skipped)
    gaps.push({
      area: 'extract',
      topic: `The generated project did not build (${o.build.step})`,
      known: ['✔ Every file was written; the shaders are the exact GLSL the site compiled.'],
      missing: o.build.log.split('\n').filter(Boolean).slice(-4).join(' / ').slice(0, 400),
      next: [{ why: 'see the full error', command: 'npm install && npm run build' }],
    });
  if (o.diff && o.diff.final < 0.85) {
    const known = [
      `✔ Colour layout ${pct(o.diff.parts?.colour ?? 0)}, brightness layout ${pct(o.diff.parts?.layout ?? 0)}, edges ${pct(o.diff.parts?.edges ?? 0)} against the original first screen.`,
      ...(o.passes ? [`✔ The full render pipeline (${o.passes} passes, order and render targets) is in pipeline.js.`] : []),
    ];
    gaps.push({
      area: 'extract',
      topic: `The first screen of the rebuild is ${pct(o.diff.final)} similar`,
      known,
      missing: o.referenceLoader
        ? 'The original was still behind its loader when DEA took the reference (software WebGL on a machine without a GPU is slow), so the score compares against a loading screen.'
        : o.diff.referenceFlat
          ? 'The reference looks like a loading screen: the kept frame is near-uniform (almost no detail), so the scores (and a replay that "matches" it) compare against that flat frame, not the site.'
          : o.passes > 1
            ? 'The preview draws one program at a time; the site composes many passes (simulation, scene, post-processing) and its own meshes, which a single full-screen program cannot match.'
            : 'Layout, meshes or images outside the shader are not rebuilt.',
      approximation:
        o.passes > 1
          ? { text: 'Run the passes in order with createPipeline(renderer) from pipeline.js and hook your scene into the scene passes.' }
          : undefined,
      next: [
        ...(o.referenceLoader || o.diff.referenceFlat
          ? [
              {
                why: 'compare against a real frame: take a screenshot of the hero on a machine with a GPU',
                command: `dea extract ${site} --reference hero.png`,
              },
            ]
          : []),
        { why: 'wait longer for the intro before the reference screenshot', command: `dea extract ${site} --reference-ms 120000` },
        { why: 'read the values and drivers of every uniform', command: `dea trace ${site} --ms 30000` },
      ],
    });
  }
  const guessed = o.mods.flatMap((m) => m.uniforms.filter((u) => u.note?.includes('guess')).map((u) => `${m.name}.${u.name}`));
  if (guessed.length)
    gaps.push({
      area: 'extract',
      topic: `${guessed.length} uniform starting value(s) are guesses`,
      known: [
        `✔ ${o.mods.reduce((n, m) => n + m.uniforms.filter((u) => u.note?.startsWith('✔')).length, 0)} uniform values were read from the live trace.`,
        `≈ Guessed: ${guessed.slice(0, 10).join(', ')}${guessed.length > 10 ? ' …' : ''}`,
      ],
      missing: o.trace
        ? 'The trace never saw these set (they belong to programs that did not draw while DEA watched, or are set once before the trace hook).'
        : 'No live trace was run.',
      next: [
        { why: 'watch longer and scroll the whole page so every program draws', command: `dea trace ${site} --ms 30000` },
        { why: 'pause where one is set and read the caller variables', command: `dea trace ${site} --break uniform:${guessed[0].split('.').pop()}` },
      ],
    });
  // Round 88 (Phase B): the default — a uniform nothing measured is named here, not filled in from its name
  const unmeasured = o.mods.flatMap((m) => m.gaps.map((g) => `${m.file}: ${g}`));
  if (unmeasured.length)
    gaps.push({
      area: 'extract',
      topic: `${unmeasured.length} uniform(s) nothing measured`,
      known: [
        `✔ ${o.mods.reduce((n, m) => n + m.uniforms.filter((u) => u.note?.startsWith('✔')).length, 0)} uniform values were read from the live trace.`,
        `≈ Left at their GL default (0 / a zero vector / the identity) and listed in each module's \`gaps\`: ${unmeasured.slice(0, 10).join(', ')}${unmeasured.length > 10 ? ' …' : ''}`,
      ],
      missing: o.trace
        ? 'The trace never saw these uniforms set, so DEA does not know their value or what drives them. It could have guessed from their names (`dea extract --guess-drivers`); it did not, because a name is not a measurement.'
        : 'No live trace was run, so no uniform value was measured. Guessing from the names is off by default (`--guess-drivers` turns it on).',
      next: [
        { why: 'watch the site draw and read every uniform it sets', command: `dea trace ${site} --ms 30000` },
        { why: 'scroll the whole page so every program draws at least once', command: `dea extract ${site} --trace-ms 60000` },
        { why: 'take the old guesses after all, knowing they are guesses', command: `dea extract ${site} --guess-drivers` },
      ],
    });
  const rts = o.mods.flatMap((m) => m.textures.filter((t) => t.note?.includes('render target')).map((t) => `${m.name}.${t.sampler}`));
  if (rts.length && !o.replay?.kept)
    gaps.push({
      area: 'extract',
      topic: 'Samplers fed by other passes',
      known: [`✔ ${rts.slice(0, 8).join(', ')} read textures the site draws at runtime.`],
      missing: 'Which pass writes each one is wired by order in pipeline.js (Inferred), not read from the code.',
      approximation: { text: 'pipeline.js connects each pass to the targets it read in the recorded frame.' },
      next: [{ why: 'see which program drew into which target, and the call that created each target', command: `dea assets ${site}` }],
    });
  if (!o.hasMotion)
    gaps.push({
      area: 'motion',
      topic: 'No live GSAP timelines were captured',
      known: ['✔ CSS @keyframes and transitions are in motion/keyframes.css.'],
      missing: 'Either the site animates without GSAP, or its intro tweens had finished before DEA read the GSAP instance.',
      next: [
        { why: 'record motion from the first frame and fit curves', command: `dea motion ${site}`, probe: 'motion' },
        { why: 'read the gsap.to/timeline calls in the code itself', command: `dea code ${site}`, probe: 'code' },
      ],
    });
  return gaps;
}

function renderExtractMd(o: {
  url: string;
  target: Target;
  files: string[];
  mods: ShaderModule[];
  diff: ExtractResult['diff'];
  citations: Finding[];
  design: string;
  motion: string | null;
  assets: string;
  ownAssets: boolean;
  quick?: boolean;
  reused?: Array<{ what: string; at: string }>;
  section?: string;
  hasMotion: boolean;
  trace?: string | null;
  techniques?: Technique[];
  build?: BuildCheck | null;
  gaps?: Gap[];
  extractedAt?: string;
  replay?: ReplayInfo | null;
  replayError?: string | null;
  /** the DOM-to-WebGL twins the site runs (Lusion's Ufx), when the kit's architecture read found them */
  ufx?: { detected: boolean; quads?: number; signals?: string[] } | null;
  /** P3: motion on one shared clock — idle, pointer and scroll, scored on a 16 x 16 grid */
  motionModes?: MotionModesReport | null;
  /** Round 85: the site's :hover states, read from its stylesheets and (where a pointer was moved) from the computed style */
  hover?: HoverState[] | null;
  /** Round 89: the hero's passes as the Phase C plan saw them (the pass list, the modules and the tape), one line */
  hero?: string | null;
}): string {
  const run = o.target === 'framer' ? 'Paste `DeaScene.tsx` into a new Code File in Framer.' : '```bash\nnpm install\nnpm run dev\n```';
  const L = [
    `# Extracted from ${o.url} (${o.target})`,
    '',
    ...(o.quick
      ? [
          '> **QUICK MODE: a rough result.** Two recorded frames, no motion decode, a short live trace (10 s of watching by default, `--trace-ms` for longer), no parameter sweep, no research, no build check. Run without `--quick` for the full extract and its scores.',
          '',
        ]
      : []),
    'Made by DEA from what the site actually rendered. ✔ Verified = read from the live page. ≈ Inferred = DEA filled a gap.',
    '',
    `> **Provenance.** Source: ${o.url} · extracted ${(o.extractedAt ?? new Date().toISOString()).slice(0, 10)} with DEA.`,
    '> The shaders, code, fonts, textures and models came from that site and belong to their owners: study them, and swap in your own before you ship anything public.',
    '',
    '## Run it',
    '',
    run,
    '',
    '## What is here',
    '',
    '- ✔ `tokens/tokens.css` (CSS variables), `tokens/tailwind.preset.js`, `tokens/tokens.json` (W3C design tokens): colours, fonts, type sizes, durations and easing curves read from the rendered page.',
    o.hasMotion
      ? `- ✔ \`motion/timeline.js\`: the GSAP timelines and ScrollTriggers read from the live GSAP instance${o.section ? ` (only those touching \`${o.section}\`)` : ''}; \`buildMotion()\` builds them. ≈ Targets that were JavaScript objects are placeholders you pass in.`
      : '- No GSAP motion was alive on the page; `motion/keyframes.css` has the CSS motion.',
    '- ✔ `motion/keyframes.css`: the `@keyframes` the site ships and its transition styles as classes.',
    // Round 75: the stack the kit shell is chosen from, and the Ufx layer's honest state
    '- ✔ `kit/stack.json` + `report/stack.md`: what the site is built with (framework, engine and version), read after the recording from its own scripts and runtime markers, with each signal labelled ✔ Verified or ≈ Inferred, and the kit shell it calls for.',
    ...(o.ufx?.detected
      ? [
          `- ≈ Ufx (the site draws its DOM elements again in WebGL${o.ufx.quads ? `, ${o.ufx.quads} quad pass(es)` : ''}${o.ufx.signals?.length ? `: ${o.ufx.signals.slice(0, 2).join('; ')}` : ''}). Ufx: no captured program, so the kit draws nothing on that layer rather than inventing a shader for it.`,
        ]
      : []),
    // Round 84: what the first screen's page is and is not, so a hover that does nothing is not a mystery. Round 85: the
    // :hover states it now carries, and what that leaves out
    '- ≈ The first screen’s page is DEA’s own markup: absolute boxes and text where the site’s elements sat, keyed by their DOM path (`data-dea-k`). The site’s live WebGL input (pointer, scroll, viewport) is wired.',
    ...(o.hover?.length
      ? [
          `- ✔ CSS \`:hover\`: ${hoverSummary(o.hover)} — read from the site’s own stylesheet rules (\`declared\`) and, where a real pointer was moved over the element, from the computed style before and after (\`measured\`), and written as \`[data-dea-k="…"]:hover\` rules under \`@media (hover: hover) and (pointer: fine)\` in \`index.html\` / \`Hero.jsx\` / \`app/globals.css\`. Only the properties a hover state changes are carried; \`:active\`, \`:focus\`, clicks, menus and route changes are not.`,
        ]
      : ['- ≈ CSS `:hover`: this page has no rule the layout’s elements answer; `:active`, `:focus`, clicks, menus and route changes are not carried.']),
  ];
  for (const m of o.mods) {
    const guesses = m.uniforms.filter((u) => u.note?.includes('guess')).map((u) => u.name);
    const rts = m.textures.filter((t) => t.note?.includes('render target')).map((t) => t.sampler);
    const seen = m.uniforms.filter((u) => u.note?.startsWith('✔')).length;
    const drv = m.uniforms
      .filter((u) => u.driver)
      .map((u) => `${u.driverFrom === 'trace' ? '≈' : '≈ guess:'} ${u.name} ← ${driverText(u.driver as Driver)}`)
      .slice(0, 6);
    L.push(
      `- ✔ \`${m.file}\`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (${m.fullscreen ? 'full-screen quad' : m.points ? 'points' : '≈ plane stand-in geometry'}).${guesses.length ? ` ≈ Starting values guessed for ${guesses.slice(0, 6).join(', ')}.` : ''}${m.gaps.length ? ` ✖ ${m.gaps.length} uniform(s) not measured, left at their GL default and listed in the module's \`gaps\`: ${m.gaps.slice(0, 6).join(', ')}.` : ''}${rts.length ? ` ≈ ${rts.join(', ')} come from another render pass on the site: wire your own render target.` : ''}${seen ? ` ✔ ${seen} value(s) from the live trace.` : ''}${drv.length ? ` Drivers: ${drv.join('; ')}.` : ''}`,
    );
  }
  if (!o.mods.length) L.push('- No custom shader program was found on the site, so no shader modules were written.');
  if (o.hero)
    L.push(
      `- ≈ \`report/hero.md\` (Phase C): ${o.hero}. A pass that did not translate stays on the recorded tape and is named there with the names that stopped it — no line of it is guessed.`,
    );
  const tex = o.files.filter((f) => f.startsWith('public/textures/'));
  if (tex.length)
    L.push(
      `- ${o.ownAssets ? '≈ Placeholders of the same size (your own images go here)' : '✔ The site’s texture files'}: ${tex.map((t) => `\`${t}\``).join(', ')}`,
    );
  L.push('', "## The site's own frames: (a) capture replay and (b) editable rebuild", '');
  if (o.replay) {
    const r = o.replay;
    L.push(
      'Two different things, scored separately. **(a) Capture replay**: the recorded calls played back. It is the ground truth for the score, not code to build on. **(b) Editable rebuild**: the same render graph turned into a three.js project (materials, geometry, cameras, render targets, passes) that you can change; it still reads the recorded vertex and texture bytes where `rebuild.md` says so.',
      '',
      `| | canvas | page | in the kit |`,
      `|---|---|---|---|`,
      `| (a) capture replay | ${r.canvas != null ? pct(r.canvas) : 'n/a'} | ${r.page != null ? pct(r.page) : 'n/a'} | ${r.shipped ? "`replay/replay.js` + `public/replay/` (the site's bytes)" : 'no (--own-assets): scored, then removed'} |`,
      `| (b) editable rebuild${r.rebuild?.vsReplay != null ? ` (${pct(r.rebuild.vsReplay)} against (a))` : ''} | ${r.rebuild?.canvas != null ? pct(r.rebuild.canvas) : 'n/a'} | ${r.rebuild?.page != null ? pct(r.rebuild.page) : 'n/a'} | ${r.rebuild ? `\`rebuild/rebuild.js\` + \`public/rebuild/\`${r.rebuild.kept ? ' (what the project runs)' : ''}` : 'not made'} |`,
      '',
      ...(r.rebuild
        ? [
            `- ✔ (b) \`public/rebuild/pipeline.json\`: ${r.rebuild.stats.draws} draws in the site's order as ${r.rebuild.stats.materials} RawShaderMaterials (GLSL in \`public/rebuild/shaders/\`), ${r.rebuild.stats.cameras} camera(s), ${r.rebuild.stats.renderTargets} render targets, ${r.rebuild.stats.glSteps} raw WebGL step(s). three.js reproduces the site's matrices from the camera and model matrix on ${r.rebuild.stats.matricesExact} draw(s)${r.rebuild.stats.matricesOff.length ? `, not on ${r.rebuild.stats.matricesOff.length}` : ''}.`,
            `- recorded in (b): ${(r.rebuild.stats.recordedBufferBytes / 1e6).toFixed(1)} MB of vertex/index buffers and ${(r.rebuild.stats.recordedTextureBytes / 1e6).toFixed(1)} MB of texture pixels and simulation start state${o.ownAssets ? `; --own-assets: images are coarse colour grids and large meshes are stand-ins, ${standinSummary(r.rebuild.stats)}; their bytes are not in the kit` : " (the site's own bytes: for study and prototyping)"}. See \`rebuild.md\`.`,
            ...(r.rebuild.ownCost?.length ? [`- ${ownCostLine(r.rebuild.canvas ?? null, r.rebuild.ownCost)}`] : []),
            // Round 68: the kit's timeline in extract.md itself (Round 67 put it in the CLI summary only)
            ...(r.rebuild.ramps ? [`- ${rampsText(r.rebuild.ramps)}`] : []),
            ...(r.rebuild.matrixTape ? [`- ${matrixText(r.rebuild.matrixTape)}`] : []),
            ...(r.rebuild.perDraw ? [`- ${perDrawText(r.rebuild.perDraw)}`] : []),
            `- ✔ \`report/motion.md\` + \`kit/motion.json\`: every uniform, matrix and channel the kit moves or **holds**, by name and with its source (captured / measured / decoded / glue), so nothing pinned is hidden.`,
            ...(r.rebuild.textAtlases ? [`- ${atlasText(r.rebuild.textAtlases)}`] : []),
          ]
        : []),
      '',
      `✔ DEA recorded ${r.frames} consecutive frames of the site's WebGL right before the reference screenshot: every call with its arguments, and every buffer, texture, shader program and render target as it was when the frames began (read back from the GPU). ${(r.bytes / 1e6).toFixed(1)} MB in \`public/replay/\`.`,
      '',
      `- ✔ \`replay/replay.js\` runs exactly those calls with the site's own GLSL, geometry and textures: ${r.passes} passes, ${r.draws} draws, ${r.programs} programs. Passes seen (≈ roles read from the facts): ${r.roles.join(', ')}.`,
      `- ✔ \`render-graph.md\`: every pass in order, its target, programs, draws, the textures it reads, blend and depth.`,
      `- ≈ Clock uniforms (a value named like time that grew between the frames) advance with real time; everything else replays as recorded, frame after frame. \`replay.setUniform(program, name, value)\` overrides a value, \`replay.setPassEnabled(i, false)\` switches a pass off.`,
      r.canvas != null
        ? `- (a) alone: canvas ${pct(r.canvas)}, page ${pct(r.page ?? 0)}. ${r.kept ? '✔ The project runs it (the editable rebuild scored lower).' : 'The project does not run it: it is the reference.'}`
        : '- The replay was not scored.',
      ...(r.canvasRef === 'canvas'
        ? [
            '- ✔ The reference screenshot does not show the canvas (a loading screen or an overlay is painted over it), so (a) and (b) are scored against the canvas DEA copied at the recorded frame: `preview/canvas-original.png`.',
          ]
        : []),
      ...(r.scene
        ? [
            `- ✔ \`public/scene/scene.glb\` + \`scene/scene.js\`: ${r.scene.meshes} mesh(es) read back from the GPU buffers with their model matrices${r.scene.camera ? ' and the camera (from the view and projection uniforms)' : ''}; see \`scene/scene.md\`.${r.scene.canvas != null ? ` Rendered with a plain material it scores canvas ${pct(r.scene.canvas)}: the placement is the site's, the look is in the replay.` : ''}`,
          ]
        : ['- No mesh draws in the recorded frame (full-screen passes and points only), so no scene.glb.']),
      ...(o.ownAssets && r.placeholders != null
        ? [
            `- ≈ --own-assets: ${r.placeholders} uploaded texture(s) in the replay are an ${r.texGrid ?? TEX_GRID}×${r.texGrid ?? TEX_GRID} grid of their own average colours at the same size (tones, no detail)${r.lookups ? `; ${r.lookups} lookup table(s) (colour LUTs, ramps, tiny data textures: the site's code tables, not artwork) are kept as recorded` : ''}; render targets and geometry are the frames' own.`,
          ]
        : []),
      ...(r.errors.length ? [`- Recording notes: ${r.errors.slice(0, 5).join('; ')}`] : []),
    );
  } else
    L.push(`Not recorded${o.replayError ? `: ${o.replayError}` : ''}. Without a recording the rebuild uses the shader modules and the pipeline order above.`);
  L.push('', '## How close the rebuild is', '');
  if (o.diff) {
    L.push(
      `DEA rendered \`preview/index.html\` and compared it with the original first screen after its intro (\`preview/original.png\` vs \`preview/final.png\`, side by side in \`preview/side-by-side.png\`). The score is 0.3 colour + 0.35 brightness layout + 0.35 edges, at 96×60.`,
      '',
      `- Start: ${pct(o.diff.start)} similar`,
      `- After DEA's own analysis (palette, screen colour, each shader, opacity): ${pct(o.diff.afterAnalysis)}`,
      `- After research and retry: ${pct(o.diff.final)} (${o.diff.research?.stoppedBecause ?? 'not run'})`,
      ...(o.diff.parts
        ? [`- Final parts: colour ${pct(o.diff.parts.colour)}, brightness layout ${pct(o.diff.parts.layout)}, edges ${pct(o.diff.parts.edges)}`]
        : []),
      `- **Canvas only** (the WebGL picture alone, the site's text hidden; 0.6 × SSIM at three scales + 0.2 × edges + 0.2 × tones): ${
        o.diff.canvas?.final
          ? `${pct(o.diff.canvas.start?.score ?? 0)} at the start → ${pct(o.diff.canvas.final.score)}; ${canvasLine(o.diff.canvas.final)}`
          : 'no canvas on the first screen'
      }`,
      `- Kept parameters: ${Object.entries(o.diff.params)
        .filter(([k]) => k !== 'heading')
        .map(([k, v]) => `${k} ${v}`)
        .join(', ')}`,
    );
    if (o.diff.standin)
      L.push(
        `- ≈ Kept a technique stand-in: \`standins/particles.js\`, a particle cloud written by DEA (not the site's code) where the site runs its GPGPU particle simulation (spread ${o.diff.standin.spread}, offset ${o.diff.standin.x}, ${o.diff.standin.y}, colour ${o.diff.standin.color}). Replace it with a real simulation: see "Techniques behind it".`,
      );
    // Round 28: said whatever the score (a high score against a loader is the misleading case: --no-replay on
    // jehaduddin.vercel.app scored 95% against its "28" preloader and extract.md said nothing)
    if (o.diff.referenceLoader || o.diff.referenceFlat)
      L.push(
        `- ⚠ The reference${o.diff.referenceAtMs != null ? ` (taken at ${Math.round(o.diff.referenceAtMs / 1000)} s)` : ''} ${o.diff.referenceLoader ? 'still shows a loading screen' : 'is near-uniform (likely a loading screen)'}: every score here is against that frame, not the site. Try \`--reference-ms 180000\` or \`--reference hero.png\`.`,
      );
    {
      const env = envLine(o.diff.referenceEnv);
      if (env) L.push(`- Page environment: ${env}.`);
    }
    if (o.diff.error) L.push(`- The preview reported an error: ${o.diff.error}`);
    if (o.diff.research?.rounds.length) {
      L.push('', '### Research rounds', '');
      for (const r of o.diff.research.rounds)
        L.push(
          `- Round ${r.round}: searched ${r.queries.map((q) => `“${q}”`).join(', ')}; ${r.findings} findings; tried ${r.tried.length} value(s)${
            r.tried.filter((t) => t.kept).length
              ? `, kept ${r.tried
                  .filter((t) => t.kept)
                  .map((t) => `${t.knob} ${t.value}`)
                  .join(', ')}`
              : ', none helped'
          }${r.errors.length ? `; errors: ${r.errors.join('; ')}` : ''}.`,
        );
    }
    if (o.citations.length) {
      L.push('', '### Sources used (values only; no code copied)', '');
      for (const c of o.citations)
        L.push(`- [${c.title}](${c.url}) via ${c.source}${c.license ? `, licence ${c.license}` : ''}: ${(c as Finding & { used?: string }).used ?? ''}`);
    }
    L.push(
      '',
      'The page score compares colour layout, not text or motion: a high score means the first screen reads the same, not that the code is identical. The canvas score looks only at the 3D picture, so text and colour cannot carry it: read it to judge the effect itself.',
    );
  } else L.push('Skipped (`--no-diff`).');
  if (o.motionModes) {
    const m = o.motionModes;
    L.push('', '## Motion on the same clock (idle, pointer, scroll)', '');
    L.push(
      `The live site and the kit were each put on the same shared clock, frozen, and driven through the same three input scripts — one screenshot per fixed step on both sides. Each pair of frames is scored on a ${m.grid} x ${m.grid} grid: SSIM per cell, movement per cell on each side, and \`held\` cells (the site moved them, the kit did not).`,
      '',
      `| mode | frames | SSIM (cells) | kit moves, of the site | held cells | of moved |`,
      `|---|---|---|---|---|`,
    );
    for (const mode of m.modes)
      L.push(
        mode.scored === false
          ? `| ${mode.mode} | ${mode.frames} | not comparable | n/a | ${mode.grid.held} | ${mode.grid.moved} |`
          : `| ${mode.mode} | ${mode.frames} | ${(mode.grid.cellSsim * 100).toFixed(1)}% | ${mode.grid.motionRatio != null ? `${(mode.grid.motionRatio * 100).toFixed(0)}%` : 'n/a'} | ${mode.grid.held} | ${mode.grid.moved} |`,
      );
    for (const mode of m.modes.filter((x) => x.scored === false)) L.push('', `- ✖ ${mode.mode}: **not comparable, not scored** — ${mode.notComparable ?? ''}`);
    L.push('', `- ${clockLine(m.kitClock, { site: m.siteClock })}`);
    for (const n of m.notes.slice(0, 5)) L.push(`- ${n}`);
    if (m.unmeasured)
      L.push(
        `- ✖ unmeasured: ${
          m.unmeasured.css.length
            ? m.unmeasured.css
                .slice(0, 6)
                .map((c) => `\`${c.name}\` (${c.kind}, ${c.timing})`)
                .join(' · ')
            : 'no CSS transition or animation was recorded'
        }`,
      );
    L.push(`- ✔ \`motion-modes.json\` + \`motion-modes.md\`: every frame's grid, the held cells and the script each side was given.`);
    L.push('');
  }
  if (o.build) {
    L.push('', '## Does it build?', '');
    if (o.build.skipped) L.push(`Not checked: ${o.build.skipped}.`);
    else if (o.build.ok) L.push(`✔ \`npm install && npm run build\` passed on DEA's machine in ${Math.round(o.build.ms / 1000)} s (Vite).`);
    else L.push(`✘ \`npm run build\` failed at ${o.build.step}:`, '', '```', o.build.log.trim().split('\n').slice(-15).join('\n'), '```');
  }
  if (o.techniques?.length) {
    L.push(
      '',
      '## Techniques behind it',
      '',
      'Recognised in the decoded pipeline (✔ the evidence), with free sources to learn each one (links only; nothing copied):',
      '',
    );
    for (const t of o.techniques) {
      L.push(`- **${t.name}**: ✔ ${t.evidence}`);
      for (const f of t.sources) L.push(`  - [${f.title.slice(0, 90)}](${f.url}) via ${f.source}${f.license ? `, licence ${f.license}` : ''}`);
    }
  }
  if (o.gaps?.length) L.push('', renderGaps(o.gaps));
  L.push(
    '',
    '## Where it came from',
    '',
    `- design run: ${basename(o.design)}`,
    `- motion run: ${o.motion ? basename(o.motion) : 'skipped (quick mode)'}`,
    ...(o.reused?.length ? [`- reused from the cache (not observed again in this run): ${o.reused.map((r) => `${r.what} (${r.at})`).join(', ')}`] : []),
    `- assets run: ${basename(o.assets)}`,
    ...(o.trace ? [`- live trace run: ${basename(o.trace)}`] : []),
    '',
  );
  return `${L.join('\n')}\n`;
}
