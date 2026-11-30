// Frame-by-frame self-check: after the kit is rendered (and after any asset recovery), DEA looks at every rendered frame
// and says whether it is a picture at all — a blank frame, a flat fill, a frame stuck to the one before it, a frame that
// failed to draw — and whether that means the kit has to be built once more. Pure statistics in, a verdict out; the one
// browser helper reads the numbers from the rendered PNGs.

import type { Page } from 'playwright';
import type { PlaybackReport } from './motion.ts';
import { renderPlaybackMd } from './motion.ts';

/** What one rendered frame looks like, as numbers. */
export interface FrameObservation {
  /** rebuild, replay, scene, stop-3, ... */
  name: string;
  /** the data URL the preview was captured as, when present */
  png?: string;
  /** mean luma 0..255 */
  mean?: number;
  /** standard deviation of luma: 0 is a flat fill */
  spread?: number;
  /** share of pixels that are near black (luma < 8) */
  dark?: number;
  /** 8×8 difference hash, as 16 hex chars */
  hash?: string;
  /** encoded size of the PNG */
  bytes?: number;
  /** the preview page's own error, when the kit failed to draw */
  error?: string;
}

/** Round 73: the frame name a module preview carries (the preview's program parameter is a shader module name) */
export const MODULE_PREVIEW = ' (module preview)';
export function isModulePreview(name: string): boolean {
  return name.endsWith(MODULE_PREVIEW);
}

export type FrameIssueCode = 'error' | 'blank' | 'flat' | 'stuck' | 'black' | 'white' | 'missing' | 'tiny';

export interface FrameFinding {
  name: string;
  code: FrameIssueCode;
  severity: 'error' | 'warn';
  detail: string;
}

export interface FrameCheckReport {
  checked: number;
  ok: boolean;
  findings: FrameFinding[];
  /** frames that are a picture with content */
  good: number;
  /** frames that failed to draw at all */
  failed: number;
  /** frames that repeat the one before them (a broken clock or a frozen scene) */
  stuck: number;
  /** blank/black/white/flat frames */
  blank: number;
  ms: number;
}

export interface FrameCheckOptions {
  /** a frame whose luma spread is under this is one flat colour (default 1.5) */
  flatSpread?: number;
  /** a frame whose mean luma is under this is black (default 3) */
  blackMean?: number;
  /** a frame whose mean luma is over this is white (default 252) */
  whiteMean?: number;
  /** two frames whose hashes differ in fewer than this many of 64 bits are the same picture (default 2) */
  stuckBits?: number;
  /** frames that are allowed to be identical (a still page with one frame) */
  allowStill?: boolean;
}

function hamming(a: string, b: string): number {
  if (!a || !b || a.length !== b.length) return 64;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = Number.parseInt(a[i], 16) ^ Number.parseInt(b[i], 16);
    while (x) {
      d += x & 1;
      x >>= 1;
    }
  }
  return d;
}

/**
 * The per-frame verdict. A frame with an error from the preview page failed; a frame with no pixels is missing; a frame
 * that is one flat colour, all black or all white is blank; and a frame that repeats its predecessor (while the others
 * change) is stuck. `stuck` needs at least three frames, so a single still page is never called broken.
 */
export function checkFrames(frames: FrameObservation[], opts: FrameCheckOptions = {}): FrameCheckReport {
  const t0 = Date.now();
  const flatSpread = opts.flatSpread ?? 1.5;
  const blackMean = opts.blackMean ?? 3;
  const whiteMean = opts.whiteMean ?? 252;
  const stuckBits = opts.stuckBits ?? 2;
  const findings: FrameFinding[] = [];
  let blank = 0;
  let stuck = 0;
  let failed = 0;
  const usable = frames.filter((f) => !f.error);
  for (const f of frames) {
    if (f.error) {
      failed++;
      findings.push({ name: f.name, code: 'error', severity: 'error', detail: f.error.slice(0, 200) });
      continue;
    }
    if (f.mean == null || f.spread == null) {
      findings.push({ name: f.name, code: 'missing', severity: 'error', detail: 'the frame has no pixels to check (the preview never drew)' });
      blank++;
      continue;
    }
    // Round 73/76: a module preview draws one shader module alone as the page background, with null samplers and the trace's
    // last uniform values. Black, white or flat is expected there and is not a broken pass, so it is a warning, never a
    // blank, and never asks for a rebuild (igloo.inc's MousePosProgressProgress2Shader flat; lusion.co's ShaderMaterial white
    // at mean luma 252.9 was still an error in Round 73, caught by the white test before the exemption)
    if (isModulePreview(f.name)) {
      const look =
        f.mean <= blackMean
          ? { code: 'black' as const, what: `black (mean luma ${f.mean.toFixed(1)})` }
          : f.mean >= whiteMean
            ? { code: 'white' as const, what: `white (mean luma ${f.mean.toFixed(1)})` }
            : f.spread < flatSpread
              ? { code: 'flat' as const, what: `one flat colour (luma spread ${f.spread.toFixed(2)})` }
              : null;
      if (look)
        findings.push({
          name: f.name,
          code: look.code,
          severity: 'warn',
          detail: `${look.what}: a shader module drawn alone with null samplers and the trace's last uniform values, not a graph pass`,
        });
      continue;
    }
    if (f.bytes != null && f.bytes < 2000 && f.spread < flatSpread) {
      findings.push({ name: f.name, code: 'tiny', severity: 'warn', detail: `${f.bytes} byte image: almost nothing was drawn` });
    }
    if (f.mean <= blackMean) {
      blank++;
      findings.push({ name: f.name, code: 'black', severity: 'error', detail: `the frame is black (mean luma ${f.mean.toFixed(1)})` });
      continue;
    }
    if (f.mean >= whiteMean) {
      blank++;
      findings.push({ name: f.name, code: 'white', severity: 'error', detail: `the frame is white (mean luma ${f.mean.toFixed(1)})` });
      continue;
    }
    if (f.spread < flatSpread) {
      blank++;
      findings.push({ name: f.name, code: 'flat', severity: 'error', detail: `the frame is one flat colour (luma spread ${f.spread.toFixed(2)})` });
    }
  }
  // stuck frames: the same picture as the one before, while the sequence as a whole does move
  const withHash = usable.filter((f) => f.hash);
  const moving = new Set(withHash.map((f) => f.hash)).size > 1;
  if (withHash.length >= 3 && (moving || opts.allowStill === false)) {
    for (let i = 1; i < withHash.length; i++) {
      const d = hamming(withHash[i - 1].hash ?? '', withHash[i].hash ?? '');
      if (d <= stuckBits) {
        stuck++;
        findings.push({
          name: withHash[i].name,
          code: 'stuck',
          severity: 'warn',
          detail: `the same picture as ${withHash[i - 1].name} (${d} of 64 bits differ): a frozen clock, a still scene or a frame that did not advance`,
        });
      }
    }
  }
  const errors = findings.filter((f) => f.severity === 'error').length;
  return {
    checked: frames.length,
    ok: errors === 0,
    findings,
    good: frames.length - failed - blank,
    failed,
    stuck,
    blank,
    ms: Date.now() - t0,
  };
}

/**
 * Read the numbers for a list of rendered frames in the preview browser: luma mean, spread, dark share, and an 8×8
 * difference hash, at 64×40 so the read is cheap even for a page of frames.
 */
export async function frameStats(page: Page, frames: Array<{ name: string; png: string; error?: string }>): Promise<FrameObservation[]> {
  const out: FrameObservation[] = [];
  for (const f of frames) {
    if (f.error) {
      out.push({ name: f.name, error: f.error, ...(f.png ? { png: f.png } : {}) });
      continue;
    }
    const stat = await page
      .evaluate(async (src: string) => {
        const im = await new Promise<HTMLImageElement>((res, rej) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = () => rej(new Error('image did not load'));
          i.src = src;
        });
        const W = 64;
        const H = 40;
        const c = document.createElement('canvas');
        c.width = W;
        c.height = H;
        const ctx = c.getContext('2d') as CanvasRenderingContext2D;
        ctx.drawImage(im, 0, 0, W, H);
        const d = ctx.getImageData(0, 0, W, H).data;
        const lum = new Float64Array(W * H);
        let sum = 0;
        let dark = 0;
        for (let i = 0, k = 0; i < d.length; i += 4, k++) {
          const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          lum[k] = y;
          sum += y;
          if (y < 8) dark++;
        }
        const mean = sum / (W * H);
        let varSum = 0;
        for (let i = 0; i < lum.length; i++) varSum += (lum[i] - mean) ** 2;
        // 8×8 difference hash: each bit says whether the left cell is brighter than the right one
        const gw = 9;
        const gh = 8;
        const cell = (gx: number, gy: number) => {
          let s = 0;
          let n = 0;
          const x0 = Math.floor((gx * W) / gw);
          const x1 = Math.floor(((gx + 1) * W) / gw);
          const y0 = Math.floor((gy * H) / gh);
          const y1 = Math.floor(((gy + 1) * H) / gh);
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) (s += lum[y * W + x]), n++;
          return n ? s / n : 0;
        };
        let bits = '';
        for (let gy = 0; gy < gh; gy++) {
          for (let gx = 0; gx < gw - 1; gx++) bits += cell(gx, gy) > cell(gx + 1, gy) ? '1' : '0';
        }
        let hex = '';
        for (let i = 0; i < 64; i += 4) hex += Number.parseInt(bits.slice(i, i + 4), 2).toString(16);
        return { mean, spread: Math.sqrt(varSum / lum.length), dark: dark / (W * H), hash: hex, w: im.naturalWidth, h: im.naturalHeight };
      }, f.png)
      .catch((e) => ({ error: String((e as Error).message).slice(0, 160) }));
    if ('error' in stat) out.push({ name: f.name, error: stat.error, ...(f.png ? { png: f.png } : {}) });
    else
      out.push({
        name: f.name,
        mean: stat.mean,
        spread: stat.spread,
        dark: stat.dark,
        hash: stat.hash,
        bytes: Math.round((f.png.length * 3) / 4),
        ...(f.png ? { png: f.png } : {}),
      });
  }
  return out;
}

/** A rebuild decision, with the reasons a run can print. */
export interface RebuildDecision {
  rebuild: boolean;
  reasons: string[];
}

/**
 * Should the kit be built once more? Yes when the asset recovery changed bytes it was built from (a fetched or repaired
 * file), or when a frame check found a frame that is not a picture (blank, failed, stuck). A warning-only check (a
 * single stuck frame among moving ones) does not trigger a rebuild.
 */
export function shouldRebuild(input: {
  recovery?: { fetched: number; recovered: number } | null;
  frames?: FrameCheckReport | null;
  /** a quick run never rebuilds: it is a rough first look */
  quick?: boolean;
  /** how many rebuilds DEA has already done for this kit (default 0); one is the cap */
  rebuilt?: number;
  maxRebuilds?: number;
}): RebuildDecision {
  const reasons: string[] = [];
  if (input.quick) return { rebuild: false, reasons: ['quick run: the self-check reports but never rebuilds'] };
  if ((input.rebuilt ?? 0) >= (input.maxRebuilds ?? 1)) return { rebuild: false, reasons: ['a rebuild already ran for this kit'] };
  if (input.recovery && (input.recovery.fetched > 0 || input.recovery.recovered > 0)) {
    reasons.push(`${input.recovery.fetched} asset(s) fetched and ${input.recovery.recovered} repaired: the rebuild has to read the new bytes`);
  }
  const errs = (input.frames?.findings ?? []).filter((f) => f.severity === 'error');
  if (errs.length) {
    const byCode = [...new Set(errs.map((f) => f.code))];
    reasons.push(
      `${errs.length} frame problem(s) (${byCode.join(', ')}): ${errs
        .slice(0, 3)
        .map((f) => `${f.name}: ${f.detail}`)
        .join('; ')}`,
    );
  }
  return { rebuild: reasons.length > 0, reasons };
}

/** The report as markdown, for the run folder. */
export function renderFrameCheckMd(r: FrameCheckReport, decision?: RebuildDecision, playback?: PlaybackReport | null): string {
  const L = [
    '# Frame check',
    '',
    `- ${r.checked} frame(s) checked: ${r.good} with a picture, ${r.blank} blank, ${r.stuck} stuck, ${r.failed} failed`,
    `- ${r.ok ? 'every frame is a picture' : `${r.findings.filter((f) => f.severity === 'error').length} frame(s) need a rebuild`}`,
    '',
  ];
  if (r.findings.length) {
    L.push('| frame | issue | what |', '|---|---|---|');
    for (const f of r.findings) L.push(`| ${f.name} | ${f.code} (${f.severity}) | ${f.detail} |`);
    L.push('');
  }
  if (decision) {
    L.push(`## Rebuild: ${decision.rebuild ? 'yes' : 'no'}`, '');
    for (const why of decision.reasons) L.push(`- ${why}`);
    L.push('');
  }
  if (playback) L.push(renderPlaybackMd(playback).replace(/^# Playback \(frame by frame\)\n\n/, '## Playback (the site against the kit, frame by frame)\n\n'));
  return L.join('\n');
}
