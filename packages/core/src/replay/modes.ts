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
import {
  type ClockState,
  type CssMotionChannel,
  type CssMotionSource,
  clockLine,
  cssMotionChannels,
  freezeClock,
  installSharedClock,
  readClock,
  SHARED_CLOCK_STEP_MS,
  stepClock,
  unmeasuredLine,
} from './clock.ts';
import { GRID_CELLS, type GridModeSummary, type Rect, scoreGridSequence } from './grid.ts';
import { INPUT_MODES, type InputMode, inputScript, type ModePlan, modePlan, runInputScript, scriptInputs, scriptLine } from './inputscript.ts';

export interface ModeScore {
  mode: InputMode;
  /**
   * Round 88 (Phase B): whether this mode's numbers are a score at all. A mode whose two sides were not shown the same
   * thing (a virtual scroll on one side only) is measured, reported and *not* scored; absent means scored, as before.
   */
  scored?: boolean;
  /** why this mode is shown and not scored, when `scored` is false */
  notComparable?: string;
  plan: ModePlan;
  /** the inputs the script sent on both sides */
  inputs: { pointer: number; wheel: number; resize: number };
  /** frames compared (both sides) */
  frames: number;
  /** the clock after the last step of this mode */
  clock: ClockState | null;
  grid: GridModeSummary;
  /** how far each side could scroll in this mode and how far it went: the site scrolling past the kit's page is not the kit holding still */
  coverage?: { site: { max: number; scrollY: number }; kit: { max: number; scrollY: number } };
  /** each frame's own numbers, in order */
  perFrame: Array<{ frame: number; mean: number; min: number; held: number; moved: number; comparable: boolean; outOfRange?: boolean }>;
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
  /** Round 88: the site's CSS motion the fixed clock cannot step, named with the design run's timing */
  unmeasured?: { css: CssMotionChannel[]; line: string };
  /** Round 88: what was known about the two sides' scroll (the probe's verdict, and the kit's pane) */
  scroll?: { mechanism: 'native' | 'wheel' | 'unknown' | null; wheelRatio: number | null; kitVirtual: boolean };
  /** whether each side's canvas was a picture when the first mode started (a flat canvas is not "holding still") */
  ready?: { site: boolean; kit: boolean };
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
  /** Round 88: the CSS motion the design run recorded, so the report can name what the clock cannot step */
  cssMotion?: CssMotionSource | null;
  /** Round 88: the site's measured scroll mechanism and the kit's pane, so the scroll mode is scored or not honestly */
  scroll?: { mechanism: 'native' | 'wheel' | 'unknown' | null; wheelRatio?: number | null; kitVirtual: boolean } | null;
  onProgress?: (s: string) => void;
}

/** The three modes, in their plan form, as the report's header describes them. */
export function defaultPlans(opts: { stepMs?: number; ticksPerShot?: number; shots?: number; viewport?: { width: number; height: number } } = {}): ModePlan[] {
  return INPUT_MODES.map((m) => modePlan(m, opts));
}

/**
 * Round 88 (Phase B of the v5 handover): the scroll mode's two sides have to be given the same thing, and a site whose
 * content moves on the wheel while its window stays put cannot be given it by a native page. The facts below are all measured:
 * the mechanism and the wheel ratio from the scroll probe (extract/scrollprobe.ts), the kit's pane from `--virtual-scroll`,
 * and each side's window travel and picture movement from the mode's own run.
 */
export interface ScrollFacts {
  /** the site's mechanism as the probe read it (null: no probe ran) */
  mechanism: 'native' | 'wheel' | 'unknown' | null;
  /** page px per px of wheel, measured (null when the read was too little to make a ratio) */
  wheelRatio: number | null;
  /** the kit's pane answers the wheel itself (`--virtual-scroll`) */
  kitVirtual: boolean;
  /** what the mode measured on each side: its window's scroll, its window's travel room, and how much its picture moved */
  site: { max: number; scrollY: number; motion: number };
  kit: { max: number; scrollY: number; motion: number };
}

export interface ScrollVerdict {
  /** true: the mode's numbers are a score; false: shown, named, not scored */
  comparable: boolean;
  reason: string;
}

const px = (n: number): string => `${Math.round(n)} px`;
const ratioText = (r: number | null): string => (r != null ? `${r} px of page per px of wheel` : 'a ratio too small to read');

/**
 * Whether the scroll mode is a comparison at all. The rule, in order:
 *   1. a virtual scroll (the probe's verdict, or a run where the site's window could not move but its picture did) needs a kit
 *      that answers the wheel too; otherwise the site moves and the kit is held still by construction, which is not a score;
 *   2. a native window scroll on the site is a comparison (the kit's page is native unless `--virtual-scroll`, and a kit page
 *      that cannot scroll as far is reported per frame, as before);
 *   3. a site that answered neither its window nor an element to a wheel step has no scroll to compare;
 *   4. with no probe, a site whose window can scroll is a comparison; one whose window cannot and whose picture did not move
 *      has nothing to compare, and it is said so instead of being scored as "held".
 */
export function scrollVerdict(f: ScrollFacts): ScrollVerdict {
  const virtual = f.mechanism === 'wheel';
  // a run where the site's own window could not move but its picture did is a virtual scroll whatever the probe said
  const measuredVirtual = f.site.max <= 1 && f.site.motion > 0;
  if (virtual || measuredVirtual) {
    const how =
      f.mechanism === 'wheel'
        ? `the site's content moves on the wheel while its window stays put (virtual scroll, ${ratioText(f.wheelRatio)})`
        : `the site's window cannot scroll (${px(f.site.max)}) while its picture moves on the wheel (${px(f.site.motion)} a frame): a virtual scroll`;
    if (f.kitVirtual && f.kit.motion > 0)
      return { comparable: true, reason: `both sides answer the wheel: ${how}, and the kit's pane moved ${px(f.kit.motion)} a frame` };
    if (f.kitVirtual)
      return { comparable: false, reason: `${how}, and the kit's pane did not move on the wheel (${px(f.kit.motion)} a frame): not comparable` };
    return {
      comparable: false,
      reason: `${how}; the kit's page scrolls natively and the wheel moved nothing across its ${px(f.kit.max)} of page (the kit's picture moved ${px(f.kit.motion)} a frame): the site's scroll is not comparable here — rebuild the kit with --virtual-scroll, or read this mode as not comparable`,
    };
  }
  if (f.mechanism === 'unknown')
    return {
      comparable: false,
      reason: 'the probe sent a wheel step and neither the window nor an element answered: there was no scroll to compare — not comparable',
    };
  if (f.site.max > 1)
    return {
      comparable: true,
      reason: `the site's window scrolls (it can move ${px(f.site.max)}; it moved ${px(f.site.scrollY)} in this mode) and the kit's page scrolls with it (${px(f.kit.max)} of room)`,
    };
  return {
    comparable: false,
    reason: `neither side's window can scroll (the site ${px(f.site.max)}, the kit ${px(f.kit.max)}) and the site's picture did not move either: the scroll mode had nothing to compare — not comparable`,
  };
}

interface SideRun {
  pngs: Array<Buffer | null>;
  states: ClockState[];
  plan: ModePlan;
  dom: Array<{ scrollY: number; max: number; innerHeight: number }>;
  crashed?: string;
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
  // the kit uploads its textures and compiles its shaders on its first frames: wait (in real time, on the page's own
  // frames) until its canvas is a picture, not a flat colour under the page's heading. A site with a long preloader is
  // settled by siteSettleMs first; this is the short check that its hero has arrived.
  await waitForDrawing(page, opts.kit ? 45_000 : 5_000);
  await freezeClock(page);
  return { context, page, console: consoleErrors };
}

/**
 * Whether a page's canvas is a picture yet: read from the middle of the canvas, away from the page's headings and its
 * bottom line, and not one flat colour. Reading the whole canvas rect would count the page's own text drawn over a blank
 * canvas as a picture (measured on lusion.co: a white canvas under "We create" read as drawn), and hiding the page's DOM
 * to get around that is DEA reaching into the page while it renders.
 */
async function canvasDrawing(page: Page): Promise<{ box: Rect | null; drawing: boolean }> {
  const box = await page
    .evaluate(() => {
      const c = document.querySelector('canvas');
      if (!c) return null;
      const r = c.getBoundingClientRect();
      return r.width >= 16 && r.height >= 16 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
    })
    .catch(() => null);
  if (!box) return { box: null, drawing: false };
  const clip = { x: box.x + box.w * 0.3, y: box.y + box.h * 0.4, width: Math.max(8, box.w * 0.4), height: Math.max(8, box.h * 0.35) };
  const png = await page.screenshot({ type: 'png', clip }).catch(() => null);
  if (!png) return { box, drawing: false };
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
    // a dark panel that is drawn is not "one flat colour": its spread is in the shading, so 3 luma levels of spread count
    return { box, drawing: spread > 3 };
  } catch {
    return { box, drawing: false };
  }
}

/**
 * Wait until the kit has drawn something: a rebuild uploads its textures and compiles its shaders after it mounts, and a
 * kit frozen before that is a blank canvas a comparison would score as "held" when it was never drawn. Reads the canvas
 * it draws into (through a clipped screenshot, with DEA's own PNG decoder) until the picture stops being one flat colour.
 */
async function waitForDrawing(page: Page, timeoutMs: number): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if ((await canvasDrawing(page)).drawing) return true;
    await page.waitForTimeout(500);
  }
  return false;
}

/**
 * Step the frozen clock until the page's canvas draws again, or the budget runs out. A page frozen before its first real
 * frame — a kit uploading 3 MB of textures on a box with no GPU, or a site that re-inits its renderer on a resize (lusion.co
 * blanks its canvas and takes a second to bring it back) — would otherwise be scored as a canvas that holds still.
 */
async function warmClock(page: Page, maxTicks: number, ticksPerCheck = 2): Promise<boolean> {
  let spent = 0;
  while (spent < maxTicks) {
    if ((await canvasDrawing(page)).drawing) return true;
    await stepClock(page, ticksPerCheck);
    spent += ticksPerCheck;
  }
  return (await canvasDrawing(page)).drawing;
}

/**
 * Run the three input scripts on both sides and score them. One page per side: the site is loaded once and the kit once,
 * and each mode starts from the top of the page with the pointer parked, so the modes differ only by the input they send.
 */
export async function compareModes(browser: Browser, opts: CompareOptions): Promise<MotionModesReport> {
  const t0 = Date.now();
  const modes = opts.modes ?? INPUT_MODES;
  const planOpts = {
    stepMs: opts.stepMs,
    ticksPerShot: opts.ticksPerShot,
    shots: opts.shots,
    viewport: opts.viewport,
    scroll: opts.scroll
      ? { mechanism: opts.scroll.mechanism, wheelRatio: opts.scroll.wheelRatio ?? null, kitVirtual: Boolean(opts.scroll.kitVirtual) }
      : undefined,
  };
  const say = opts.onProgress ?? (() => {});
  const settleMs = opts.settleMs ?? 3000;
  const siteSettleMs = opts.siteSettleMs ?? settleMs;
  const notes: string[] = [];
  // Round 88: the site's CSS motion as channels the fixed clock cannot step, with the design run's own timing
  const cssChannels = cssMotionChannels(opts.cssMotion, { max: 40 });
  const site = await openWithClock(browser, opts.url, opts.viewport, { kit: false, settleMs: siteSettleMs, label: 'site' });
  const kitUrl = `${opts.kitBase}/preview/index.html#${encodeURIComponent(JSON.stringify({ program: opts.program, live: true }))}`;
  const kit = await openWithClock(browser, kitUrl, opts.viewport, { kit: true, settleMs, label: 'kit' });
  const scores: ModeScore[] = [];
  // read at the end: the clock that matters is the one after every mode took its steps, not the one at freeze
  let siteClock: ClockState | null = null;
  let kitClock: ClockState | null = null;
  // P3 fix: the first frame of a mode is the first frame of the page. Both sides are frozen before they have drawn (the
  // site inside its intro, the kit while it uploads its textures), so the clock is stepped until each canvas is a picture
  // before anything is scored — otherwise the first shots compare an empty canvas and read as "held".
  const ready = { site: await warmClock(site.page, 8), kit: await warmClock(kit.page, 12) };
  if (!ready.site) notes.push("the site's canvas did not come up on the shared clock (a picture of one flat colour): its frames are read as blank");
  if (!ready.kit) notes.push("the kit's canvas did not come up on the shared clock (a picture of one flat colour): its frames are read as blank");
  const view = { width: opts.viewport.width, height: opts.viewport.height };
  try {
    for (const mode of modes) {
      const tm = Date.now();
      // a side that crashed in the last mode (a software renderer out of memory) has no page to drive: say so and stop
      const gone = (['site', 'kit'] as const).filter((s) => (s === 'site' ? site.page.isClosed() : kit.page.isClosed()));
      if (gone.length) {
        notes.push(`${mode} not run: the ${gone.join(' and ')} page closed during the comparison`);
        break;
      }
      const steps = inputScript(mode, planOpts);
      const plan = modePlan(mode, planOpts);
      say(`motion modes ${mode}: ${scriptLine(plan)}`);
      // both sides start this mode at the top of the page, pointer parked, at the run's viewport. P3 fix: the viewport is
      // only re-applied when it really changes. A resize to the size a page already has is still a resize to the page: on
      // lusion.co it re-inits the renderer and blanks the canvas, which then reads as "the site moved, the kit held" for a
      // whole mode. Measured: a second idle mode after one scored 4.3% against the first one's 61.6%.
      for (const [label, page] of [
        ['site', site.page],
        ['kit', kit.page],
      ] as const) {
        const cur = page.viewportSize();
        if (!cur || cur.width !== view.width || cur.height !== view.height) {
          await page.setViewportSize(view);
          const drew = await warmClock(page, 10);
          if (!drew) {
            ready[label] = false;
            notes.push(`${mode}: the ${label}'s canvas did not come back after the resize to ${view.width}x${view.height}`);
          }
        }
        await page.evaluate(() => {
          const w = window as unknown as { scrollTo?: (x: number, y: number) => void };
          if (w.scrollTo) w.scrollTo(0, 0);
        });
        await page.mouse.move(Math.round(opts.viewport.width / 2), Math.round(opts.viewport.height / 2));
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
      const crashed: string[] = [];
      for (const [label, run] of [
        ['site', siteRun],
        ['kit', kitRun],
      ] as const)
        if (run.crashed) crashed.push(`${mode}: the ${label}'s page stopped mid-script (${run.crashed}); the frames before it are scored`);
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
      // P3 fix: a frame where the site is scrolled further than the kit's page can go is not a frame the kit failed to
      // draw — the kit does not contain that part of the page. Its pair is reported, not counted as held.
      const outOfRange = steps.map((_, i) => {
        const s = siteRun.dom[i];
        const k = kitRun.dom[i];
        return Boolean(s && k && s.scrollY > k.max + 1);
      });
      const siteMax = Math.max(0, ...siteRun.dom.map((d) => d.max));
      const kitMax = Math.max(0, ...kitRun.dom.map((d) => d.max));
      const grid = scoreGridSequence(siteDecoded.frames as PlaybackFrame[], kitDecoded.frames as PlaybackFrame[], {
        regions: { site: await canvasOf(site.page), kit: await canvasOf(kit.page) },
        exclude: outOfRange,
      });
      const modeNotes: string[] = [];
      modeNotes.push(...crashed);
      const ends = { site: await canvasDrawing(site.page), kit: await canvasDrawing(kit.page) };
      for (const side of ['site', 'kit'] as const)
        if (!ends[side].drawing)
          modeNotes.push(
            `${mode}: the ${side}'s canvas is not a picture at the end of this mode (a lost WebGL context on a software renderer, a page that went flat): its frames are read as blank, not as held`,
          );
      if (frames < steps.length) modeNotes.push(`${steps.length - frames} frame(s) could not be captured or read on one side`);
      if (!frames) modeNotes.push('no frames came back from either side');
      if (grid.summary.outOfRange)
        modeNotes.push(
          `${grid.summary.outOfRange} frame(s) are past the kit's page (the site scrolled ${Math.max(0, ...siteRun.dom.map((d) => d.scrollY))} px, the kit's page can scroll ${kitMax} px): those pairs are shown, not counted as held`,
        );
      if (grid.summary.blank)
        modeNotes.push(`${grid.summary.blank} frame(s) had a blank side (a canvas that never drew, or a page of one flat colour): those pairs are not read`);
      if (frames && !grid.summary.comparable)
        modeNotes.push(
          `the two sides were not showing the same picture on any of ${frames} frame(s) (mean similarity under ${(grid.summary.meanSsim * 100).toFixed(0)}%): the held cells are not read here — only how much each side moved`,
        );
      else if (grid.summary.incomparable)
        modeNotes.push(`${grid.summary.incomparable} frame(s) were not alike enough to read held cells from and are left out of that count`);
      // Round 88 (Phase B): the scroll mode is a comparison only when both sides were given the same scroll. The facts are the
      // probe's verdict, the kit's pane and this run's own window travel and picture movement — a virtual scroll on one side
      // only is a mode that cannot measure the kit, so it is shown and named, and not scored.
      let scored = true;
      let notComparable: string | undefined;
      if (mode === 'scroll') {
        const verdict = scrollVerdict({
          mechanism: opts.scroll?.mechanism ?? null,
          wheelRatio: opts.scroll?.wheelRatio ?? null,
          kitVirtual: Boolean(opts.scroll?.kitVirtual),
          site: { max: siteMax, scrollY: Math.max(0, ...siteRun.dom.map((d) => d.scrollY)), motion: grid.summary.siteMotion },
          kit: { max: kitMax, scrollY: Math.max(0, ...kitRun.dom.map((d) => d.scrollY)), motion: grid.summary.kitMotion },
        });
        modeNotes.push(`scroll: ${verdict.reason}`);
        if (!verdict.comparable) {
          scored = false;
          notComparable = verdict.reason;
          modeNotes.push('this mode is shown and not scored: its numbers are kept in motion-modes.json for inspection, never as a score');
        }
      }
      scores.push({
        mode,
        ...(scored ? {} : { scored: false, notComparable }),
        plan,
        inputs: scriptInputs(steps),
        frames,
        clock: kitRun.states[kitRun.states.length - 1] ?? null,
        grid: grid.summary,
        coverage: {
          site: { max: siteMax, scrollY: Math.max(0, ...siteRun.dom.map((d) => d.scrollY)) },
          kit: { max: kitMax, scrollY: Math.max(0, ...kitRun.dom.map((d) => d.scrollY)) },
        },
        perFrame: grid.score.map((f) => ({
          frame: f.frame,
          mean: round3(f.mean),
          min: round3(f.min),
          held: f.held,
          moved: f.moved,
          comparable: f.comparable,
          ...(f.outOfRange ? { outOfRange: true } : {}),
        })),
        notes: modeNotes,
        ms: Date.now() - tm,
      });
      say(
        `  ${mode}: ${frames} frame(s) at ${GRID_CELLS}x${GRID_CELLS} cells — SSIM ${(grid.summary.cellSsim * 100).toFixed(1)}%, kit moves ${
          grid.summary.motionRatio != null ? `${(grid.summary.motionRatio * 100).toFixed(0)}%` : 'n/a'
        } of the site, ${grid.summary.held} cell(s) held of ${grid.summary.moved} the site moved${scored ? '' : ' — NOT COMPARABLE, not scored'}`,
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
    )}s to settle), then the clock was stepped until each canvas was a picture; each mode starts at the top of the page with the pointer parked, and both sides took the same fixed steps`,
  );
  notes.push('CSS transitions and animations run on the compositor and are not stepped by the clock; scripted motion is.');
  notes.push(unmeasuredLine(cssChannels));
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
    unmeasured: { css: cssChannels, line: unmeasuredLine(cssChannels) },
    scroll: { mechanism: opts.scroll?.mechanism ?? null, wheelRatio: opts.scroll?.wheelRatio ?? null, kitVirtual: Boolean(opts.scroll?.kitVirtual) },
    ready,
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
  for (const m of r.modes) {
    // Round 88: a mode that is not a comparison has no score to keep — a scoreboard must not read one
    if (m.scored === false) continue;
    out[m.mode] = {
      ssim: round3(m.grid.cellSsim),
      minSsim: round3(m.grid.minSsim),
      motionRatio: m.grid.motionRatio == null ? null : round3(m.grid.motionRatio),
      held: m.grid.held,
      moved: m.grid.moved,
      heldRatio: round3(m.grid.heldRatio),
      frames: m.frames,
    };
  }
  return out;
}

const round3 = (x: number): number => Math.round(x * 1000) / 1000;

/** The one line a run prints about the mode comparison. */
export function motionModesLine(r: MotionModesReport): string {
  if (!r.modes.length) return 'motion modes: not run';
  if (r.modes.every((m) => !m.frames)) return 'motion modes: no frames came back from the site or the kit (not a score)';
  if (r.modes.every((m) => m.grid.blank >= m.frames)) return "motion modes: the kit's canvas was blank in every frame (not a score)";
  const parts = r.modes.map((m) =>
    m.scored === false
      ? `${m.mode} not comparable (not scored)`
      : `${m.mode} SSIM ${(m.grid.cellSsim * 100).toFixed(1)}%${m.grid.motionRatio != null ? ` (kit moves ${(m.grid.motionRatio * 100).toFixed(0)}%)` : ''} held ${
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
      m.scored === false
        ? `| ${m.mode} | ${m.frames} | not comparable | — | ${m.grid.siteMotion.toFixed(2)} | ${m.grid.kitMotion.toFixed(2)} | n/a | ${m.grid.held} | ${m.grid.moved} | not scored |`
        : `| ${m.mode} | ${m.frames} | ${(m.grid.cellSsim * 100).toFixed(1)}% | ${(m.grid.minSsim * 100).toFixed(1)}% (frame ${m.grid.worstFrame}, cell ${m.grid.worstCell.cx},${m.grid.worstCell.cy}) | ${m.grid.siteMotion.toFixed(2)} | ${m.grid.kitMotion.toFixed(2)} | ${
            m.grid.motionRatio != null ? `${(m.grid.motionRatio * 100).toFixed(0)}%` : 'n/a'
          } | ${m.grid.held} | ${m.grid.moved} | ${m.grid.comparable ? `${(m.grid.heldRatio * 100).toFixed(0)}%` : 'not read'} |`,
    );
  L.push('');
  // Round 88 (Phase B): the channels the clock cannot step, named one by one, so the numbers above are read for what they are
  if (r.unmeasured) {
    L.push('## What the score does not measure', '', `- ${r.unmeasured.line}`);
    if (r.unmeasured.css.length) {
      L.push('', '| kind | name | on | timing (from the design run) |', '|---|---|---|---|');
      for (const c of r.unmeasured.css) L.push(`| ${c.kind} | \`${c.name}\` | ${c.target} | ${c.timing} |`);
    }
    L.push('');
  }
  for (const m of r.modes) {
    L.push(`## ${m.mode}`, '');
    L.push(`- script: ${scriptLine(m.plan)}`);
    if (m.scored === false) L.push(`- **not comparable, not scored**: ${m.notComparable ?? 'the two sides were not given the same input'}`);
    L.push(`- inputs sent to both sides: ${m.inputs.pointer} pointer move(s), ${m.inputs.wheel} wheel step(s), ${m.inputs.resize} resize(s)`);
    if (m.coverage)
      L.push(
        `- coverage: the site scrolled to ${m.coverage.site.scrollY} px of ${m.coverage.site.max} px it can scroll; the kit to ${m.coverage.kit.scrollY} px of ${m.coverage.kit.max} px`,
      );
    if (m.notes.length) for (const n of m.notes) L.push(`- ${n}`);
    if (m.grid.heldFrames) L.push(`- ${m.grid.heldFrames} frame(s) held at least half the cells the site moved in: the kit is nearly still there`);
    if (m.grid.stillFrames) L.push(`- ${m.grid.stillFrames} frame(s) the site itself did not move in: nothing to hold there`);
    if (m.grid.resized) L.push(`- ${m.grid.resized} resize in the sequence: movement is not read across a size change`);
    L.push('', '| frame | SSIM (16 cells) | lowest cell | held | moved | read as |', '|---|---|---|---|---|---|');
    for (const f of m.perFrame)
      L.push(
        `| ${f.frame} | ${(f.mean * 100).toFixed(1)}% | ${(f.min * 100).toFixed(1)}% | ${f.held} | ${f.moved} | ${
          f.outOfRange ? "past the kit's page: not counted" : f.comparable ? 'comparable' : 'different pictures: not counted'
        } |`,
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
