import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ContentCache } from '../src/cache.ts';
import { importRun } from '../src/evidence/run.ts';
import { checkL4, L4_MAX_LINES, l4Line, renderL4Md, tokenNumbers, tokensFromCss } from '../src/extract/codegen/l4.ts';
import { readCodegenInputs, regenerate, verifySiteFolder, writeCodegenInputs } from '../src/extract/codegen/regen.ts';
import { CODEGEN_VERSIONS, codegenKey, hashFiles, hashJson, runCodegenStage, stableJson } from '../src/extract/codegen/stages.ts';
import { writeFixtureRun } from './fixtures/round94/run.ts';

// Round 94 (DEA v5 phase 6): scale and maintainability.
//
// Phase 6 asks for three things and an exit ladder: "Stage cache so regenerating doesn't recapture", "L4 checks in CI (no
// tapes, provenance, typecheck, file size)", "Phone path: run on GitHub Actions, read results in your AI client", and the
// exit "all three sites at L4 for the scopes they reached; a fourth site runs with no new code except plugins".
//
// Every test here is one of the promises rather than a fixture's shape: a rule fails when the thing it names is in the
// codebase and passes only when it is not; a stage is reused exactly when its evidence and its generator are unchanged; a
// run that moved to another machine is still readable; and what cannot be proven (no typecheck run, no evidence that a
// stage wrote this) is said, never counted as a pass.

const HEADER = '// @evidence measured: a fixture value, from design/dom.json\n';

describe('Round 94: L4 — the checks v5 2.3 names', () => {
  it('fails on a recorded tape in the codebase, and passes when the recording stays in the run', () => {
    const dirty = checkL4({ 'site/tapes/0001.json': '{"u":[0.1,0.2]}', 'site/app/page.tsx': `${HEADER}export const a = 1;\n` });
    expect(dirty.rules.find((r) => r.rule === 'tapes')?.status).toBe('fail');
    // a JSON that holds a recorded series is a tape whatever it is called
    const series = checkL4({ 'site/app/data.json': JSON.stringify({ values: Array.from({ length: 200 }, (_, i) => i / 7) }) });
    expect(series.rules.find((r) => r.rule === 'tapes')?.findings[0]?.message).toContain('200 recorded numbers');
    expect(dirty.pass).toBe(false);
    const clean = checkL4({ 'site/app/page.tsx': `${HEADER}export const a = 1;\n` });
    expect(clean.rules.find((r) => r.rule === 'tapes')?.status).toBe('pass');
  });

  it('needs a provenance header on every module, and counts data files apart', () => {
    const r = checkL4({
      'site/app/page.tsx': 'export const a = 1;\n',
      'site/components/Nav.tsx': `${HEADER}export default function Nav() { return null; }\n`,
      'site/styles/site.css': '/* @evidence measured: the captured sheet */\nbody { margin: 0; }\n',
      'site/content/home.json': '{"title":"Example"}',
    });
    const provenance = r.rules.find((x) => x.rule === 'provenance')!;
    expect(provenance.status).toBe('fail');
    expect(provenance.findings.map((f) => f.file)).toEqual(['site/app/page.tsx']);
    expect(provenance.checked).toBe(3); // .tsx, .tsx, .css — the JSON is data, and the note says so
    expect(provenance.note).toContain('1 data file');
  });

  it('fails a file over 400 lines, and lists a file that declares its own length', () => {
    const long = `${HEADER}${'const a = 1;\n'.repeat(L4_MAX_LINES + 1)}`;
    const r = checkL4({ 'site/app/big.ts': long });
    const over = r.rules.find((x) => x.rule === 'file-size')!.findings[0];
    expect(over.file).toBe('site/app/big.ts');
    expect(Number(over.value)).toBeGreaterThan(L4_MAX_LINES);
    const declared = checkL4({ 'site/runtime/bus.ts': `// @size: glue — one module by design\n${HEADER}${'const a = 1;\n'.repeat(420)}` });
    const size = declared.rules.find((x) => x.rule === 'file-size')!;
    expect(size.status).toBe('pass');
    expect(size.note).toContain('declared by its own header: site/runtime/bus.ts (422 lines, declared)');
  });

  it('cites a number by token, by identity, by the evidence above it, or by a module declaration', () => {
    const files = {
      'site/styles/site.css': '/* @evidence measured: the captured sheet */\n:root { --space-2: 0.75rem; --goal: 64rem; }\n',
      'site/app/ok.ts': [
        HEADER,
        'export const a = 0;',
        'export const b = 1;',
        '// @evidence measured: the recorded gap',
        'export const c = 12;',
        'export const d = 0.75;',
        'export const e = 64;',
      ].join('\n'),
    };
    const r = checkL4(files);
    expect(r.rules.find((x) => x.rule === 'numbers')?.status).toBe('pass');
    // a file’s header covers what is near it; a literal far below it has no evidence of its own
    const far = `${HEADER}${'\n'.repeat(16)}export const f = 3.5;\n`;
    const bad = checkL4({ 'site/app/bad.ts': far });
    const numbers = bad.rules.find((x) => x.rule === 'numbers')!;
    expect(numbers.status).toBe('fail');
    expect(numbers.findings[0]).toMatchObject({ file: 'site/app/bad.ts', value: '3.5' });
    // a declaration is not a silent pass: the module is named in the note
    const declared = checkL4({ 'site/runtime/bus.ts': `${HEADER}// @numbers: glue — DEA’s own wiring\nexport const k = 0.8;\n` });
    expect(declared.rules.find((x) => x.rule === 'numbers')?.note).toContain('site/runtime/bus.ts');
  });

  it('reads design tokens out of the stylesheets it is given', () => {
    const tokens = tokensFromCss({ 'site/styles/site.css': ':root { --space-2: 0.75rem; --ink: #111111; }' });
    expect(tokens['space-2']).toBe('0.75rem');
    const nums = tokenNumbers(tokens);
    expect(nums.has(0.75)).toBe(true);
    expect(nums.has(111111)).toBe(false); // `--ink: #111111` is a colour, not the number 111111
  });

  it('fails a string or asset path written in two modules, and ignores content JSON', () => {
    const files = {
      'site/components/Hero.tsx': `${HEADER}const a = "/assets/atlas.png";\nconst b = "A studio for the web that moves.";\n`,
      'site/components/Footer.tsx': `${HEADER}const a = "/assets/atlas.png";\nconst b = "A studio for the web that moves.";\n`,
      'site/content/home.json': '{"p":["/assets/atlas.png","A studio for the web that moves."]}',
    };
    const onePlace = checkL4(files).rules.find((x) => x.rule === 'one-place')!;
    expect(onePlace.status).toBe('fail');
    expect(onePlace.findings.map((f) => f.file).sort()).toEqual([
      'site/components/Footer.tsx',
      'site/components/Footer.tsx',
      'site/components/Hero.tsx',
      'site/components/Hero.tsx',
    ]);
  });

  it('never counts typecheck or lint as a pass that nobody ran, and carries a real result', () => {
    const files = { 'site/app/page.tsx': `${HEADER}export const a = 1;\n` };
    const skipped = checkL4(files);
    expect(skipped.rules.filter((r) => r.status === 'skipped').map((r) => r.rule)).toEqual(['typecheck', 'lint']);
    expect(skipped.pass).toBe(true); // nothing failed; the report names what did not run
    expect(l4Line(skipped)).toContain('2 skipped');
    const failing = checkL4(files, { typecheck: { ok: false, command: 'tsc --noEmit', log: 'page.tsx(1,1): error TS1005' } });
    expect(failing.pass).toBe(false);
    expect(renderL4Md(failing)).toContain('page.tsx(1,1): error TS1005');
    const passing = checkL4(files, { typecheck: { ok: true, command: 'tsc --noEmit' }, lint: { ok: true, command: 'biome lint .' } });
    expect(l4Line(passing)).toContain('all 7 rule(s) that ran passed');
  });
});

describe('Round 94: the content-hash stage cache', () => {
  it('hashes JSON whatever order it was written in, and files by name and bytes', () => {
    expect(stableJson({ b: 1, a: 2 })).toBe(stableJson({ a: 2, b: 1 }));
    expect(hashJson({ a: 1 })).not.toBe(hashJson({ a: 2 }));
    expect(hashFiles({ 'a.ts': 'x' })).not.toBe(hashFiles({ 'a.ts': 'y' }));
    expect(hashFiles({ 'a.ts': 'x' })).not.toBe(hashFiles({ 'b.ts': 'x' }));
  });

  it('keys a stage on its name, its generator version and its evidence', () => {
    expect(codegenKey('site', 'abc')).toBe(codegenKey('site', 'abc'));
    expect(codegenKey('site', 'abc')).not.toBe(codegenKey('engine', 'abc'));
    expect(codegenKey('site', 'abc')).not.toBe(codegenKey('site', 'abd'));
    expect(Object.keys(CODEGEN_VERSIONS)).toEqual(['site', 'engine']);
  });

  it('runs a stage once, then serves the same evidence from the cache', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r94-cache-'));
    try {
      const cache = new ContentCache({ dir });
      let runs = 0;
      const produce = async () => {
        runs++;
        return { files: { 'site/app/page.tsx': `${HEADER}export const a = 1;\n` }, report: '# site', line: 'site: 1 file' };
      };
      const first = await runCodegenStage({ stage: 'site', fingerprint: 'same', cache, produce });
      const second = await runCodegenStage({ stage: 'site', fingerprint: 'same', cache, produce });
      expect(first?.reused).toBe(false);
      expect(second?.reused).toBe(true);
      expect(runs).toBe(1);
      expect(second?.files).toEqual(first?.files);
      expect(second?.made).toBe(first?.made);
      // different evidence is a different key: the stage runs again
      const third = await runCodegenStage({ stage: 'site', fingerprint: 'other', cache, produce });
      expect(third?.reused).toBe(false);
      expect(runs).toBe(2);
      // a stage that produced nothing is not cached: an empty answer is about this evidence, not the next one
      expect(await runCodegenStage({ stage: 'engine', fingerprint: 'x', cache, produce: async () => null })).toBeNull();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('Round 94: regenerating a run without recapturing', () => {
  it('writes the run’s codebase from its own evidence, and the L4 gate passes it', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r94-regen-'));
    const cacheDir = await mkdtemp(join(tmpdir(), 'r94-regen-cache-'));
    try {
      const runDir = join(dir, '20261211-120000-example-test-aaaa1111');
      await writeFixtureRun(runDir);
      const r = await regenerate({ runDir, cache: new ContentCache({ dir: cacheDir }) });
      expect(Object.keys(r.files)).toContain('site/app/page.tsx');
      expect(Object.keys(r.files)).toContain('site/components/HomeGoal.tsx');
      expect(Object.keys(r.files)).toContain('site/engine/buttermax/index.ts');
      expect(r.stages.map((s) => s.stage)).toEqual(['site', 'engine']);
      expect(r.l4?.pass).toBe(true);
      expect(r.line).toContain('regenerated');
      // written where the run is, with the report and the machine-readable result beside it
      expect(await readFile(join(runDir, 'report/l4.md'), 'utf8')).toContain('# L4');
      expect(JSON.parse(await readFile(join(runDir, 'l4.json'), 'utf8')).schema).toBe('dea.l4/1');
      expect(JSON.parse(await readFile(join(runDir, 'generate.json'), 'utf8')).schema).toBe('dea.generate/1');
    } finally {
      await rm(dir, { recursive: true, force: true });
      await rm(cacheDir, { recursive: true, force: true });
    }
  });

  it('serves both stages from the cache, and re-runs only the stage whose evidence changed', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r94-reuse-'));
    const cacheDir = await mkdtemp(join(tmpdir(), 'r94-reuse-cache-'));
    try {
      const runDir = join(dir, '20261211-120000-example-test-aaaa1111');
      await writeFixtureRun(runDir);
      const cache = new ContentCache({ dir: cacheDir });
      const first = await regenerate({ runDir, cache });
      const second = await regenerate({ runDir, cache });
      expect(second.stages.every((s) => s.reused)).toBe(true);
      expect(second.files).toEqual(first.files);
      // a changed stylesheet is the site stage's evidence, not the engine's
      const sheet = await readFile(join(runDir, 'design/sheets/001-site.css'), 'utf8');
      await writeFile(join(runDir, 'design/sheets/001-site.css'), `${sheet}\n.card { color: var(--ink); }\n`);
      const third = await regenerate({ runDir, cache });
      expect(third.stages.find((s) => s.stage === 'site')?.reused).toBe(false);
      expect(third.stages.find((s) => s.stage === 'engine')?.reused).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
      await rm(cacheDir, { recursive: true, force: true });
    }
  });

  it('says by name what a run made before this round does not hold', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r94-old-'));
    try {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, 'run.json'), JSON.stringify({ meta: { id: '20261211-120000-example-test-bbbb2222', url: 'https://example.test/' } }));
      await expect(regenerate({ runDir: dir })).rejects.toThrow(/kit\/codegen-inputs\.json/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('reads a run that moved — an unpacked artifact — with its stage folders re-pointed', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r94-moved-'));
    try {
      const made = join(dir, 'made', '20261211-120000-example-test-aaaa1111');
      await writeFixtureRun(made);
      const moved = join(dir, 'artifact', '20261211-120000-example-test-aaaa1111');
      await cp(made, moved, { recursive: true });
      // the design folder is named inside the run: the input resolves there, whatever the run.json says about its origin
      const inputs = await readCodegenInputs(moved);
      expect(inputs?.design).toBe('design');
      const r = await regenerate({ runDir: moved });
      expect(r.l4?.pass).toBe(true);
      // and an absolute path that no longer exists falls back to the folder beside the run
      await writeCodegenInputs(moved, { ...inputs!, design: '/runners/work/dea/runs/old-design-run/design' });
      const r2 = await regenerate({ runDir: moved });
      expect(r2.l4?.pass).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('verifies a folder from disk, and ignores the gate’s own declaration file', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r94-verify-'));
    try {
      const runDir = join(dir, '20261211-120000-example-test-aaaa1111');
      await writeFixtureRun(runDir);
      await regenerate({ runDir });
      await mkdir(join(runDir, 'site', '.l4'), { recursive: true });
      await writeFile(join(runDir, 'site', '.l4', 'environment.d.ts'), 'declare module "three";\n');
      const { files, l4 } = await verifySiteFolder(runDir);
      expect(Object.keys(files).some((f) => f.startsWith('.l4/'))).toBe(false);
      expect(l4.pass).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('Round 94: the phone path — a run that came from another machine', () => {
  it('imports a run folder, files it under its id, and re-points the stage folders it names', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r94-import-'));
    try {
      const src = join(dir, 'artifact', '20261211-120000-example-test-aaaa1111');
      await writeFixtureRun(src);
      const design = join(dir, 'artifact', 'older-design-run', 'design');
      await mkdir(design, { recursive: true });
      await writeFile(join(design, 'design.json'), '{}');
      await writeFile(join(dir, 'artifact', 'older-design-run', 'run.json'), JSON.stringify({ meta: { id: '20261210-120000-example-test-cccc3333' } }));
      // the run names its design folder the way the runner's home did
      const runJson = JSON.parse(await readFile(join(src, 'run.json'), 'utf8')) as Record<string, unknown>;
      runJson.sources = { design: '/home/runner/work/dea/runs/older-design-run/design', trace: '/home/runner/work/dea/runs/gone-trace-run/trace' };
      await writeFile(join(src, 'run.json'), JSON.stringify(runJson));

      // the artifact the phone downloads holds every run: import the design run first, as `dea import` asks
      const root = join(dir, 'runs');
      await mkdir(join(root, 'older-design-run'), { recursive: true });
      await cp(join(dir, 'artifact', 'older-design-run'), join(root, 'older-design-run'), { recursive: true });
      const r = await importRun(src, { root });
      expect(r.id).toBe('20261211-120000-example-test-aaaa1111');
      const doc = JSON.parse(await readFile(join(r.dir, 'run.json'), 'utf8')) as { sources: Record<string, string | null> };
      expect(doc.sources.design).toBe(join(r.dir, '..', 'older-design-run', 'design'));
      expect(doc.sources.trace).toBeNull();
      expect(r.notes.join(' ')).toContain('trace');
      // the imported folder regenerates like any other run
      const regen = await regenerate({ runDir: r.dir });
      expect(regen.l4?.pass).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('refuses a folder that is not a run, and a second copy of the same id', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'r94-import2-'));
    try {
      const src = join(dir, 'artifact', '20261211-120000-example-test-aaaa1111');
      await writeFixtureRun(src);
      const root = join(dir, 'runs');
      await importRun(src, { root });
      await expect(importRun(src, { root })).rejects.toThrow(/already in/);
      await expect(importRun(dir, { root })).rejects.toThrow(/not a run folder/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
