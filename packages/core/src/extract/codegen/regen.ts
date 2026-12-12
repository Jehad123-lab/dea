import { existsSync } from 'node:fs';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative } from 'node:path';
import type { ContentCache } from '../../cache.ts';
import { engineCodegen } from './engine/index.ts';
import type { FontFile } from './fonts.ts';
import { siteCodegen } from './index.ts';
import { checkL4, L4_MAX_LINES, type L4Report, type L4ToolResult, renderL4Md } from './l4.ts';
import type { SiteAsset, SiteInput } from './site.ts';
import { hashFiles, hashJson, hashTree, runCodegenStage } from './stages.ts';

// Phase 6 (Round 94): regenerating a run's codebase without capturing anything.
//
// A run folder holds everything the Phase 4 and Phase 5 stages read — the design evidence (sheets, DOM, routes), the
// recording (`public/rebuild/pipeline.json`, its shaders and vertices), the kit's shader modules, the fonts the assets stage
// kept, the hero plan, `kit/stack.json` — and, since this round, `kit/codegen-inputs.json`: the exact inputs the two codegen
// stages were handed. `regenerate()` reads those files and nothing else. It opens no browser, fetches nothing, and runs the
// stages through the content-hash cache, so the same evidence under the same generator is served from the cache and a
// changed generator re-runs only its own stage (v5 4.1).
//
// That is also the phone path (v5 Phase 6, third item): a run made on a GitHub Actions runner is a folder, and a folder is
// enough to write its codebase, verify it at L4, and read the result in an AI client.

export interface CodegenInputs {
  schema: 'dea.codegen-inputs/1';
  site: string;
  target: SiteInput['target'];
  /** the design evidence, relative to the run folder (or absolute, for a run that was moved) */
  design: string | null;
  /** the recording and the rebuilt pipeline, relative to the run folder */
  rebuild: string;
  /** the kit's stack read, relative to the run folder */
  stack: string;
  fonts: FontFile[];
  swapFont: FontFile | null;
  /** the kit's own shader modules: the site's GLSL with the uniforms the run measured */
  shaderModules: NonNullable<SiteInput['shaderModules']>;
  /** the hero plan the run wrote, and the decoded singleton layer it points at */
  hero: { manifest: string | null; layer: string | null };
}

/** A path recorded in a run, read back where the run actually is: an artifact unpacked somewhere else keeps working. */
export function resolveIn(base: string, rel: string | null | undefined): string | null {
  if (!rel) return null;
  if (!isAbsolute(rel)) return join(base, rel);
  if (existsSync(rel)) return rel;
  // the run moved (a GitHub Actions artifact): look for the same folder inside it
  const inside = join(base, basename(rel));
  return existsSync(inside) ? inside : null;
}

const rel = (base: string, abs: string): string => {
  const r = relative(base, abs);
  return r.startsWith('..') ? abs : r;
};

const parseJson = (text: string | null): unknown => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/**
 * The inputs a run's codebase was written from, saved beside the run's evidence. Written by `dea extract` before the two
 * codegen stages run; read by `regenerate()`, which is why a second extraction of the same evidence emits the same files.
 */
export async function writeCodegenInputs(runDir: string, doc: Omit<CodegenInputs, 'schema'>): Promise<string> {
  const file = join(runDir, 'kit', 'codegen-inputs.json');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify({ schema: 'dea.codegen-inputs/1', ...doc }, null, 2)}\n`);
  return file;
}

/** Read `kit/codegen-inputs.json`, or say by name what a run is missing to be regenerated. */
export async function readCodegenInputs(runDir: string): Promise<CodegenInputs | null> {
  const raw = await readFile(join(runDir, 'kit', 'codegen-inputs.json'), 'utf8').catch(() => null);
  if (!raw) return null;
  try {
    const doc = JSON.parse(raw) as CodegenInputs;
    return doc?.schema === 'dea.codegen-inputs/1' ? doc : null;
  } catch {
    return null;
  }
}

export interface RegenStage {
  stage: 'site' | 'engine';
  reused: boolean;
  key: string;
  files: number;
  made?: string;
  line: string;
}

export interface RegenResult {
  runId: string;
  url: string;
  outDir: string;
  stages: RegenStage[];
  files: Record<string, string>;
  l4: L4Report | null;
  report: string;
  line: string;
  gaps: string[];
}

export interface RegenOptions {
  /** the run folder (an extraction's folder, or an unpacked CI artifact) */
  runDir: string;
  /** where the codebase is written: the run folder itself by default, under site/ */
  outDir?: string;
  /** write the files (default true); false reads and verifies what is there */
  write?: boolean;
  cache?: ContentCache | null;
  engine?: 'auto' | 'buttermax' | 'off' | null;
  maxLines?: number;
}

/** The hero plan and the decoded singleton layer, as the bytes the run wrote. */
export interface HeroEvidence {
  manifest: string | null;
  layer: string | null;
}

/** What the site stage reads, hashed: the version in `stages.ts` plus this is the stage's key. */
export async function siteFingerprint(input: CodegenInputs, designDir: string | null, hero: HeroEvidence, localAssets: string[] = []): Promise<string> {
  return hashJson({
    site: input.site,
    target: input.target,
    fonts: input.fonts,
    swapFont: input.swapFont,
    shaderModules: input.shaderModules.map((m) => ({ file: m.file, name: m.name, code: hashFiles({ [m.file]: m.code }) })),
    design: await hashTree(designDir),
    hero: hashJson(hero),
    // Round 97: the run's own local files (the textures a sampler names) are an input of the stage, so a run that gained one is a
    // different stage, not a cached one
    localAssets,
  });
}

/** What the engine stage reads, hashed: the recording's own files and the kit's stack read. */
export async function engineFingerprint(rebuildDir: string | null, stackText: string | null, only: string | null): Promise<string> {
  return hashJson({ rebuild: await hashTree(rebuildDir), stack: stackText ? hashFiles({ 'stack.json': stackText }) : null, only });
}

/**
 * Write a run's codebase again from its own evidence. No browser, no network, no capture: the design evidence, the recording
 * and the kit's modules are read from the run folder, both codegen stages run through the content-hash cache, and the result
 * is verified by the L4 gate.
 */
export async function regenerate(opts: RegenOptions): Promise<RegenResult> {
  const runDir = opts.runDir;
  const runJson = await readFile(join(runDir, 'run.json'), 'utf8').catch(() => null);
  let runId = basename(runDir);
  let url = '';
  if (runJson) {
    try {
      const doc = JSON.parse(runJson) as { meta?: { id?: string; url?: string } };
      runId = doc.meta?.id ?? runId;
      url = doc.meta?.url ?? '';
    } catch {
      /* a run with a broken run.json is still regenerated from its evidence */
    }
  }
  const inputs = await readCodegenInputs(runDir);
  if (!inputs)
    throw new Error(
      `${runDir} has no kit/codegen-inputs.json: it was made before the codegen inputs were saved, so what its codebase came from cannot be proven; run "dea extract ${url || '<url>'} --site-code" again`,
    );
  const designDir = resolveIn(runDir, inputs.design) ?? (existsSync(join(runDir, 'design')) ? join(runDir, 'design') : null);
  const rebuildDir = resolveIn(runDir, inputs.rebuild);
  const stackPath = resolveIn(runDir, inputs.stack);
  const heroManifest = inputs.hero.manifest ? await readFile(resolveIn(runDir, inputs.hero.manifest) ?? '', 'utf8').catch(() => null) : null;
  const heroLayer = inputs.hero.layer ? await readFile(resolveIn(runDir, inputs.hero.layer) ?? '', 'utf8').catch(() => null) : null;
  const hero: HeroEvidence = { manifest: heroManifest, layer: heroLayer };
  // Round 96: a font's `source` is where the run that captured it kept the bytes, and a run that moved (or was unpacked as an
  // artifact) records a path on another machine. The same font is in the run itself, at the `file` the rebuild serves — so the
  // file is resolved here, where the run is, and the stage reads (and the writer copies) that one.
  const fonts = inputs.fonts.map((f) => ({ ...f, source: resolveIn(runDir, f.source) ?? resolveIn(runDir, f.file) ?? f.source }));
  const swapFont = inputs.swapFont
    ? { ...inputs.swapFont, source: resolveIn(runDir, inputs.swapFont.source) ?? resolveIn(runDir, inputs.swapFont.file) ?? inputs.swapFont.source }
    : null;
  const outDir = opts.outDir ?? runDir;
  const write = opts.write !== false;
  const site = url || inputs.site;
  const localAssets = await localAssetPaths(runDir);

  const stages: RegenStage[] = [];
  const files: Record<string, string> = {};
  const gaps: string[] = [];

  const siteStage = await runCodegenStage({
    stage: 'site',
    fingerprint: await siteFingerprint(inputs, designDir, hero, localAssets),
    cache: opts.cache ?? null,
    produce: async () => {
      const s = await siteCodegen({
        site,
        designDir,
        fonts,
        swapFont,
        hero: { manifest: parseJson(heroManifest) as never, layerModule: heroLayer },
        shaderModules: inputs.shaderModules,
        localAssets,
        assetRoot: runDir,
        target: inputs.target,
      });
      return s ? { files: s.files, report: s.report, line: s.line, assets: s.assets } : null;
    },
  });
  if (siteStage) {
    Object.assign(files, siteStage.files);
    stages.push({
      stage: 'site',
      reused: siteStage.reused,
      key: siteStage.key.slice(0, 12),
      files: Object.keys(siteStage.files).length,
      made: siteStage.made,
      line: siteStage.line,
    });
    if (write) {
      await writeFiles(outDir, siteStage.files, ['report/site.md', siteStage.report]);
      const carried = await copySiteAssets(join(outDir, 'site'), siteStage.assets ?? [], runDir);
      for (const path of carried.missing) gaps.push(`file ${path} was not in the run, so the path the codebase names for it answers 404`);
    }
  } else gaps.push('site: the run holds no design evidence (sheets, DOM or routes), so no codebase is written');

  const stackText = stackPath ? await readFile(stackPath, 'utf8').catch(() => null) : null;
  const engineStage = await runCodegenStage({
    stage: 'engine',
    fingerprint: await engineFingerprint(rebuildDir, stackText, opts.engine ?? null),
    cache: opts.cache ?? null,
    produce: async () => {
      const e = await engineCodegen({ site, rebuildDir, stack: stackText ? JSON.parse(stackText) : null, only: opts.engine ?? null });
      return { files: e.files, report: e.report, line: e.line };
    },
  });
  if (engineStage) {
    Object.assign(files, engineStage.files);
    stages.push({
      stage: 'engine',
      reused: engineStage.reused,
      key: engineStage.key.slice(0, 12),
      files: Object.keys(engineStage.files).length,
      made: engineStage.made,
      line: engineStage.line,
    });
    if (write) await writeFiles(outDir, engineStage.files, ['report/engine.md', engineStage.report]);
  }

  const l4 = Object.keys(files).length ? checkL4(files, { maxLines: opts.maxLines ?? L4_MAX_LINES }) : null;
  const report = renderRegenMd({ runId, url: site, outDir, stages, l4, gaps, files });
  if (write && l4) await writeFiles(outDir, { 'l4.json': `${JSON.stringify(l4, null, 2)}\n` }, ['report/l4.md', renderL4Md(l4)]);
  const reused = stages.filter((s) => s.reused).length;
  const line = stages.length
    ? `regenerated ${Object.keys(files).length} file(s) from ${runDir}: ${stages.map((s) => `${s.stage} ${s.reused ? 'from cache' : 'written'} (${s.files} file(s))`).join(', ')}${l4 ? ` — ${l4.pass ? 'L4 passes' : 'L4 fails'}` : ''}${reused ? `; ${reused} stage(s) reused` : ''}`
    : 'regenerated nothing: the run holds no evidence the codegen stages read';
  if (write)
    await writeFile(
      join(outDir, 'generate.json'),
      `${JSON.stringify({ schema: 'dea.generate/1', runId, site: url, stages, l4: l4 ? { pass: l4.pass, rules: l4.rules.map((r) => ({ rule: r.rule, status: r.status, findings: r.findings.length })) } : null, gaps }, null, 2)}\n`,
    ).catch(() => {});
  return { runId, url: site, outDir, stages, files, l4, report, line, gaps };
}

/**
 * The local files a run kept under its own folders (`public/textures/…`, `textures/…`, `public/fonts/…`), as paths relative to
 * the run.
 *
 * Round 97: a site's shader modules and DOM name files by path (`/textures/1-t9.png`), and the only honest source for those bytes
 * is what the run itself kept — the assets stage's copies under `public/`, and the copy the kit's preview serves from `textures/`.
 * A path named by the site and absent here is a gap; nothing is fetched to fill it.
 */
export async function localAssetPaths(runDir: string): Promise<string[]> {
  const out = new Set<string>();
  const walk = async (relPath: string, depth: number): Promise<void> => {
    if (depth > 3) return;
    const entries = await readdir(join(runDir, relPath), { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      const child = relPath ? `${relPath}/${e.name}` : e.name;
      if (e.isDirectory()) await walk(child, depth + 1);
      else if (e.isFile()) out.add(child);
    }
  };
  for (const root of ['public/textures', 'textures', 'public/images', 'assets']) await walk(root, 1);
  return [...out].sort();
}

/**
 * Copy the bytes a stage's `@font-face` rules and its shader modules' sampler lines point at into the codebase it wrote.
 *
 * A font or a texture is not text, so it is not in the stage's file map: `styles/fonts.css` says `url("/fonts/x.woff2")` and a
 * shader module says `file: '/textures/1-t9.png'`, and each file has to exist under `site/public/`, or a served build answers 404
 * and sets the site's text in a fallback face while its shaders sample nothing. The copy is byte for byte — the run already proved
 * the font's licence (`fontTools`, `fsType`) — and `copyFile` re-encodes nothing. A source the run no longer holds is named, never
 * invented.
 */
export async function copySiteAssets(siteDir: string, assets: SiteAsset[], runDir?: string): Promise<{ copied: string[]; missing: string[] }> {
  const copied: string[] = [];
  const missing: string[] = [];
  for (const a of assets) {
    const to = join(siteDir, a.path);
    // the run's own copy of the file is the fallback: a recorded source path can name a folder this machine does not have
    const from = [a.source, runDir ? join(runDir, a.path) : null].filter((p): p is string => Boolean(p));
    try {
      await mkdir(dirname(to), { recursive: true });
      let done = false;
      for (const source of from) {
        try {
          await copyFile(source, to);
          done = true;
          break;
        } catch {
          /* the next candidate */
        }
      }
      if (done) copied.push(a.path);
      else missing.push(a.path);
    } catch {
      missing.push(a.path);
    }
  }
  return { copied, missing };
}

async function writeFiles(base: string, files: Record<string, string>, extra: [string, string] | null = null): Promise<void> {
  for (const [name, body] of Object.entries(files)) {
    // the codegen stages key their files from the run folder (`site/app/page.tsx`), which is where they land
    const p = join(base, name);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, body);
  }
  if (extra) {
    const p = join(base, extra[0]);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, extra[1]);
  }
}

/** Every file under a folder, keyed by its path relative to that folder. */
export async function readTree(dir: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const walk = async (relPath: string): Promise<void> => {
    const entries = await readdir(join(dir, relPath), { withFileTypes: true }).catch(() => []);
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const child = relPath ? `${relPath}/${e.name}` : e.name;
      if (e.isDirectory()) await walk(child);
      else if (e.isFile()) {
        const body = await readFile(join(dir, child), 'utf8').catch(() => null);
        if (body != null) out[child] = body;
      }
    }
  };
  await walk('');
  return out;
}

/**
 * A file that is not text: a font the codebase carries, an image, a model. It is served, not read, so it is not code the gate can
 * measure — and reading a WOFF2 as UTF-8 would hand the 400-line rule a line count made of the file's own random bytes.
 */
const BINARY_FILE = /\.(woff2?|ttf|otf|eot|png|jpe?g|webp|avif|gif|ico|svgz|glb|gltf|ktx2?|hdr|exr|mp4|webm|mp3|ogg|wav|bin|zip|pdf)$/i;

/** The L4 gate over a folder's `site/`: what `dea verify` reads, and what CI gates a run's codebase on. */
export async function verifySiteFolder(
  dir: string,
  opts: { maxLines?: number; typecheck?: L4ToolResult; lint?: L4ToolResult } = {},
): Promise<{ siteDir: string; files: Record<string, string>; l4: L4Report }> {
  const siteDir = existsSync(join(dir, 'site')) ? join(dir, 'site') : dir;
  const all = await readTree(siteDir);
  // the gate's own declaration file (dea verify --tools writes it) is not the site's code, and neither is a byte asset it serves
  const files: Record<string, string> = {};
  for (const [name, body] of Object.entries(all)) {
    if (name.startsWith('.l4/') || name.startsWith('node_modules/')) continue;
    if (BINARY_FILE.test(name)) continue;
    files[name] = body;
  }
  return { siteDir, files, l4: checkL4(files, { maxLines: opts.maxLines ?? L4_MAX_LINES, typecheck: opts.typecheck, lint: opts.lint }) };
}

function renderRegenMd(input: {
  runId: string;
  url: string;
  outDir: string;
  stages: RegenStage[];
  l4: L4Report | null;
  gaps: string[];
  files: Record<string, string>;
}): string {
  const L: string[] = [];
  L.push('# Regenerated from the run’s own evidence (Phase 6)', '');
  L.push(
    `Run \`${input.runId}\`${input.url ? ` for ${input.url}` : ''}, written to \`${rel(process.cwd(), input.outDir)}\`. No browser was opened and nothing was fetched: the stages read the run folder.`,
    '',
  );
  L.push('| stage | result | files | cache key | generator |', '| --- | --- | --- | --- | --- |');
  for (const s of input.stages)
    L.push(
      `| ${s.stage} | ${s.reused ? `from the cache${s.made ? ` (written ${s.made})` : ''}` : 'written'} | ${s.files} | \`${s.key}\` | \`${s.stage === 'site' ? 'dea.site' : 'dea.engine'}\` |`,
    );
  if (input.gaps.length) {
    L.push('', '## Gaps', '');
    for (const g of input.gaps) L.push(`- ${g}`);
  }
  if (input.l4)
    L.push(
      '',
      `## L4`,
      '',
      `**${input.l4.pass ? 'Passes' : 'Fails'}** — ${input.l4.rules.map((r) => `${r.rule}: ${r.status}`).join(', ')}. The full table is \`report/l4.md\`.`,
    );
  return L.join('\n');
}
