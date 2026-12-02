// P3 live check: the three input scripts on a built kit and on the live site, on one shared fixed clock.
//
// This is the comparison `dea extract --playback` runs inside a run (replay/modes.ts), made runnable on its own against a
// kit an earlier run already built:
//
//   npx tsx packages/core/scripts/verify-modes.mts <site-url> <extract-folder> <out.json> [program]
//
// The kit folder is the extract run's `extract/` directory (it carries preview/index.html and rebuild/rebuild.js). Shots,
// step and animation frames a shot can be set with SHOTS / STEP_MS / TICKS for a slow machine, and the site's own settle
// with SITE_SETTLE_MS (a long preloader needs it); the report always says
// the step it used, so a shorter script is never passed off as the default one.

import { writeFileSync } from 'node:fs';
import { launchBrowser } from '../src/browser/open.ts';
import { serveDir } from '../src/extract/preview.ts';
import { compareModes, modeScores, motionModesLine, renderMotionModesMd } from '../src/replay/modes.ts';

const [url, kitDir, out, programArg] = process.argv.slice(2);
if (!url || !kitDir || !out) {
  console.error('usage: verify-modes.mts <site-url> <extract-folder> <out.json> [rebuild|replay]');
  process.exit(2);
}
const num = (v: string | undefined, d: number): number => (v && Number.isFinite(Number(v)) ? Number(v) : d);
const shots = num(process.env.SHOTS, 10);
const stepMs = num(process.env.STEP_MS, 250);
const ticksPerShot = num(process.env.TICKS, 4);
const program = programArg === 'replay' ? '__replay' : '__rebuild';

const server = await serveDir(kitDir);
const { browser, channel } = await launchBrowser(process.env.BROWSER_CHOICE === 'chrome' ? 'chrome' : 'auto', true);
console.log(
  `browser: ${channel}; kit: ${server.url}; site: ${url}; script: ${shots} shots x ${ticksPerShot} frames at ${stepMs} ms = ${(shots * ticksPerShot * stepMs) / 1000}s a mode`,
);
try {
  const report = await compareModes(browser, {
    url,
    kitBase: server.url,
    program,
    viewport: { width: 1440, height: 900 },
    shots,
    stepMs,
    ticksPerShot,
    settleMs: num(process.env.SETTLE_MS, 4000),
    siteSettleMs: num(process.env.SITE_SETTLE_MS, num(process.env.SETTLE_MS, 4000)),
    ...(process.env.DUMP_DIR ? { dumpDir: process.env.DUMP_DIR } : {}),
    onProgress: (s) => console.log(s),
  });
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(out.replace(/\.json$/, '.md'), renderMotionModesMd(report));
  console.log(motionModesLine(report));
  console.log(`modes: ${JSON.stringify(modeScores(report))}`);
  console.log(`console errors — site: ${report.console.site.length}, kit: ${report.console.kit.length}`);
  for (const c of [...report.console.site.slice(0, 3), ...report.console.kit.slice(0, 3)]) console.log(`  ${c}`);
} finally {
  await browser.close().catch(() => {});
  await server.close().catch(() => {});
}
