// Phase C: the entry point the extract run calls. A `dea code` teardown on disk becomes a bundle the translator can read; the
// pass map becomes the hero's pass list; the plan is the answer to "what is the hero running, and which of it is real code
// now?" — written as files (rebuild/hero/), a manifest the runner reads (rebuild/hero.json) and a report (report/hero.md).

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DomOutline } from '../../design/dom.ts';
import type { RouteDoc } from '../../design/routes.ts';
import type { OrderedPass } from '../architecture.ts';
import { heroFiles, heroPlanMd } from './emit.ts';
import type { FontFile } from './fonts.ts';
import { siteFiles, sitePlanMd } from './gen.ts';
import { buildHeroPlan, heroLine } from './hero.ts';
import { buildSitePlan, type SiteAsset, type SiteInput, type SitePlan } from './site.ts';
import type { DecodedBundle } from './symbols.ts';
import type { TranslateLimits } from './translate.ts';
import type { HeroPlan } from './types.ts';

export { heroFiles, heroManifest, heroPlanMd } from './emit.ts';
export type { EngineIR, EngineMatch, EnginePlugin, EngineSignal } from './engine/index.ts';
export { detectEngine, ENGINE_PLUGINS, engineCodegen } from './engine/index.ts';
export { readFontMetrics, readLicence } from './fonts.ts';
export { siteFiles, sitePlanMd } from './gen.ts';
export { buildHeroPlan, heroLine, heroPasses } from './hero.ts';
export type { SiteInput, SitePlan } from './site.ts';
export { buildSitePlan, groupComponents } from './site.ts';
export { translateOwner } from './translate.ts';
export type { HeroGap, HeroModule, HeroPassRow, HeroPlan } from './types.ts';

/**
 * A teardown's module cuts: the ranges from `modules/INDEX.tsv`, and the code of each one only when the bundle's own bytes are
 * not at hand (with them a declaration is read from the bundle by its range, so 400 module files are not re-read).
 */
async function readModules(dir: string, withCode: boolean): Promise<DecodedBundle['modules']> {
  const tsv = await readFile(join(dir, 'modules', 'INDEX.tsv'), 'utf8').catch(() => '');
  const rows = tsv
    .split('\n')
    .slice(1)
    .map((line) => line.split('\t'))
    .filter((c) => c.length >= 3 && c[0]);
  const out: DecodedBundle['modules'] = [];
  for (const [name, start, length, kind] of rows) {
    const code = withCode ? await readFile(join(dir, 'modules', name), 'utf8').catch(() => null) : '';
    if (code == null) continue;
    out.push({ name, start: Number(start), length: Number(length), code, kind: kind ?? '' });
  }
  return out;
}

/**
 * Read a `dea code` teardown folder (its classes, module cuts, shaders and library boundaries) into memory. The bytes are the
 * site's own: this reads what the teardown already wrote, and downloads nothing. When the run kept the script beside its
 * teardown (`code/scripts/`), the bundle's bytes come along, so a class is read by the range the inventory recorded — even
 * past the teardown's module cap. The script is picked by evidence, not by name: one of the classes the inventory lists must
 * sit at its recorded byte offset in that file.
 */
export async function loadDecodedBundle(dir: string, site: string, source?: string | null): Promise<DecodedBundle | null> {
  const classesRaw = await readFile(join(dir, 'classes.json'), 'utf8').catch(() => null);
  if (!classesRaw) return null;
  let classes: DecodedBundle['classes'] = [];
  try {
    classes = (
      JSON.parse(classesRaw) as Array<{
        name: string;
        extends?: string | null;
        library?: boolean;
        start?: number;
        bytes?: number;
        methods?: Array<{ name: string; kind?: string }>;
      }>
    ).map((c) => ({
      name: c.name,
      extends: c.extends ?? null,
      library: Boolean(c.library),
      start: c.start ?? 0,
      bytes: c.bytes ?? 0,
      methods: (c.methods ?? []).map((m) => ({ name: m.name, kind: m.kind ?? 'method' })),
    }));
  } catch {
    return null;
  }
  const src = source ?? (await bundleBeside(dir, classes));
  const modules = await readModules(dir, !src);
  const shaderTsv = await readFile(join(dir, 'shaders', 'INDEX.tsv'), 'utf8').catch(() => '');
  const shaders = shaderTsv
    .split('\n')
    .slice(1)
    .map((line) => line.split('\t'))
    .filter((c) => c.length >= 5 && c[0])
    .map((c) => ({
      name: c[0].replace(/\.(vert|frag|chunk)\.glsl$/, ''),
      file: c[0],
      owner: c[3] || null,
      kind: c[4] ?? '',
      uniforms: (c[5] ?? '')
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean),
      usedBy: (c[6] ?? '')
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean),
    }));
  const libTsv = await readFile(join(dir, 'libraries.tsv'), 'utf8').catch(() => '');
  const libraries = libTsv
    .split('\n')
    .slice(1)
    .map((line) => line.split('\t'))
    .filter((c) => c.length >= 3 && c[0] && Number.isFinite(Number(c[1])))
    .map((c) => ({ name: c[0], start: Number(c[1]), bytes: Number(c[2]) }));
  if (!modules.length) return null;
  // three's revision, from the bundle's own REVISION constant (the kit pins its import map to the site's, when it names one)
  let threeRev: string | null = null;
  if (src) {
    const m = /REVISION\s*=\s*["'](\d{2,3})["']/.exec(src.slice(0, 4_000_000));
    if (m) threeRev = m[1];
  }
  return { site, threeRev, modules, classes, shaders, libraries, source: src };
}

/**
 * The script file a teardown was made from. A `dea code` run keeps the bytes under `code/scripts/`, one level beside
 * `code/teardown/<bundle>/`; a class the inventory lists is then found at its recorded offset, which is what proves the file
 * is the right one (two bundles in one run are otherwise indistinguishable by size alone).
 */
async function bundleBeside(dir: string, classes: DecodedBundle['classes']): Promise<string | null> {
  const dirs = [join(dir, '..', '..', 'scripts'), join(dir, '..', 'scripts'), join(dir, 'scripts'), dir];
  const probe = classes.filter((c) => c.bytes > 40).slice(0, 3);
  for (const d of dirs) {
    const names = await readdir(d).catch(() => [] as string[]);
    for (const name of names) {
      if (!/\.m?js$/.test(name)) continue;
      const src = await readFile(join(d, name), 'utf8').catch(() => null);
      if (!src) continue;
      const ok = probe.every((c) => {
        const at = src.slice(c.start, c.start + Math.min(c.bytes, 120));
        return new RegExp(`(class|const|let|var|function)\\s+${c.name.replace(/[$]/g, '\\$')}\\b`).test(at);
      });
      if (ok && probe.length) return src;
    }
  }
  return null;
}

/**
 * Phase 4 (Round 92): the site's DOM, CSS, routes, content and fonts, as a codebase the run writes under `site/`.
 *
 * The evidence is what the design run already wrote — `sheets/*.css` (the page's own stylesheet text), `dom.json` (its elements,
 * ids, classes and rectangles), `routes.json` (its URLs and each captured page's content) — plus the font files the assets stage
 * kept and the shader modules the kit generated. Nothing is re-captured here and nothing is guessed: with no design run the
 * stage says so and writes nothing.
 */
export async function siteCodegen(input: {
  site: string;
  /** the design run's folder (`…/design`), which holds sheets/, dom.json and routes.json */
  designDir?: string | null;
  fonts?: FontFile[];
  swapFont?: FontFile | null;
  hero?: SiteInput['hero'];
  shaderModules?: SiteInput['shaderModules'];
  /** Round 97: the local file paths the run kept (`textures/1-t9.png`), and the folder they are copied from */
  localAssets?: string[];
  assetRoot?: string | null;
  target: SiteInput['target'];
}): Promise<{ plan: SitePlan; files: Record<string, string>; report: string; line: string; assets: SiteAsset[] } | null> {
  const dir = input.designDir ?? null;
  const read = async (rel: string): Promise<string | null> => (dir ? readFile(join(dir, rel), 'utf8').catch(() => null) : null);
  const sheets: SiteInput['sheets'] = [];
  const indexRaw = await read('design.json');
  let sheetIndex: Array<{ file: string; url: string; inline: boolean }> = [];
  if (indexRaw) {
    try {
      const d = JSON.parse(indexRaw) as { styles?: { files?: Array<{ file: string; url: string; inline: boolean }> } };
      sheetIndex = d.styles?.files ?? [];
    } catch {
      sheetIndex = [];
    }
  }
  for (const s of sheetIndex) {
    const raw = await read(s.file);
    if (raw == null) continue;
    // the header this run wrote above the bytes is no part of the site's stylesheet
    const text = raw.startsWith('/* @evidence measured:') ? raw.slice(raw.indexOf('\n') + 1) : raw;
    sheets.push({ url: s.url, inline: s.inline, text });
  }
  const domRaw = await read('dom.json');
  let dom: DomOutline | null = null;
  if (domRaw) {
    try {
      dom = JSON.parse(domRaw) as DomOutline;
    } catch {
      dom = null;
    }
  }
  const routesRaw = await read('routes.json');
  let routes: RouteDoc | null = null;
  if (routesRaw) {
    try {
      routes = JSON.parse(routesRaw) as RouteDoc;
    } catch {
      routes = null;
    }
  }
  if (!sheets.length && !dom && !routes) return null;
  const plan = await buildSitePlan({
    site: input.site,
    sheets,
    dom,
    routes,
    fonts: input.fonts ?? [],
    hero: input.hero ?? null,
    swapFont: input.swapFont ?? null,
    shaderModules: input.shaderModules ?? [],
    localAssets: input.localAssets ?? [],
    assetRoot: input.assetRoot ?? null,
    target: input.target,
  });
  const out = siteFiles(plan);
  // the bytes a font rule or a sampler names travel with the plan: a string map cannot hold them, so the writer copies each one
  return { plan, files: out.files, report: out.report ?? sitePlanMd(plan), line: plan.line, assets: [...plan.fontAssets, ...plan.textureAssets] };
}
/**
 * The whole Phase C step: hero passes from the pass map, a module for every pass whose owner translates, and the files and
 * report for the run.
 */
export async function heroCodegen(input: {
  site: string;
  chain: OrderedPass[];
  /** a `dea code` run, its `code/teardown` folder, or any folder that holds `classes.json` */
  teardownDir?: string | null;
  limits?: TranslateLimits;
}): Promise<{ plan: HeroPlan | null; files: Record<string, string>; report: string; line: string }> {
  const bundle = input.teardownDir ? await loadDecodedBundle(input.teardownDir, input.site).catch(() => null) : null;
  if (!input.chain.length) return { plan: null, files: {}, report: '', line: '' };
  const plan = buildHeroPlan({ site: input.site, chain: input.chain, bundle, limits: input.limits });
  // a site whose recorded graph has no scene, distortion or dom-sync pass has no hero to talk about: no report, no plan
  if (!plan.passes.length) return { plan: null, files: {}, report: '', line: '' };
  return { plan, files: heroFiles(plan), report: heroPlanMd(plan), line: heroLine(plan) };
}
