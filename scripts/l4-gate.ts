// Phase 6 (Round 94): the L4 gate CI runs.
//
// It is a real run of the real code, not a fixture that only the test knows: a run folder is written the way an extraction
// leaves one, `regenerate()` writes its codebase from that folder with no browser and no network, the same call is made a
// second time to prove the content-hash cache serves it, and then `verify --tools` — `tsc --noEmit` and `biome lint`
// included — must pass every rule v5 2.3 names.
//
//   pnpm check:l4
//
// Exit code 0 means every L4 rule that can run here passed; 1 names the rule that did not.

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ContentCache } from '../packages/core/src/cache.ts';
import { renderL4Md } from '../packages/core/src/extract/codegen/l4.ts';
import { runL4Tools } from '../packages/core/src/extract/codegen/l4tools.ts';
import { regenerate, verifySiteFolder } from '../packages/core/src/extract/codegen/regen.ts';
import { writeFixtureRun } from '../packages/core/test/fixtures/round94/run.ts';

const work = await mkdtemp(join(tmpdir(), 'dea-l4-'));
const runDir = join(work, '20261211-120000-example-test-aaaa1111');
const cache = new ContentCache({ dir: join(work, 'cache') });
let code = 0;
try {
  await writeFixtureRun(runDir);
  const first = await regenerate({ runDir, cache });
  console.log(first.line);
  for (const s of first.stages) console.log(`  ${s.stage}: ${s.reused ? 'from cache' : 'written'}, ${s.files} file(s), key ${s.key}`);

  const second = await regenerate({ runDir, cache });
  const reused = second.stages.filter((s) => s.reused).length;
  console.log(`  second pass: ${reused}/${second.stages.length} stage(s) from the content-hash cache (no capture, no re-emit)`);
  if (reused !== second.stages.length) {
    console.error('::error::the codegen stage cache did not serve the same evidence twice: Phase 6 asks for it to');
    code = 1;
  }

  const tools = await runL4Tools({ dir: join(runDir, 'site'), from: process.cwd() });
  const { l4 } = await verifySiteFolder(runDir, { typecheck: tools.typecheck, lint: tools.lint });
  console.log(`\n${renderL4Md(l4)}\n`);
  if (!l4.pass) {
    for (const r of l4.rules.filter((x) => x.status === 'fail')) console.error(`::error::L4 ${r.rule} failed (${r.findings.length} finding(s))`);
    code = 1;
  }
  const skipped = l4.rules.filter((r) => r.status === 'skipped');
  if (skipped.length) {
    for (const r of skipped) console.error(`::error::L4 ${r.rule} did not run: ${r.note ?? ''}`);
    code = 1;
  }
} catch (e) {
  console.error(`::error::the L4 gate threw: ${(e as Error).message}`);
  code = 1;
} finally {
  await rm(work, { recursive: true, force: true });
}
process.exit(code);
