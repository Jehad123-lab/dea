// The 16-cell grid score (P3 of the Playback plan): per frame, where the picture matches and where the kit holds still.
//
// A whole-frame SSIM hides the two failures that matter for a rebuilt animation: a scene that is right in the middle and
// frozen at the edges, and a scene whose motion is the right size but in the wrong place. This module scores the same
// pair of frames on a 16 x 16 grid — 256 cells — so each part of the picture has its own similarity, its own movement on
// each side, and its own verdict: held (the site moved this cell and the kit did not), moved, or still on both.
//
// Everything is measured on the pixels; nothing is inferred from the recording. The cell maths is plain arithmetic and
// the similarity is the same WASM SSIM the whole-frame score uses, run on each cell's own pixels.

import { type MotionKernel, motionKernel } from '../wasm/motion.ts';

export interface GridFrame {
  width: number;
  height: number;
  rgba: Uint8Array;
}

/** cells per axis: 16, the grid the plan asks for */
export const GRID_CELLS = 16;

export interface CellBox {
  /** column and row in the grid, 0-based */
  cx: number;
  cy: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The 16 x 16 cells of a w x h frame; pixel bounds are floored so the cells tile the frame exactly. */
export function cellBoxes(width: number, height: number, cells = GRID_CELLS): CellBox[] {
  const boxes: CellBox[] = [];
  for (let cy = 0; cy < cells; cy++) {
    const y0 = Math.floor((cy * height) / cells);
    const y1 = Math.floor(((cy + 1) * height) / cells);
    for (let cx = 0; cx < cells; cx++) {
      const x0 = Math.floor((cx * width) / cells);
      const x1 = Math.floor(((cx + 1) * width) / cells);
      boxes.push({ cx, cy, x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) });
    }
  }
  return boxes;
}

/** One cell's pixels as a frame of their own (row by row, so the WASM kernel can read them). */
export function cropCell(f: GridFrame, b: CellBox): GridFrame {
  const w = b.w;
  const h = b.h;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const from = ((b.y + y) * f.width + b.x) * 4;
    out.set(f.rgba.subarray(from, from + w * 4), y * w * 4);
  }
  return { width: w, height: h, rgba: out };
}

/** Mean absolute luma difference inside a cell, 0..255 — the same measure the whole-frame movement uses. */
export function cellMotion(a: GridFrame, b: GridFrame, box: CellBox): number {
  const w = box.w;
  const h = box.h;
  if (!w || !h) return 0;
  let sum = 0;
  for (let y = 0; y < h; y++) {
    let ia = ((box.y + y) * a.width + box.x) * 4;
    let ib = ((box.y + y) * b.width + box.x) * 4;
    for (let x = 0; x < w; x++, ia += 4, ib += 4) {
      const la = 0.2126 * a.rgba[ia] + 0.7152 * a.rgba[ia + 1] + 0.0722 * a.rgba[ia + 2];
      const lb = 0.2126 * b.rgba[ib] + 0.7152 * b.rgba[ib + 1] + 0.0722 * b.rgba[ib + 2];
      sum += Math.abs(la - lb);
    }
  }
  return sum / (w * h);
}

export interface GridFrameScore {
  /** 1-based */
  frame: number;
  width: number;
  height: number;
  /** SSIM of the site's and the kit's cell, 0..1, in row-major grid order */
  ssim: number[];
  mean: number;
  min: number;
  /** the cell with the lowest similarity */
  worst: { cx: number; cy: number };
  /** per-cell movement since the side's previous frame, 0..255 (null on the first frame) */
  siteMotion: number[] | null;
  kitMotion: number[] | null;
  /** cells the site moved and the kit did not */
  held: number;
  /** cells the site moved */
  moved: number;
  /** held / moved, 0..1 (0 when the site did not move at all) */
  heldRatio: number;
  /** false when the pair is too different to compare: its held/moved cells are not counted in the summary */
  comparable: boolean;
  /** one side is one flat colour: a canvas that never drew (blank frames score high SSIM, so they are named, not read) */
  blankSite?: boolean;
  blankKit?: boolean;
  /**
   * P3 (Round 80): the site is scrolled past where the kit's page can go, so the difference is missing coverage, not a kit
   * that held still. Its pair is shown but not counted.
   */
  outOfRange?: boolean;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Mean luma and spread inside a region of a frame (the canvas), clamped to the frame's own bounds. */
export function regionStats(f: GridFrame, r: Rect | null | undefined): { mean: number; spread: number } | null {
  if (!r) return null;
  const x0 = Math.max(0, Math.round(r.x));
  const y0 = Math.max(0, Math.round(r.y));
  const x1 = Math.min(f.width, Math.round(r.x + r.w));
  const y1 = Math.min(f.height, Math.round(r.y + r.h));
  if (x1 - x0 < 4 || y1 - y0 < 4) return null;
  let sum = 0;
  let sum2 = 0;
  let n = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const j = (y * f.width + x) * 4;
      const l = 0.2126 * f.rgba[j] + 0.7152 * f.rgba[j + 1] + 0.0722 * f.rgba[j + 2];
      sum += l;
      sum2 += l * l;
      n++;
    }
  const mean = sum / n;
  return { mean, spread: Math.sqrt(Math.max(0, sum2 / n - mean * mean)) };
}

/** Mean luma and its standard deviation: a spread near 0 is one flat colour (a canvas that never drew) */
export function lumaStats(f: GridFrame): { mean: number; spread: number } {
  const n = f.width * f.height;
  if (!n) return { mean: 0, spread: 0 };
  let sum = 0;
  let sum2 = 0;
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    const l = 0.2126 * f.rgba[j] + 0.7152 * f.rgba[j + 1] + 0.0722 * f.rgba[j + 2];
    sum += l;
    sum2 += l * l;
  }
  const mean = sum / n;
  return { mean, spread: Math.sqrt(Math.max(0, sum2 / n - mean * mean)) };
}

const lumaSpread = (f: GridFrame): number => lumaStats(f).spread;

export interface GridScoreOptions {
  cells?: number;
  /** below this mean luma delta a cell is still (default 0.25) */
  still?: number;
  /** at or above this the site's cell moved (default 1) */
  move?: number;
  /** a side whose luma spread is under this is one flat colour, a canvas that never drew (default 1.5) */
  flat?: number;
  /**
   * where each side's canvas is (CSS px in the screenshot). A page can carry header text over an empty canvas, so a flat
   * whole page is not the test; inside the canvas it is. Blankness is read there when a region is given.
   */
  regions?: { site?: Rect | null; kit?: Rect | null };
  /**
   * a frame whose mean similarity is below this is not a comparable pair: the two sides are showing different pictures
   * (different moments of an intro, a loader against the hero), and a cell that "held" there says nothing (default 0.5)
   */
  aligned?: number;
  /**
   * P3 (Round 80): frames whose pair must not be read as held/moved because the sides are not showing the same part of the
   * page (the site scrolled past the kit's page). Indexed like the frames handed in.
   */
  exclude?: boolean[];
  kernel?: MotionKernel;
}

/** Score one pair of frames on the grid, with the movement of each side since its own previous frame. */
export function scoreGridPair(
  site: GridFrame,
  kit: GridFrame,
  prev: { site?: GridFrame | null; kit?: GridFrame | null } = {},
  opts: GridScoreOptions = {},
): GridFrameScore {
  const cells = opts.cells ?? GRID_CELLS;
  const still = opts.still ?? 0.25;
  const move = opts.move ?? 1;
  const kernel = opts.kernel ?? motionKernel();
  const boxes = cellBoxes(site.width, site.height, cells);
  const ssim: number[] = [];
  const siteMotion: number[] | null = prev.site ? [] : null;
  const kitMotion: number[] | null = prev.kit ? [] : null;
  for (const b of boxes) {
    if (!b.w || !b.h) {
      ssim.push(0);
      siteMotion?.push(0);
      kitMotion?.push(0);
      continue;
    }
    const a = cropCell(site, b);
    const c = cropCell(kit, b);
    ssim.push(kernel.ssim(b.w, b.h, a.rgba, c.rgba));
    if (prev.site) siteMotion?.push(cellMotion(prev.site, site, b));
    if (prev.kit) kitMotion?.push(cellMotion(prev.kit, kit, b));
  }
  let min = 1;
  let worst = { cx: 0, cy: 0 };
  let sum = 0;
  ssim.forEach((v, i) => {
    sum += v;
    if (v < min) {
      min = v;
      worst = { cx: boxes[i].cx, cy: boxes[i].cy };
    }
  });
  let held = 0;
  let moved = 0;
  if (siteMotion && kitMotion) {
    siteMotion.forEach((sm, i) => {
      if (sm >= move) {
        moved++;
        if ((kitMotion[i] ?? 0) < still) held++;
      }
    });
  }
  return {
    frame: 0,
    width: site.width,
    height: site.height,
    ssim,
    mean: ssim.length ? sum / ssim.length : 0,
    min,
    worst,
    siteMotion,
    kitMotion,
    held,
    moved,
    heldRatio: moved ? held / moved : 0,
    comparable: (ssim.length ? sum / ssim.length : 0) >= (opts.aligned ?? 0.5),
  };
}

export interface GridModeSummary {
  frames: number;
  /** the size most frames were taken at (the last one when they differ) */
  size: { width: number; height: number };
  /** mean over frames and cells */
  cellSsim: number;
  /** mean of each frame's whole-frame mean */
  meanSsim: number;
  minSsim: number;
  worstFrame: number;
  worstCell: { cx: number; cy: number };
  /** mean movement a step carries, per side, 0..255 */
  siteMotion: number;
  kitMotion: number;
  /** kit movement over site movement (null when the site did not move) */
  motionRatio: number | null;
  /** cells held, summed over frames that had a previous frame */
  held: number;
  moved: number;
  /** held / moved over the whole sequence, 0..1 */
  heldRatio: number;
  /** frames where the kit held at least half the cells the site moved */
  heldFrames: number;
  /** frames with a previous frame the site did not move in (nothing to hold) */
  stillFrames: number;
  /** frames whose size differs from the one before them: their movement is not compared across the resize */
  resized: number;
  /** frames whose pair was alike enough to read held cells from (mean similarity at or above `aligned`) */
  comparable: number;
  /** frames the two sides were not showing the same picture on: their held cells are not counted */
  incomparable: number;
  /** frames with a blank side (a canvas that never drew) */
  blank: number;
  /** P3 (Round 80): frames the site scrolled past the kit's page in (shown, not counted as held) */
  outOfRange?: number;
  engine: { wasmBytes: number; from: 'file' | 'embedded' };
}

export interface GridSequence {
  score: GridFrameScore[];
  summary: GridModeSummary;
}

/**
 * Score two frame sequences on the grid, frame by frame and in total. Frames of different sizes are each scored against
 * their own partner (both sides were driven to the same viewport), but movement is only read between two frames of the
 * same size — a resize is a new frame, not motion.
 */
export function scoreGridSequence(siteFrames: GridFrame[], kitFrames: GridFrame[], opts: GridScoreOptions = {}): GridSequence {
  const n = Math.min(siteFrames.length, kitFrames.length);
  const kernel = opts.kernel ?? motionKernel();
  const aligned = opts.aligned ?? 0.5;
  const score: GridFrameScore[] = [];
  let resized = 0;
  for (let i = 0; i < n; i++) {
    const s = siteFrames[i];
    const k = kitFrames[i];
    if (s.width !== k.width || s.height !== k.height) continue; // cannot happen when the script drove both sides; never guessed
    const prevS = i > 0 ? siteFrames[i - 1] : null;
    const prevK = i > 0 ? kitFrames[i - 1] : null;
    const sameS = prevS && prevS.width === s.width && prevS.height === s.height ? prevS : null;
    const sameK = prevK && prevK.width === k.width && prevK.height === k.height ? prevK : null;
    if (i > 0 && sameS !== prevS) resized++;
    const f = scoreGridPair(s, k, { site: sameS, kit: sameK }, opts);
    f.frame = i + 1;
    // Is the pair showing the same thing? Yes when the kit matches the site now, and also when it matches what the site
    // showed one step ago: a kit holding its previous frame is the failure this grid exists to catch, not a bad pair. A
    // kit showing an unrelated picture (a loader against a hero) matches neither and its held cells are not read.
    const now = kernel.ssim(s.width, s.height, s.rgba, k.rgba);
    const before = sameS ? kernel.ssim(s.width, s.height, sameS.rgba, k.rgba) : 0;
    const flatBar = opts.flat ?? 1.5;
    f.blankSite = (regionStats(s, opts.regions?.site)?.spread ?? lumaSpread(s)) < flatBar;
    f.blankKit = (regionStats(k, opts.regions?.kit)?.spread ?? lumaSpread(k)) < flatBar;
    f.outOfRange = Boolean(opts.exclude?.[i]);
    f.comparable = !f.outOfRange && !f.blankSite && !f.blankKit && (now >= aligned || before >= aligned);
    score.push(f);
  }
  const means = score.map((f) => f.mean);
  const meanSsim = means.length ? means.reduce((a, b) => a + b, 0) / means.length : 0;
  const cellSsim =
    score.length && score[0].ssim.length ? score.reduce((acc, f) => acc + f.ssim.reduce((x, y) => x + y, 0), 0) / (score.length * score[0].ssim.length) : 0;
  let minSsim = 1;
  let worstFrame = 0;
  let worstCell = { cx: 0, cy: 0 };
  for (const f of score) {
    if (f.mean < minSsim) {
      minSsim = f.mean;
      worstFrame = f.frame;
      worstCell = f.worst;
    }
  }
  const motionOf = (key: 'siteMotion' | 'kitMotion'): number => {
    const vals: number[] = [];
    for (const f of score) for (const v of f[key] ?? []) vals.push(v);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  };
  const siteMotion = motionOf('siteMotion');
  const kitMotion = motionOf('kitMotion');
  const held = score.filter((f) => f.comparable).reduce((a, f) => a + f.held, 0);
  const moved = score.filter((f) => f.comparable).reduce((a, f) => a + f.moved, 0);
  const last = score[score.length - 1];
  return {
    score,
    summary: {
      frames: score.length,
      size: last ? { width: last.width, height: last.height } : { width: siteFrames[0]?.width ?? 0, height: siteFrames[0]?.height ?? 0 },
      cellSsim,
      meanSsim,
      minSsim: score.length ? minSsim : 0,
      worstFrame,
      worstCell,
      siteMotion,
      kitMotion,
      motionRatio: siteMotion > (opts.still ?? 0.25) ? kitMotion / siteMotion : null,
      held,
      moved,
      heldRatio: moved ? held / moved : 0,
      heldFrames: score.filter((f) => f.comparable && f.moved > 0 && f.heldRatio >= 0.5).length,
      stillFrames: score.filter((f) => f.siteMotion && f.moved === 0).length,
      resized,
      comparable: score.filter((f) => f.comparable).length,
      incomparable: score.filter((f) => !f.comparable).length,
      blank: score.filter((f) => f.blankSite || f.blankKit).length,
      outOfRange: score.filter((f) => f.outOfRange).length,
      engine: { wasmBytes: kernel.source.bytes, from: kernel.source.from },
    },
  };
}

/** The cells that never match on any frame: named by grid position, so a report can point at them. */
export function worstCells(score: GridFrameScore[], count = 5): Array<{ cx: number; cy: number; ssim: number }> {
  if (!score.length) return [];
  const cells = score[0].ssim.length;
  const sums = new Array<number>(cells).fill(0);
  for (const f of score) for (let i = 0; i < cells && i < f.ssim.length; i++) sums[i] += f.ssim[i];
  return sums
    .map((s, i) => ({ cx: i % GRID_CELLS, cy: Math.floor(i / GRID_CELLS), ssim: s / score.length }))
    .sort((a, b) => a.ssim - b.ssim)
    .slice(0, count);
}
