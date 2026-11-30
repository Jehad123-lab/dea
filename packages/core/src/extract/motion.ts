// The playback check: a site moves, and a rebuild either moves with it or sits still. One screenshot says whether the
// picture is right at that instant; a sequence of them says whether it moves like the site. This module takes two frame
// sequences of the same size (the live site, and the kit playing back) and reports, frame by frame, how alike the two
// pictures are (SSIM), how much of each side changed from the frame before (% of pixels), how much movement each step
// carries (mean luma delta), and whether the similarity drifts away over the sequence. The pixel work is the WASM kernel
// (see wasm/motion.ts); the reading of the numbers is here, where it can be tested without a browser.

import type { Browser, Page } from 'playwright';
import { type MotionKernel, motionKernel } from '../wasm/motion.ts';
import { decodePng } from './png.ts';

export interface PlaybackFrame {
  width: number;
  height: number;
  rgba: Uint8Array;
}

export interface PlaybackPair {
  /** 1-based, the order the frames were taken in */
  frame: number;
  /** structural similarity of the site's frame and the kit's at the same step, 0..1 */
  similarity: number;
  /** pixels that differ in any channel by more than the tolerance, as a share of the frame */
  changed: number;
  /** mean luma delta between this side's frame and the one before it, 0..255 (null on the first frame) */
  siteMotion: number | null;
  kitMotion: number | null;
  /** % of pixels that changed from the frame before, per side (null on the first frame) */
  siteChanged: number | null;
  kitChanged: number | null;
}

export type PlaybackVerdict = 'matches' | 'close' | 'off' | 'static' | 'unreadable';

export interface PlaybackReport {
  /** frames compared (the shorter of the two sequences) */
  frames: number;
  size: { width: number; height: number };
  pairs: PlaybackPair[];
  meanSimilarity: number;
  /** the worst step, and which one */
  minSimilarity: number;
  worstFrame: number;
  /** movement a step carries, mean over the sequence: mean luma delta per side, 0..255 */
  siteMotion: number;
  kitMotion: number;
  /** % of pixels changing per step, mean over the sequence */
  siteChanged: number;
  kitChanged: number;
  /** kit movement over site movement: 1 is the same amount of motion, under 0.5 is a kit that barely moves */
  motionRatio: number | null;
  /** how the similarity moves across the sequence, in points per frame (negative: the kit drifts away from the site) */
  driftPerFrame: number;
  driftTotal: number;
  verdict: PlaybackVerdict;
  /** what the numbers mean, in words a reader can check */
  notes: string[];
  /** how long the scoring took */
  ms: number;
  /** the kernel that did the pixel work */
  engine: { wasmBytes: number; from: 'file' | 'embedded' };
}

export interface PlaybackOptions {
  /** a channel difference above this counts as a changed pixel (default 8) */
  tol?: number;
  /** below this mean luma delta a side is still: nothing moved to compare (default 0.5) */
  still?: number;
  kernel?: MotionKernel;
}

/** Mean, over a list, of the values that exist. */
const mean = (xs: Array<number | null>): number => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
};

/**
 * The playback verdict from two frame sequences. Everything is measured: similarity is SSIM at the same step, motion is the
 * mean luma delta from the frame before, on each side separately, so a kit that is right at rest but frozen while the site
 * moves shows up as a motion ratio near 0 and a drift that leaves the site behind.
 */
export function scorePlayback(site: PlaybackFrame[], kit: PlaybackFrame[], opts: PlaybackOptions = {}): PlaybackReport {
  const t0 = Date.now();
  const kernel = opts.kernel ?? motionKernel();
  const tol = opts.tol ?? 8;
  const still = opts.still ?? 0.5;
  const frames = Math.min(site.length, kit.length);
  const notes: string[] = [];
  const first = site[0] ?? kit[0];
  const report = (verdict: PlaybackVerdict, extra: Partial<PlaybackReport> = {}): PlaybackReport => ({
    frames,
    size: { width: first?.width ?? 0, height: first?.height ?? 0 },
    pairs: [],
    meanSimilarity: 0,
    minSimilarity: 0,
    worstFrame: 0,
    siteMotion: 0,
    kitMotion: 0,
    siteChanged: 0,
    kitChanged: 0,
    motionRatio: null,
    driftPerFrame: 0,
    driftTotal: 0,
    verdict,
    notes,
    ms: Date.now() - t0,
    engine: { wasmBytes: kernel.source.bytes, from: kernel.source.from },
    ...extra,
  });
  if (frames < 1) {
    notes.push('no frames to compare: nothing was captured');
    return report('unreadable');
  }
  const size = `${first?.width}×${first?.height}`;
  const mismatched = [...site, ...kit].find((f) => f.width !== first?.width || f.height !== first?.height);
  if (mismatched) {
    notes.push(`the frames are not the same size (${size} against ${mismatched.width}×${mismatched.height}): nothing can be compared pixel for pixel`);
    return report('unreadable');
  }
  if (frames < 2) {
    notes.push(`one frame only (${size}): similarity can be read, movement across time cannot`);
  }

  const pairs: PlaybackPair[] = [];
  const px = first ? first.width * first.height : 0;
  for (let i = 0; i < frames; i++) {
    const s = site[i] as PlaybackFrame;
    const k = kit[i] as PlaybackFrame;
    const prevS = site[i - 1];
    const prevK = kit[i - 1];
    pairs.push({
      frame: i + 1,
      similarity: kernel.ssim(s.width, s.height, s.rgba, k.rgba),
      changed: px ? kernel.changed(s.width, s.height, s.rgba, k.rgba, tol) / px : 0,
      siteMotion: prevS ? kernel.motion(s.width, s.height, prevS.rgba, s.rgba) : null,
      kitMotion: prevK ? kernel.motion(k.width, k.height, prevK.rgba, k.rgba) : null,
      siteChanged: prevS ? (px ? kernel.changed(s.width, s.height, prevS.rgba, s.rgba, tol) / px : 0) : null,
      kitChanged: prevK ? (px ? kernel.changed(k.width, k.height, prevK.rgba, k.rgba, tol) / px : 0) : null,
    });
  }

  const similarities = pairs.map((p) => p.similarity);
  const meanSimilarity = similarities.reduce((a, b) => a + b, 0) / pairs.length;
  const minSimilarity = Math.min(...similarities);
  const worstFrame = (pairs.find((p) => p.similarity === minSimilarity)?.frame ?? 1) as number;
  const siteMotion = mean(pairs.map((p) => p.siteMotion));
  const kitMotion = mean(pairs.map((p) => p.kitMotion));
  const siteChanged = mean(pairs.map((p) => p.siteChanged));
  const kitChanged = mean(pairs.map((p) => p.kitChanged));
  const motionRatio = siteMotion > still ? kitMotion / siteMotion : null;
  // the line through the per-frame similarities: its slope is what "drifts away" means here
  const n = pairs.length;
  let slope = 0;
  if (n >= 2) {
    const xm = (n + 1) / 2;
    let num = 0;
    let den = 0;
    pairs.forEach((p, i) => {
      const dx = i + 1 - xm;
      num += dx * (p.similarity - meanSimilarity);
      den += dx * dx;
    });
    slope = den ? num / den : 0;
  }
  const driftTotal = n >= 2 ? (similarities[n - 1] as number) - (similarities[0] as number) : 0;

  let verdict: PlaybackVerdict;
  if (siteMotion <= still && kitMotion <= still) verdict = 'static';
  else if (meanSimilarity >= 0.9) verdict = 'matches';
  else if (meanSimilarity >= 0.75) verdict = 'close';
  else verdict = 'off';

  notes.push(
    verdict === 'static'
      ? `both sides are still across ${frames} frame(s) (mean movement ${siteMotion.toFixed(2)} / ${kitMotion.toFixed(2)}): there is no motion here to compare`
      : `similarity ${(meanSimilarity * 100).toFixed(1)}% on average over ${frames} frames, lowest ${(minSimilarity * 100).toFixed(1)}% at frame ${worstFrame}`,
  );
  // the two sequences start from their own page load: a site still inside a long intro reads far from a kit already at rest,
  // and that is a fact about the two states at capture time, not proof the kit is wrong
  notes.push(
    'each sequence was captured after its own page load and settle, so a site still in its intro and a kit already at rest read far apart here even when the kit is right; the motion ratio and the drift say whether the movement itself matches',
  );
  if (motionRatio != null) {
    notes.push(
      motionRatio < 0.5
        ? `the kit moves ${(motionRatio * 100).toFixed(0)}% as much as the site (${kitMotion.toFixed(2)} against ${siteMotion.toFixed(2)} mean luma a step): it is nearly still where the site moves`
        : `the kit moves ${(motionRatio * 100).toFixed(0)}% as much as the site (${kitMotion.toFixed(2)} against ${siteMotion.toFixed(2)} mean luma a step)`,
    );
  }
  if (Math.abs(slope) >= 0.005)
    notes.push(
      `similarity ${slope < 0 ? 'falls' : 'rises'} ${Math.abs(slope * 100).toFixed(2)} point(s) a frame (${(driftTotal * 100).toFixed(1)} points from the first frame to the last): ${
        slope < 0 ? 'the kit drifts away from the site as it plays' : 'the kit settles towards the site as it plays'
      }`,
    );

  return {
    frames,
    size: { width: first?.width ?? 0, height: first?.height ?? 0 },
    pairs,
    meanSimilarity,
    minSimilarity,
    worstFrame,
    siteMotion,
    kitMotion,
    siteChanged,
    kitChanged,
    motionRatio,
    driftPerFrame: slope,
    driftTotal,
    verdict,
    notes,
    ms: Date.now() - t0,
    engine: { wasmBytes: kernel.source.bytes, from: kernel.source.from },
  };
}

/** The report as markdown, for the run folder and for self-check.md. */
export function renderPlaybackMd(r: PlaybackReport, labels: { site?: string; kit?: string } = {}): string {
  const site = labels.site ?? 'live site';
  const kit = labels.kit ?? 'kit';
  const L = ['# Playback (frame by frame)', ''];
  if (r.verdict === 'unreadable') {
    L.push(`- not read: ${r.notes.join('; ') || 'no frames'}`);
    return `${L.join('\n')}\n`;
  }
  const mark = r.verdict === 'matches' ? '✔' : r.verdict === 'close' ? '≈' : '✖';
  L.push(
    `- ${mark} **${r.verdict}**: ${site} against ${kit}, ${r.frames} frame(s) at ${r.size.width}×${r.size.height}, scored by the WASM kernel (${r.engine.from === 'file' ? 'motion.wasm' : 'embedded motion.wasm'}, ${r.engine.wasmBytes} bytes) in ${r.ms} ms`,
    `- similarity: ${(r.meanSimilarity * 100).toFixed(1)}% mean, ${(r.minSimilarity * 100).toFixed(1)}% lowest (frame ${r.worstFrame})`,
    `- movement a step carries: ${site} ${r.siteMotion.toFixed(2)}, ${kit} ${r.kitMotion.toFixed(2)} (mean luma delta 0..255)${r.motionRatio != null ? `; ratio ${r.motionRatio.toFixed(2)}` : ''}`,
    `- pixels changing a step: ${(r.siteChanged * 100).toFixed(1)}% ${site}, ${(r.kitChanged * 100).toFixed(1)}% ${kit}`,
    `- temporal drift: ${(r.driftPerFrame * 100).toFixed(2)} point(s) a frame, ${(r.driftTotal * 100).toFixed(1)} points first to last`,
    '',
  );
  for (const note of r.notes) L.push(`- ${note}`);
  L.push('');
  if (r.pairs.length) {
    L.push('| frame | similar | pixels differ | site move | kit move | site changed | kit changed |', '|---|---|---|---|---|---|---|');
    for (const p of r.pairs)
      L.push(
        `| ${p.frame} | ${(p.similarity * 100).toFixed(1)}% | ${(p.changed * 100).toFixed(1)}% | ${
          p.siteMotion != null ? p.siteMotion.toFixed(2) : '–'
        } | ${p.kitMotion != null ? p.kitMotion.toFixed(2) : '–'} | ${p.siteChanged != null ? `${(p.siteChanged * 100).toFixed(1)}%` : '–'} | ${
          p.kitChanged != null ? `${(p.kitChanged * 100).toFixed(1)}%` : '–'
        } |`,
      );
    L.push('');
  }
  return L.join('\n');
}

/** The one line a run prints about the playback check. */
export function playbackLine(r: PlaybackReport): string {
  if (r.verdict === 'unreadable') return `playback check: not read (${r.notes[0] ?? 'no frames'})`;
  return `playback (${r.frames} frames, site against kit): ${r.verdict} — similarity ${(r.meanSimilarity * 100).toFixed(1)}%, movement kit/site ${
    r.motionRatio != null ? r.motionRatio.toFixed(2) : 'n/a'
  }, ${(r.siteChanged * 100).toFixed(0)}% of the pixels changing a step`;
}

export interface CaptureOptions {
  /** how many frames to take (default 6) */
  frames?: number;
  /** how long between frames, in ms (default 350) */
  intervalMs?: number;
  /** how long to let the page run before the first frame, in ms (default 1500) */
  settleMs?: number;
  /** a hard cap on the whole capture, in ms (default 45000) */
  timeoutMs?: number;
}

/** Take `frames` screenshots of a page that is already loaded and running. */
export async function captureFrames(page: Page, opts: CaptureOptions = {}): Promise<Buffer[]> {
  const n = opts.frames ?? 6;
  const interval = opts.intervalMs ?? 350;
  const shots: Buffer[] = [];
  for (let i = 0; i < n; i++) {
    if (i) await page.waitForTimeout(interval);
    const buf = await page.screenshot({ type: 'png', timeout: 20_000 }).catch(() => null);
    if (!buf) break;
    shots.push(buf);
  }
  return shots;
}

/**
 * Open the live site in a fresh context and take its frames over time. The same viewport and interval the kit is captured
 * with, so the two sequences line up step for step as far as the two can be lined up at all.
 */
export async function captureSiteFrames(
  browser: Browser,
  url: string,
  viewport: { width: number; height: number },
  opts: CaptureOptions = {},
): Promise<Buffer[]> {
  const context = await browser.newContext({ viewport });
  try {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'load', timeout: opts.timeoutMs ?? 45_000 }).catch(() => null);
    await page.waitForTimeout(opts.settleMs ?? 1500);
    return await captureFrames(page, opts);
  } finally {
    await context.close().catch(() => {});
  }
}

/** Open the kit playing back (replay or rebuild) and take its frames over the same interval. */
export async function captureKitFrames(
  browser: Browser,
  base: string,
  program: '__replay' | '__rebuild',
  viewport: { width: number; height: number },
  opts: CaptureOptions = {},
): Promise<Buffer[]> {
  const context = await browser.newContext({ viewport });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      // the preview's own bundler helper (`__name`) must exist in the page or every call throws
      (globalThis as unknown as { __name?: (f: unknown) => unknown }).__name ??= (f: unknown) => f;
    });
    await page.goto(`${base}/preview/index.html#${encodeURIComponent(JSON.stringify({ program, live: true }))}`, {
      waitUntil: 'load',
      timeout: 30_000,
    });
    await page.waitForFunction('window.__deaReady === true', undefined, { timeout: 120_000 }).catch(() => {});
    await page.waitForTimeout(opts.settleMs ?? 1500);
    return await captureFrames(page, opts);
  } finally {
    await context.close().catch(() => {});
  }
}

/** Decode a list of PNG screenshots into frames the kernel reads; a frame that will not decode is left out by name. */
export function decodeFrames(pngs: Buffer[]): { frames: PlaybackFrame[]; skipped: string[] } {
  const frames: PlaybackFrame[] = [];
  const skipped: string[] = [];
  pngs.forEach((png, i) => {
    try {
      const { width, height, rgba } = decodePng(new Uint8Array(png));
      frames.push({ width, height, rgba });
    } catch (e) {
      skipped.push(`frame ${i + 1}: ${(e as Error).message}`);
    }
  });
  return { frames, skipped };
}
