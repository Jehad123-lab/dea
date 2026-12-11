// Phase C: the files the plan turns into, and the report that says what each pass became.
//
// public/rebuild/hero/<Owner>.js      one module per pass whose owner translated (written only when the whole class resolved)
// public/rebuild/hero/singletons.js   the app's own singleton layer (Phase D): one instance of each, the site's own classes and
//                                     the site's own init sequence, shared by every hero module that reads one
// public/rebuild/hero/runtime.js      the page singletons the kit measures (input, scrollManager, properties), built from the bus
// public/rebuild/hero.json            the plan the kit's runner reads: which module owns which pass, which singletons the layer
//                                     carries, and which passes stay on the tape
// report/hero.md                      the hero pass list with its evidence, the singleton layer, and one line per pass that
//                                     stayed on the tape and why
//
// The runner is given the plan, not the codegen's opinion: a pass with no module is a pass the runner plays from the
// recording exactly as it did before, so a kit with a half-translated hero still renders (Round 75's rule).

import type { SingletonLayer } from './singletons.ts';
import { decodedCodeWithTags } from './translate.ts';
import type { HeroPlan } from './types.ts';

/** `rebuild/hero.json`: what the runner needs, and nothing it does not. */
export interface HeroManifest {
  schema: 'dea.hero/1';
  site: string;
  /** the module that builds the page singletons from the bus, when a module reads one (relative to rebuild/) */
  runtime?: string;
  /** the app's own singleton layer, when a module imports one (relative to rebuild/) */
  singletons?: string;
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
    /** the app's own singletons the module imports from the layer */
    singletons: string[];
  }>;
  /** the passes left on the recorded tape, with the reason each one is still there */
  tape: Array<{ pass: number; owner: string | null; reason: string }>;
  /** what the layer carries and what it refused, so a kit's own report can say which link is missing */
  layer?: { order: string[]; boot: number; refused: Array<{ name: string; reason: string }> };
}

/** The host a decoded class reads its page singletons from. Every value is the bus's own, at the units the decoded code uses. */
export const HERO_RUNTIME = `// @evidence glue: the page singletons the kit *measures* — pointer, scroll, viewport — built from the kit's input bus
// (runtime/bus.ts). The class's own update reads \`input.mouseXY\`, \`scrollManager.scrollPixel\`, \`properties.viewportWidth\`;
// the kit has no copy of the site's singletons, so this is that copy: no behaviour, only the values the bus already measured.
//
// Phase D: when the app's own singleton layer carries \`properties\` (the site's own Properties instance, with its own fields and
// its own CSS-driven colours), the host writes the measured fields *onto that instance* instead of onto a stand-in, so the
// measured viewport and the site's own \`properties.postprocessing\` are the same object the decoded code expects.
//
// Units, from the decoded code that reads them: mouseXY is in clip space (-1..1, y up), because a site maps it with
// (x + 1) * size / 2 before a splat; mousePixelXY is CSS px; scrollPixel is the page's own scroll in px and
// scrollViewDelta is how much it moved this frame, positive downwards.
export function createHost(THREE, layer = {}) {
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
  // @evidence glue: the site's own Properties instance when the layer carries one, else the measured fields on a stand-in
  const properties = layer.properties || { viewportWidth: 0, viewportHeight: 0, devicePixelRatio: 1, screenPaintOffsetRatio: 1, useMobileLayout: false };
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

/**
 * `public/rebuild/hero/singletons.js`: the app's own singleton layer.
 *
 * Every class in this file is the bundle's own, printed from the decoded AST with a tag above every member; every `const` is
 * the bundle's own declarator with `export` in front of it; every statement in `init()` is one of the site's own init
 * statements, in the bundle's order, with the byte it was read from. The only lines the translator contributes are the three.js
 * import (three's names are imported, never copied), the kit's renderer glued into `properties.renderer` where the bundle would
 * have built a second one, and the per-statement `try` that records a failure instead of stopping the rest of the sequence.
 */
export function singletonLayerModule(layer: SingletonLayer): string {
  const L: string[] = [];
  L.push('// @evidence glue: the app’s own singleton layer, as the site’s own bundle builds it.');
  L.push('// One instance of each, from the bundle’s own `const name = new Class` statements, and the site’s own init sequence in');
  L.push('// `init()`, in the bundle’s order. Every hero module that reads one of these imports it from here, so the kit carries one');
  L.push('// `fboHelper`, one `settings`, one `screenPaint` — the instances the site itself had, not a copy per module.');
  L.push(
    `// Net: ${layer.order.length} singleton${layer.order.length === 1 ? '' : 's'}${layer.order.length ? ` (${layer.order.join(', ')})` : ''}, ${layer.boot.length} init statement${layer.boot.length === 1 ? '' : 's'}.`,
  );
  const libs = [
    ...new Map(
      [...layer.accepted.values()]
        .flatMap((e) => [e.classDecl, ...e.decls])
        .filter((d) => d.library)
        .map((d) => [d.name, d.library as string]),
    ),
  ];
  if (libs.length)
    L.push(
      `// Library declarations carried from the bundle’s own bytes: ${libs.map(([n, l]) => `${n} (${l})`).join(', ')} — the site shipped them, and the teardown’s spans mark where they came from.`,
    );
  for (const g of layer.glue) L.push(`// @evidence glue: ${g.member} ← ${g.from} — the bundle’s own \`${g.code}\` (byte ${g.at}) is not run`);
  L.push("import * as THREE from 'three';");
  const declared = new Set([...layer.order.map((n) => layer.accepted.get(n)?.singleton.name ?? n), ...layer.classes, ...layer.probes.keys()]);
  const threeNames = [...layer.three].filter((n) => !declared.has(n)).sort();
  if (threeNames.length) L.push(`const { ${threeNames.join(', ')} } = THREE; // @evidence decoded: three.js exports, imported at the kit’s own revision`);
  // three.js's example modules: imported from three's own subpath at the kit's revision, never taken out of the core namespace
  for (const [name, from] of [...layer.examples].sort((a, b) => a[0].localeCompare(b[0])))
    L.push(`import { ${name} } from '${from}'; // @evidence glue: three.js's own example module, at the kit's revision`);
  // the names the site's own code tests for and neither the bundle nor the browser has: `undefined`, with the test quoted
  if (layer.probes.size) {
    L.push('// @evidence glue: the names the site’s own code tests for before using them (`typeof setImmediate`, `window.jQuery`).');
    L.push('// Neither the bundle nor the browser has them, so the layer binds `undefined` — the value an absent global has — and the');
    L.push('// branch that would have used one throws the way it would on the site.');
    for (const [name, evidence] of layer.probes) L.push(`const ${name} = undefined; // ${evidence}`);
  }
  // the measured page singletons the layer's own code reads by name: bound by `init()` from the kit's host, so the site's own
  // class reads the pointer, the scroll and the viewport the bus measured (the same objects the hero modules read)
  const busNames = [...layer.bus].filter((n) => !declared.has(n)).sort();
  if (busNames.length) {
    L.push('// @evidence glue: the measured page singletons — the kit’s host binds these before the init sequence runs');
    for (const n of busNames) L.push(`export let ${n};`);
  }
  L.push('');

  const written = new Set<string>();
  for (const name of layer.order) {
    const e = layer.accepted.get(name);
    if (!e) continue;
    // the singleton's own decoded dependencies first: a field initialiser reads them before its own `const` runs
    for (const d of e.decls) {
      if (written.has(d.name)) continue;
      written.add(d.name);
      L.push(`// @evidence decoded: ${d.kind} ${d.name} — carried for ${name}`);
      L.push(decodedCodeWithTags(d));
      L.push('');
    }
    L.push(decodedCodeWithTags(e.classDecl));
    L.push(`// @evidence decoded: ${e.singleton.decl.file} byte ${e.singleton.start} \`${e.singleton.text}\``);
    L.push(`export const ${e.singleton.text};`);
    L.push('');
  }

  // what the init statements read of the bundle — a shader string, a path constant — carried with them
  if (layer.bootDecls?.length) {
    L.push('// @evidence decoded: the declarations the site’s own init statements read, carried with them');
    for (const d of layer.bootDecls) {
      L.push(decodedCodeWithTags(d));
      L.push('');
    }
  }
  L.push('/**');
  L.push(' * The site’s own init sequence, for the layer’s singletons: the statements of the app’s init function that touch them,');
  L.push(' * in the bundle’s order. A statement that throws is recorded and the rest still run — one failure never stops the layer.');
  L.push(' */');
  L.push('export function init(glue = {}) {');
  L.push('  const failed = [];');
  for (const n of busNames) L.push(`  if (glue.${n} != null) ${n} = glue.${n};`);
  for (const g of layer.glue) {
    const key = g.member.split('.').pop() as string;
    L.push(`  // @evidence glue: ${g.member} ← ${g.from}`);
    L.push(`  if (glue.${key} != null) ${g.member} = glue.${key};`);
  }
  for (const b of layer.boot) {
    L.push(`  // @evidence decoded: bundle byte ${b.at} \`${b.code}\``);
    L.push(`  try { ${b.code}; } catch (e) { failed.push({ at: ${b.at}, code: ${JSON.stringify(b.code)}, error: (e && e.message) || String(e) }); }`);
  }
  L.push('  return failed;');
  L.push('}');
  L.push('');
  return L.join('\n');
}

export function heroManifest(plan: HeroPlan): HeroManifest {
  const usesAdapters = plan.modules.some((m) => m.adapters.length) || Boolean(plan.layer?.order.includes('properties'));
  return {
    schema: 'dea.hero/1',
    site: plan.site,
    ...(usesAdapters ? { runtime: 'hero/runtime.js' } : {}),
    ...(plan.layer ? { singletons: 'hero/singletons.js' } : {}),
    modules: plan.modules.map((m) => ({
      file: m.file.replace(/^public\/rebuild\//, ''),
      owner: m.owner,
      pass: m.pass,
      program: m.program,
      shaders: m.shaders,
      adapters: m.adapters,
      singletons: m.singletons,
    })),
    tape: plan.gaps.map((g) => ({ pass: g.pass, owner: g.owner, reason: g.reason })),
    ...(plan.layer
      ? {
          layer: {
            order: plan.layer.order,
            boot: plan.layer.boot.length,
            refused: plan.layer.refused.map((r) => ({ name: r.name, reason: r.reason })),
          },
        }
      : {}),
  };
}

/** every file the plan writes, by path relative to the run folder */
export function heroFiles(plan: HeroPlan): Record<string, string> {
  const files: Record<string, string> = {};
  for (const m of plan.modules) files[m.file] = m.code;
  if (plan.layer && plan.layerModule) files['public/rebuild/hero/singletons.js'] = plan.layerModule;
  const usesAdapters = plan.modules.some((m) => m.adapters.length) || Boolean(plan.layer?.order.includes('properties'));
  if (usesAdapters) files['public/rebuild/hero/runtime.js'] = HERO_RUNTIME;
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
    if (m.singletons.length)
      L.push(`  - layer: ${m.singletons.map((s) => `\`${s}\``).join(', ')} (the app's own instances, from \`public/rebuild/hero/singletons.js\`)`);
    if (m.probes.length)
      L.push(`  - bound to \`undefined\` (the site tests for them first): ${m.probes.map((p) => `\`${p.name}\` (\`${p.evidence}\`)`).join(', ')}`);
  }
  L.push('');
  if (plan.layer) {
    L.push('## The app’s singleton layer (Phase D)');
    L.push('');
    L.push(
      'The classes the site’s own code reads beside the bus — its `fboHelper`, `settings`, `screenPaint`, `goalTunnels` — are the app’s own instances, and this is where they live: one module, `public/rebuild/hero/singletons.js`, built from the bundle’s own `const name = new Class` statements, with the site’s own init sequence run in `init()`. A hero module imports the instance it reads instead of copying its class, so one layer serves every pass.',
    );
    L.push('');
    L.push(plan.layer.line);
    L.push('');
    if (plan.layer.accepted.length) {
      L.push('| singleton | class | carries | lines | the bundle’s own statement |');
      L.push('| --- | --- | --- | --- | --- |');
      for (const a of plan.layer.accepted)
        L.push(`| \`${a.name}\` | ${a.className} | ${a.decls} declaration${a.decls === 1 ? '' : 's'} | ${a.lines} | byte ${a.at} |`);
      L.push('');
    }
    if (plan.layer.glue.length) {
      L.push('Glued from the kit, in place of the bundle’s own value:');
      L.push('');
      for (const g of plan.layer.glue) L.push(`- \`${g.member}\` ← ${g.from} _the bundle’s own \`${g.code}\` at byte ${g.at} is not run_`);
      L.push('');
    }
    if (plan.layer.libraries.length) {
      L.push('Library declarations the layer carries from the bundle’s own bytes:');
      L.push('');
      for (const l of plan.layer.libraries)
        L.push(
          `- \`${l.name}\` — inside the teardown’s \`${l.library}\` span: the site shipped this code, so it is carried like any other decoded declaration, at the version the site shipped. _three.js is the exception: its names are imported at the kit’s revision, never copied._`,
        );
      L.push('');
    }
    if (plan.layer.probes.length) {
      L.push('Names the site’s own code tests for before using them — absent from the bundle and from the browser, so bound to `undefined`:');
      L.push('');
      for (const p of plan.layer.probes) L.push(`- \`${p.name}\` — the site’s own test: \`${p.evidence}\``);
      L.push('');
    }
    if (plan.layer.boot.length) {
      L.push('The site’s own init statements the layer runs, in the bundle’s order:');
      L.push('');
      for (const b of plan.layer.boot) L.push(`- \`${b.code}\` _byte ${b.at}_`);
      L.push('');
    }
    if (plan.layer.bootSkipped.length) {
      L.push('Init statements left out, with the evidence for it:');
      L.push('');
      for (const b of plan.layer.bootSkipped) L.push(`- \`${b.code}\` — ${b.reason} _byte ${b.at}_`);
      L.push('');
    }
    if (plan.layer.refused.length) {
      L.push('Singletons the layer could not carry, so the passes that read them stay on the tape:');
      L.push('');
      for (const r of plan.layer.refused) {
        L.push(`- \`${r.name}\` (${r.className}) — ${r.reason}`);
        if (r.unresolved.length) L.push(`  - unresolved: ${r.unresolved.map((u) => `\`${u}\``).join(', ')}`);
      }
      L.push('');
    }
  }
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
