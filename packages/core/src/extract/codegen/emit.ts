// Phase C: the files the plan turns into, and the report that says what each pass became.
//
// public/rebuild/hero/<Owner>.js   one module per pass whose owner translated (written only when the whole class resolved)
// public/rebuild/hero/runtime.js   the page singletons a module reads (input, scrollManager, properties), built from the kit's bus
// public/rebuild/hero.json         the plan the kit's runner reads: which module owns which pass, and which passes stay on the tape
// report/hero.md            the hero pass list with its evidence, and one line per pass that stayed on the tape and why
//
// The runner is given the plan, not the codegen's opinion: a pass with no module is a pass the runner plays from the
// recording exactly as it did before, so a kit with a half-translated hero still renders (Round 75's rule).

import type { HeroPlan } from './types.ts';

/** `rebuild/hero.json`: what the runner needs, and nothing it does not. */
export interface HeroManifest {
  schema: 'dea.hero/1';
  site: string;
  /** the module that builds the page singletons from the bus, when a module reads one (relative to rebuild/) */
  runtime?: string;
  /** one entry per translated pass */
  modules: Array<{
    /** the module file, relative to rebuild/ (so the runner can `import(new URL('hero/<Owner>.js', import.meta.url))`) */
    file: string;
    owner: string;
    pass: number;
    program: string | number;
    shaders: string[];
    /** the page singletons the module reads, and the bus field each comes from */
    adapters: Array<{ name: string; from: string }>;
  }>;
  /** the passes left on the recorded tape, with the reason each one is still there */
  tape: Array<{ pass: number; owner: string | null; reason: string }>;
}

/** The host a decoded class reads its page singletons from. Every value is the bus's own, at the units the decoded code uses. */
export const HERO_RUNTIME = `// @evidence glue: the three page singletons a decoded class reads, built from the kit's input bus (runtime/bus.ts).
// The class's own update reads \`input.mouseXY\`, \`scrollManager.scrollPixel\`, \`properties.viewportWidth\` — the site's
// singletons, which the kit has no copy of. This is that copy: no behaviour, only the values the bus already measured.
//
// Units, from the decoded code that reads them: mouseXY is in clip space (-1..1, y up), because a site maps it with
// (x + 1) * size / 2 before a splat; mousePixelXY is CSS px; scrollPixel is the page's own scroll in px and
// scrollViewDelta is how much it moved this frame, positive downwards.
export function createHost(THREE) {
  const V2 = THREE.Vector2;
  const input = {
    mouseXY: new V2(0, 0),
    prevMouseXY: new V2(0, 0),
    mousePixelXY: new V2(0, 0),
    prevMousePixelXY: new V2(0, 0),
    mouseDeltaXY: new V2(0, 0),
    hadMoved: false,
    isDown: false,
    wasDown: false,
    lastScrollYDirection: 0,
    lastScrollY: 0,
  };
  const scrollManager = { scrollPixel: 0, scrollViewDelta: 0, scrollRatio: 1, isVertical: true, scrollRatioDirection: 0 };
  const properties = { viewportWidth: 0, viewportHeight: 0, devicePixelRatio: 1, screenPaintOffsetRatio: 1, useMobileLayout: false };
  const update = (s) => {
    const p = s.pointer || { x: 0.5, y: 0.5 };
    const v = s.viewport || { w: 0, h: 0, dpr: 1 };
    const sc = s.scroll || { y: 0, delta: 0 };
    input.prevMouseXY.copy(input.mouseXY);
    input.mouseXY.set(p.x * 2 - 1, 1 - p.y * 2);
    input.prevMousePixelXY.copy(input.mousePixelXY);
    input.mousePixelXY.set(p.x * v.w, p.y * v.h);
    input.mouseDeltaXY.set(input.mouseXY.x - input.prevMouseXY.x, input.mouseXY.y - input.prevMouseXY.y);
    if (p.vx || p.vy) input.hadMoved = true;
    input.wasDown = input.isDown;
    if (p.inside === false) input.hadMoved = input.hadMoved;
    scrollManager.scrollViewDelta = sc.delta || 0;
    scrollManager.scrollPixel = sc.y || 0;
    input.lastScrollYDirection = sc.delta > 0 ? 1 : sc.delta < 0 ? -1 : input.lastScrollYDirection;
    input.lastScrollY = scrollManager.scrollPixel;
    properties.viewportWidth = v.w;
    properties.viewportHeight = v.h;
    properties.devicePixelRatio = v.dpr;
  };
  return { input, scrollManager, properties, update, ctx: () => ({ input, scrollManager, properties }) };
}
`;

export function heroManifest(plan: HeroPlan): HeroManifest {
  const usesAdapters = plan.modules.some((m) => m.adapters.length);
  return {
    schema: 'dea.hero/1',
    site: plan.site,
    ...(usesAdapters ? { runtime: 'hero/runtime.js' } : {}),
    modules: plan.modules.map((m) => ({
      file: m.file.replace(/^public\/rebuild\//, ''),
      owner: m.owner,
      pass: m.pass,
      program: m.program,
      shaders: m.shaders,
      adapters: m.adapters,
    })),
    tape: plan.gaps.map((g) => ({ pass: g.pass, owner: g.owner, reason: g.reason })),
  };
}

/** every file the plan writes, by path relative to the run folder */
export function heroFiles(plan: HeroPlan): Record<string, string> {
  const files: Record<string, string> = {};
  for (const m of plan.modules) files[m.file] = m.code;
  if (plan.modules.some((m) => m.adapters.length)) files['public/rebuild/hero/runtime.js'] = HERO_RUNTIME;
  files['public/rebuild/hero.json'] = `${JSON.stringify(heroManifest(plan), null, 2)}\n`;
  return files;
}

const cell = (s: string | null | undefined) => (s ?? '—').replace(/\|/g, '\\|');

/** `report/hero.md`: the pass list with its evidence first, then what each pass became. */
export function heroPlanMd(plan: HeroPlan): string {
  const L: string[] = [];
  L.push('# Hero passes (Phase C)');
  L.push('');
  L.push(
    `The hero's passes are the recorded graph's own draws of the site's scene (\`scene\`), its pointer-driven distortion layer (\`distortion\`) and its DOM-synced quads (\`dom-sync\`). ${plan.passes.length} pass${plan.passes.length === 1 ? '' : 'es'} on ${plan.site}. Each row names the recorded program, the class the pass map matched and why, and the decoded GLSL the program runs.`,
  );
  L.push('');
  L.push(
    'What became of each pass is the point of this stage: a pass whose owning class translated in full runs as its own three.js module (`public/rebuild/hero/<Owner>.js`), reading the pointer, the scroll and the time from the kit’s input bus; a pass whose class did not translate **stays on the recorded tape**, and its gap is named below rather than filled in.',
  );
  L.push('');
  L.push('| pass | draws | role | owner | program | shader | evidence |');
  L.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const p of plan.passes) {
    L.push(
      `| ${p.index} | ${p.draws} | ${cell(p.role)}${p.confidence === 'likely' ? ' (likely)' : ''} | ${cell(p.owner)} | ${p.program === -1 ? '—' : `#${p.program} ${cell(p.programName)}`} | ${cell(p.shader)} | ${cell(p.evidence.slice(1).join('; '))} |`,
    );
  }
  L.push('');
  if (plan.bundle)
    L.push(`Read from the decoded bundle: ${plan.bundle.modules} module cuts, ${plan.bundle.classes} classes, ${plan.bundle.shaders} GLSL sources.`);
  else
    L.push(
      'No decoded bundle was read: the class that owns each pass is unknown to this run, so no class can be translated. Run `dea code <site>` first, or pass `--teardown <dir>` pointing at its `code/teardown` folder.',
    );
  L.push('');
  L.push('## Translated to three.js');
  L.push('');
  if (!plan.modules.length) L.push('None: every hero pass above stays on the recorded tape (see the gaps).');
  for (const m of plan.modules) {
    L.push(`- **${m.owner}** — pass ${m.pass}, program #${m.program} → \`${m.file}\` (${m.lines} lines; carries ${m.decoded.join(', ')})`);
    if (m.shaders.length) L.push(`  - GLSL: ${m.shaders.map((s) => `\`${s}\``).join(', ')} (the site's own sources, unchanged)`);
    if (m.adapters.length) L.push(`  - bus: ${m.adapters.map((a) => `\`${a.name}\` ← ${a.from}`).join('; ')}`);
  }
  L.push('');
  L.push('## Left on the recorded tape');
  L.push('');
  if (!plan.tape.length) L.push('Nothing: every hero pass is a module.');
  for (const g of plan.gaps) {
    L.push(`- pass ${g.pass}${g.owner ? ` (${g.owner})` : ''} — ${g.reason}${g.from ? ` _read from ${g.from}_` : ''}`);
    if (g.unresolved.length) L.push(`  - unresolved: ${g.unresolved.map((u) => `\`${u}\``).join(', ')}`);
  }
  L.push('');
  L.push(
    'A pass on the tape is not a failure of the rebuild: the kit plays it from the recording exactly as before, so the picture is the one DEA scored. It is a named gap — what to capture or translate next — and never a value invented to fill it.',
  );
  L.push('');
  return L.join('\n');
}
