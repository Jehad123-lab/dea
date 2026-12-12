import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ContentCache } from '../../cache.ts';
import { cacheKey } from '../../cache.ts';
import type { SiteAsset } from './site.ts';

// Phase 6 (Round 94): the stage cache the v5 roadmap asks for — "so regenerating doesn't recapture".
//
// v5 4.1: "Each stage writes content-hashed files to the cache (DEA already has cache.ts). Changing a generator re-runs only
// stages 6–7; a new capture re-runs everything after stage 1 only for files that changed."
//
// This is that for the two codegen stages (Phase 4's site, Phase 5's engine). A stage's key is the hash of the evidence it
// reads and the version of the generator that reads it, so:
//   - the same evidence and the same generator → the files are served from the cache, no work and no capture;
//   - a bump in the generator's version → every entry of that stage is stale, and only that stage re-runs;
//   - a changed capture (a different design folder, a new recording) → a different key, and only the stages that read it.
// The entry keeps the files, the report and the one-line summary the stage produced, and it is immutable (it never ages out:
// a content hash is not a timestamp).

/** The generator's own version: bump it whenever an emitted file may change, and only that stage's entries go stale. */
export const CODEGEN_VERSIONS = {
  // /4 (Round 95): the item interface, the button/anchor attributes, the route page's PageContent, the stylesheet split
  site: 'dea.site/5',
  // /4 (Round 95): the summary line names the library the stack reader found instead of "none in the recording"
  engine: 'dea.engine/4',
} as const;

export type CodegenStage = keyof typeof CODEGEN_VERSIONS;

export interface StageOutput {
  files: Record<string, string>;
  report: string;
  line: string;
  /** files the stage hands the writer as bytes rather than text (a font the licence check passed), copied unchanged */
  assets?: SiteAsset[];
}

export interface StageRun extends StageOutput {
  stage: CodegenStage;
  /** the content hash the stage was keyed on, so a report can say what it read */
  key: string;
  reused: boolean;
  /** when the entry in the cache was written (the same as `reused` unexplained: a cached entry's own time) */
  made?: string;
}

/** JSON with object keys sorted, so two equal inputs hash equal whatever order they were written in. */
export function stableJson(value: unknown): string {
  const norm = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(norm);
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v as Record<string, unknown>).sort()) out[k] = norm((v as Record<string, unknown>)[k]);
      return out;
    }
    return v;
  };
  return JSON.stringify(norm(value));
}

export function hashJson(value: unknown): string {
  return createHash('sha256').update(stableJson(value)).digest('hex');
}

/** The hash of some files' bytes: name and content, sorted, so a renamed file is a different stage input. */
export function hashFiles(files: Record<string, string | Uint8Array>): string {
  const h = createHash('sha256');
  for (const name of Object.keys(files).sort()) {
    const body = files[name];
    h.update(name)
      .update('\u0000')
      .update(typeof body === 'string' ? body : Buffer.from(body))
      .update('\u0000');
  }
  return h.digest('hex');
}

/**
 * The hash of a folder's files, walked in sorted order. `skip` leaves out what a stage does not read (a screenshot, a
 * preview), so an unrelated file landing beside the evidence does not throw the key away.
 */
export async function hashTree(dir: string | null | undefined, skip: (rel: string) => boolean = () => false): Promise<string> {
  if (!dir) return hashFiles({});
  const out: Record<string, string> = {};
  const walk = async (rel: string): Promise<void> => {
    const entries = await readdir(join(dir, rel), { withFileTypes: true }).catch(() => []);
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const child = rel ? `${rel}/${e.name}` : e.name;
      if (skip(child)) continue;
      if (e.isDirectory()) await walk(child);
      else if (e.isFile()) {
        const body = await readFile(join(dir, child)).catch(() => null);
        if (body) out[child] = body.toString('base64');
      }
    }
  };
  await walk('');
  return hashFiles(out);
}

/** The key one stage is cached under: its name, the generator's version, and the hash of everything it reads. */
export function codegenKey(stage: CodegenStage, fingerprint: string): string {
  return cacheKey('codegen', CODEGEN_VERSIONS[stage], stage, fingerprint);
}

/**
 * Run one codegen stage through the cache. A hit returns the files the stage wrote when the same evidence met the same
 * generator; a miss runs `produce` and keeps what it wrote. A stage that produced nothing (`null`) is not cached: an empty
 * answer is a fact about this run's evidence, not about the next one.
 */
export async function runCodegenStage(input: {
  stage: CodegenStage;
  fingerprint: string;
  cache?: ContentCache | null;
  produce: () => Promise<StageOutput | null>;
}): Promise<StageRun | null> {
  const key = codegenKey(input.stage, input.fingerprint);
  const cache = input.cache ?? null;
  if (cache) {
    const dir = await cache.get('codegen', key);
    if (dir) {
      const raw = await readFile(join(dir, 'out.json'), 'utf8').catch(() => null);
      if (raw) {
        try {
          const doc = JSON.parse(raw) as StageOutput & { made?: string };
          cache.stats.reused.push({ what: `codegen ${input.stage}`, at: doc.made ?? '' });
          return { stage: input.stage, key, reused: true, made: doc.made, files: doc.files, report: doc.report, line: doc.line, assets: doc.assets ?? [] };
        } catch {
          /* a corrupt entry is a miss, not an error */
        }
      }
    }
  }
  const made = new Date().toISOString();
  const out = await input.produce();
  if (!out) return null;
  if (cache)
    await cache
      .put(
        'codegen',
        key,
        { stage: input.stage, version: CODEGEN_VERSIONS[input.stage], made, immutable: true },
        { 'out.json': JSON.stringify({ ...out, made }) },
      )
      .catch(() => {});
  return { stage: input.stage, key, reused: false, made, files: out.files, report: out.report, line: out.line, assets: out.assets ?? [] };
}
