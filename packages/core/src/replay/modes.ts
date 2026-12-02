// Motion on the same clock, mode by mode (P3 of the Playback plan).
//
// This is the comparison the plan asks for: the live site and the built kit are each opened once, both are put on the same
// shared clock, frozen, and then driven through the same three input scripts — idle, pointer, scroll. Every screenshot is
// taken after the same number of fixed steps on both sides, so the frame at step 4 on the site and the frame at step 4 on
// the kit are the same moment of page time. Each pair is scored on a 16 x 16 grid: how alike the cells are (SSIM), how much
// each side moved in them, and how many cells the site moved while the kit held them still.
//
// What is measured: the pixels, the clock's own steps, and the input events the browser delivered. What is DEA's: the
// script and the grid. A comparison that could not be run says so; it is never filled in with a guess.

import type { Browser, BrowserContext, Page } from 'playwright';
import { decodeFrames, type PlaybackFrame } from '../extract/motion.ts';
import { decodePng } from '../extract/png.ts';
import { type ClockState, clockLine, freezeClock, installSharedClock, readClock, SHARED_CLOCK_STEP_MS } from './clock.ts';
import { GRID_CELLS, type GridModeSummary, type Rect, scoreGridSequence } from './grid.ts';
import { INPUT_MODES, type InputMode, inputScript, type ModePlan, modePlan, runInputScript, scriptInputs, scriptLine } from './inputscript.ts';

export interface ModeScore {
  mode: InputMode;
  plan: ModePlan;
  /** the inputs the script sent on both sides */
  inputs: { pointer: number; wheel: number; resize: number };
  /** frames compared (both sides) */
  frames: number;
  /** the clock after the last step of this mode */
  clock: ClockState | null;
  grid: GridModeSummary;
  /** each frame's own numbers, in order */
  perFrame: Array<{ frame: number; mean: number; min: number; held: number; moved: number; comparable: boolean }>;
  notes: string[];
  ms: number;
}

export interface MotionModesReport {
  site: string;
  kit: 'rebuild' | 'replay';
  grid: number;
  clock: { stepMs: number; ticksPerShot: number; shots: number; modes: number };
  siteClock: ClockState | null;
  kitClock: ClockState | null;
  modes: ModeScore[];
  /** the site's own console errors and page errors while the scripts ran, and the kit's */
  console: { site: string[]; kit: string[] };
  notes: string[];
  ms: number;
}

export interface CompareOptions {
  url: string;
  /** where the kit's preview is served from (a local static server) */
  kitBase: string;
  program: '__rebuild' | '__replay';
  viewport: { width: number; height: number };
  modes?: InputMode[];
  stepMs?: number;
  ticksPerShot?: number;
  shots?: number;
  /** how long each side gets to settle after load, in real ms (default 3000) */
  settleMs?: number;
  /** how long the live site gets (default: settleMs). A site with a long preloader needs more; the report says both. */
  siteSettleMs?: number;
  /** stop the whole comparison after this many ms (default 240 s) */
  timeoutMs?: number;
  /** write every captured frame here (mode-site-N.png / mode-kit-N.png), for looking at a surprising score */
  dumpDir?: string;
  onProgress?: (s: string) => void;
}

/** The three modes, in their plan form, as the report's header describes them. */
export function defaultPlans(opts: { stepMs?: number; ticksPerShot?: number; shots?: number; viewport?: { width: number; height: number } } = {}): ModePlan[] {
  return INPUT_MODES.map((m) => modePlan(m, opts));
}

interface SideRun {
  pngs: Array<Buffer | null>;
  states: ClockState[];
  plan: ModePlan;
}

/** Open one page with the shared clock installed before its scripts, let it settle, and freeze it. */
async function openWithClock(
  browser: Browser,
  url: string,
  viewport: { width: number; height: number },
  opts: { kit: boolean; settleMs: number; label: string },
): Promise<{ context: BrowserContext; page: Page; console: string[] }> {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200));
  });
  page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${String(e.message).slice(0, 200)}`));
  if (opts.kit) {
    await page.addInitScript(() => {
      // the preview's own bundler helper (`__name`) must exist in the page or every call throws
      (globalThis as unknown as { __name?: (f: unknown) => unknown }).__name ??= (f: unknown) => f;
    });
  }
  await installSharedClock(page, { stepMs: SHARED_CLOCK_STEP_MS, label: opts.label });
  await page.goto(url, { waitUntil: 'load', timeout: 60_000 }).catch(() => null);
  if (opts.kit) await page.waitForFunction('window.__deaReady === true', undefined, { timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(opts.settleMs);
  if (opts.kit) await waitForDrawing(page, 25_000);
  await freezeClock(page);
  return { context, page, console: consoleErrors };
}

/**
 * Wait until the kit has drawn something: a rebuild uploads its textures and compiles its shaders after it mounts, and a
 * kit frozen before that is a blank canvas a comparison would score as "held" when it was never drawn. Reads the canvas
 * it draws into (through a clipped screenshot, with DEA's own PNG decoder) until the picture stops being one flat colour.
 */
async function waitForDrawing(page: Page, timeoutMs: number): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const box = await page
      .evaluate(() => {
        const c = document.querySelector('canvas');
        if (!c) return null;
        const r = c.getBoundingClientRect();
        return r.width >= 8 && r.height >= 8 ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
      })
      .catch(() => null);
    if (box) {
      const png = await page.screenshot({ type: 'png', clip: box }).catch(() => null);
      if (png) {
        try {
          const { width, height, rgba } = decodePng(new Uint8Array(png));
          let sum = 0;
          let sum2 = 0;
          const n = width * height;
          for (let i = 0; i < n; i++) {
            const l = 0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2];
            sum += l;
            sum2 += l * l;
          }
          const mean = sum / n;
          const spread = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
          if (spread > 3) return true;
        } catch {
          /* a screenshot that will not decode is retried like a blank one */
        }
      }
    }
    await page.waitForTimeout(500);
  }
  return false;
}

/**
 * Run the three input scripts on both sides and score them. One page per side: the site is loaded once and the kit once,
 * and each mode starts from the top of the page with the pointer parked, so the modes differ only by the input they send.
 */
export async function compareModes(browser: Browser, opts: CompareOptions): Promise<MotionModesReport> {
  const t0 = Date.now();
  const modes = opts.modes ?? INPUT_MODES;
  const planOpts = { stepMs: opts.stepMs, ticksPerShot: opts.ticksPerShot, shots: opts.shots, viewport: opts.viewport };
  const say = opts.onProgress ?? (() => {});
  const settleMs = opts.settleMs ?? 3000;
  const siteSettleMs = opts.siteSettleMs ?? settleMs;
  const notes: string[] = [];
  const site = await openWithClock(browser, opts.url, opts.viewport, { kit: false, settleMs: siteSettleMs, label: 'site' });
  const kitUrl = `${opts.kitBase}/preview/index.html#${encodeURIComponent(JSON.stringify({ program: opts.program, live: true }))}`;
  const kit = await openWithClock(browser, kitUrl, opts.viewport, { kit: true, settleMs, label: 'kit' });
  const scores: ModeScore[] = [];
  // read at the end: the clock that matters is the one after every mode took its steps, not the one at freeze
  let siteClock: ClockState | null = null;
  let kitClock: ClockState | null = null;
  try {
    for (const mode of modes) {
      const tm = Date.now();
      const steps = inputScript(mode, planOpts);
      const plan = modePlan(mode, planOpts);
      say(`motion modes ${mode}: ${scriptLine(plan)}`);
      // both sides start this mode at the top of the page, pointer parked, at the run's viewport
      for (const side of [site.page, kit.page]) {
        await side.setViewportSize(opts.viewport);
        await side.evaluate(() => {
          const w = window as unknown as { scrollTo?: (x: number, y: number) => void };
          if (w.scrollTo) w.scrollTo(0, 0);
        });
        await side.mouse.move(Math.round(opts.viewport.width / 2), Math.round(opts.viewport.height / 2));
      }
      // the site's steps are taken first, then the kit's, but both are the same fixed steps of their own frozen clocks
      const canvasOf = async (page: Page): Promise<Rect | null> =>
        page
          .evaluate(() => {
            const c = document.querySelector('canvas');
            if (!c) return null;
            const r = c.getBoundingClientRect();
            return r.width >= 8 && r.height >= 8 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
          })
          .catch(() => null);
      const siteRun: SideRun = await runInputScript(site.page, steps, { mode, plan, viewport: opts.viewport });
      const kitRun: SideRun = await runInputScript(kit.page, steps, { mode, plan, viewport: opts.viewport });
      if (opts.dumpDir) {
        const { writeFile, mkdir } = await import('node:fs/promises');
        await mkdir(opts.dumpDir, { recursive: true });
        for (const [side, run] of [
          ['site', siteRun],
          ['kit', kitRun],
        ] as const)
          for (let i = 0; i < run.pngs.length; i++) if (run.pngs[i]) await writeFile(`${opts.dumpDir}/${mode}-${side}-${i + 1}.png`, run.pngs[i] as Buffer);
      }
      const siteDecoded = decodeFrames(siteRun.pngs.filter((p): p is Buffer => Boolean(p)));
      const kitDecoded = decodeFrames(kitRun.pngs.filter((p): p is Buffer => Boolean(p)));
      for (const s of [...siteDecoded.skipped, ...kitDecoded.skipped]) notes.push(`${mode}: frame not read — ${s}`);
      const frames = Math.min(siteDecoded.frames.length, kitDecoded.frames.length);
      const grid = scoreGridSequence(siteDecoded.frames as PlaybackFrame[], kitDecoded.frames as PlaybackFrame[], {
        regions: { site: await canvasOf(site.page), kit: await canvasOf(kit.page) },
      });
      const modeNotes: string[] = [];
      if (frames < steps.length) modeNotes.push(`${steps.length - frames} frame(s) could not be captured or read on one side`);
      if (!frames) modeNotes.push('no frames came back from either side');
      if (grid.summary.blank)
        modeNotes.push(`${grid.summary.blank} frame(s) had a blank side (a canvas that never drew, or a page of one flat colour): those pairs are not read`);
      if (frames && !grid.summary.comparable)
        modeNotes.push(
          `the two sides were not showing the same picture on any of ${frames} frame(s) (mean similarity under ${(grid.summary.meanSsim * 100).toFixed(0)}%): the held cells are not read here — only how much each side moved`,
        );
      else if (grid.summary.incomparable)
        modeNotes.push(`${grid.summary.incomparable} frame(s) were not alike enough to read held cells from and are left out of that count`);
      scores.push({
        mode,
        plan,
        inputs: scriptInputs(steps),
        frames,
        clock: kitRun.states[kitRun.states.length - 1] ?? null,
        grid: grid.summary,
        perFrame: grid.score.map((f) => ({ frame: f.frame, mean: round3(f.mean), min: round3(f.min), held: f.held, moved: f.moved, comparable: f.comparable })),
        notes: modeNotes,
        ms: Date.now() - tm,
      });
      say(
        `  ${mode}: ${frames} frame(s) at ${GRID_CELLS}x${GRID_CELLS} cells — SSIM ${(grid.summary.cellSsim * 100).toFixed(1)}%, kit moves ${
          grid.summary.motionRatio != null ? `${(grid.summary.motionRatio * 100).toFixed(0)}%` : 'n/a'
        } of the site, ${grid.summary.held} cell(s) held of ${grid.summary.moved} the site moved`,
      );
      if (Date.now() - t0 > (opts.timeoutMs ?? 240_000)) {
        notes.push(`stopped after ${mode}: the comparison spent its ${Math.round((opts.timeoutMs ?? 240_000) / 1000)} s budget`);
        break;
      }
    }
  } finally {
    siteClock = await readClock(site.page).catch(() => null);
    kitClock = await readClock(kit.page).catch(() => null);
    await site.context.close().catch(() => {});
    await kit.context.close().catch(() => {});
  }
  notes.push(
    `each side was loaded once and frozen on the shared clock before the first mode (the site had ${Math.round(siteSettleMs / 1000)}s, the kit ${Math.round(
      settleMs / 1000,
    )}s to settle); each mode starts at the top of the page with the pointer parked, and both sides took the same fixed steps`,
  );
  notes.push('CSS transitions and animations run on the compositor and are not stepped by the clock; scripted motion is.');
  const report: MotionModesReport = {
    site: opts.url,
    kit: opts.program === '__rebuild' ? 'rebuild' : 'replay',
    grid: GRID_CELLS,
    clock: {
      stepMs: scores[0]?.plan.stepMs ?? SHARED_CLOCK_STEP_MS,
      ticksPerShot: scores[0]?.plan.ticksPerShot ?? 0,
      shots: scores[0]?.plan.shots ?? 0,
      modes: scores.length,
    },
    siteClock,
    kitClock,
    modes: scores,
    console: { site: site.console.slice(0, 20), kit: kit.console.slice(0, 20) },
    notes,
    ms: Date.now() - t0,
  };
  return report;
}

export interface ModeScores {
  ssim: number;
  minSsim: number;
  motionRatio: number | null;
  held: number;
  moved: number;
  heldRatio: number;
  frames: number;
}

/** The compact numbers a scoreboard keeps per mode: similarity, movement ratio and how much the kit held. */
export function modeScores(r: MotionModesReport): Record<string, ModeScores> {
  const out: Record<string, ModeScores> = {};
  for (const m of r.modes)
    out[m.mode] = {
      ssim: round3(m.grid.cellSsim),
      minSsim: round3(m.grid.minSsim),
      motionRatio: m.grid.motionRatio == null ? null : round3(m.grid.motionRatio),
      held: m.grid.held,
      moved: m.grid.moved,
      heldRatio: round3(m.grid.heldRatio),
      frames: m.frames,
    };
  return out;
}

const round3 = (x: number): number => Math.round(x * 1000) / 1000;

/** The one line a run prints about the mode comparison. */
export function motionModesLine(r: MotionModesReport): string {
  if (!r.modes.length) return 'motion modes: not run';
  if (r.modes.every((m) => !m.frames)) return 'motion modes: no frames came back from the site or the kit (not a score)';
  if (r.modes.every((m) => m.grid.blank >= m.frames)) return "motion modes: the kit's canvas was blank in every frame (not a score)";
  const parts = r.modes.map(
    (m) =>
      `${m.mode} SSIM ${(m.grid.cellSsim * 100).toFixed(1)}%${m.grid.motionRatio != null ? ` (kit moves ${(m.grid.motionRatio * 100).toFixed(0)}%)` : ''} held ${
        m.grid.moved ? `${m.grid.held}/${m.grid.moved}` : m.grid.comparable ? '0 moved' : 'not read (pictures differ)'
      }`,
  );
  return `motion modes (16-cell grid, shared ${r.clock.stepMs} ms clock): ${parts.join(' · ')}`;
}

/** The report as markdown, for the run folder. */
export function renderMotionModesMd(r: MotionModesReport): string {
  const L = ['# Motion on the same clock', ''];
  L.push(`- kit: the ${r.kit}; site: ${r.site}; grid: ${r.grid} x ${r.grid} cells`);
  L.push(`- ${clockLine(r.kitClock, { site: r.siteClock })}`);
  for (const n of r.notes) L.push(`- ${n}`);
  L.push(
    '',
    '| mode | frames | SSIM (cells) | lowest | site moves | kit moves | kit/site | held | moved | held share |',
    '|---|---|---|---|---|---|---|---|---|---|',
  );
  for (const m of r.modes)
    L.push(
      `| ${m.mode} | ${m.frames} | ${(m.grid.cellSsim * 100).toFixed(1)}% | ${(m.grid.minSsim * 100).toFixed(1)}% (frame ${m.grid.worstFrame}, cell ${m.grid.worstCell.cx},${m.grid.worstCell.cy}) | ${m.grid.siteMotion.toFixed(2)} | ${m.grid.kitMotion.toFixed(2)} | ${
        m.grid.motionRatio != null ? `${(m.grid.motionRatio * 100).toFixed(0)}%` : 'n/a'
      } | ${m.grid.held} | ${m.grid.moved} | ${m.grid.comparable ? `${(m.grid.heldRatio * 100).toFixed(0)}%` : 'not read'} |`,
    );
  L.push('');
  for (const m of r.modes) {
    L.push(`## ${m.mode}`, '');
    L.push(`- script: ${scriptLine(m.plan)}`);
    L.push(`- inputs sent to both sides: ${m.inputs.pointer} pointer move(s), ${m.inputs.wheel} wheel step(s), ${m.inputs.resize} resize(s)`);
    if (m.notes.length) for (const n of m.notes) L.push(`- ${n}`);
    if (m.grid.heldFrames) L.push(`- ${m.grid.heldFrames} frame(s) held at least half the cells the site moved in: the kit is nearly still there`);
    if (m.grid.stillFrames) L.push(`- ${m.grid.stillFrames} frame(s) the site itself did not move in: nothing to hold there`);
    if (m.grid.resized) L.push(`- ${m.grid.resized} resize in the sequence: movement is not read across a size change`);
    L.push('', '| frame | SSIM (16 cells) | lowest cell | held | moved | read as |', '|---|---|---|---|---|---|');
    for (const f of m.perFrame)
      L.push(
        `| ${f.frame} | ${(f.mean * 100).toFixed(1)}% | ${(f.min * 100).toFixed(1)}% | ${f.held} | ${f.moved} | ${f.comparable ? 'comparable' : 'different pictures: not counted'} |`,
      );
    L.push('');
  }
  if (r.console.site.length) {
    L.push('## The site’s console while the scripts ran', '');
    for (const c of r.console.site) L.push(`- ${c}`);
    L.push('');
  }
  if (r.console.kit.length) {
    L.push('## The kit’s console while the scripts ran', '');
    for (const c of r.console.kit) L.push(`- ${c}`);
    L.push('');
  }
  return `${L.join('\n')}\n`;
}
