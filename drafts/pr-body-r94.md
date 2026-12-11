**Phase 6 of the v5 plan** (roadmap, "Phase 6: Scale and maintainability"), branched from `main` at `901e983` (PR #85 merged), so this diff is **Round 94 only**. Not merged.

## What Phase 6 asked for, and what this does

| Phase 6 / v5 | This PR |
| --- | --- |
| "Stage cache so regenerating doesn't recapture" (6.2) / "Each stage writes content-hashed files to the cache… Changing a generator re-runs only stages 6–7" (4.1) | `extract/codegen/stages.ts` — a stage's key is its name, its generator version (`CODEGEN_VERSIONS`) and the SHA-256 of everything it reads (the design folder walked file by file, the recording, the stack read, the fonts, the kit's shader modules, the hero plan), with JSON normalised. Both codegen stages run through it inside `dea extract`, and `dea generate <run>` writes a run's `site/` again **from the run folder alone**: no browser, nothing fetched. `kit/codegen-inputs.json`, written by the extraction, is what makes that exact. |
| "L4 checks in CI (no tapes, provenance, typecheck, file size)" | `extract/codegen/l4.ts` + `dea verify [--tools]`: all seven checks of v5 2.3, as measured, and the gate script `pnpm check:l4` runs a regenerated codebase through them in CI. |
| "Phone path: run on GitHub Actions, read results in your AI client" | `dea import <folder>` + `docs/ci-proposed/phone.yml`: a `workflow_dispatch` run decodes a URL on a runner and uploads the whole run; the phone unzips it, imports it, and reads it with `dea report`, `dea generate`, `dea verify --tools`. |
| Exit: "all three sites at L4 for the scopes they reached; a fourth site runs with no new code except plugins" | **Not claimed**: it needs a real run of each site on a machine that can render them (`dea extract <url> --site-code`, `dea verify <run> --tools`). The gate and the path to it are here. |

## The L4 gate, as measured

| rule | how it is read |
| --- | --- |
| `tapes` | no path in the codebase is a recorded tape or frame (`tapes/`, `frames/`, `*.tape.json`, `pipeline.json`, `*.bin`), and no JSON holds a recorded series (an array of ≥ 64 numbers) or a frame blob. The recording stays in the run, where it is evidence. |
| `provenance` | every `.ts`/`.tsx`/`.js`/`.css` module carries an `@evidence measured|decoded|port|glue|src|rt|org|choice|fitted` header in its first 15 lines. JSON data files are counted separately (their provenance is `site/dea/provenance.json` and their own `schema`). |
| `typecheck` | `tsc --noEmit` over every generated module, with the packages the site imports declared `any` in `.l4/environment.d.ts` — three's members listed from the code's own `THREE.<Name>` uses, so the site's own types are checked and an uninstalled dependency is not an error. |
| `lint` | `biome lint` over the generated source files. |
| `file-size` | no file over 400 lines (v5's number). |
| `numbers` | a literal is cited when it is a design token's value (read from the generated stylesheets' custom properties, hex colours excluded), or an arithmetic identity (`0`, `1`, `−1`), or an `@evidence` comment on its line or within 15 lines above it, or inside a module whose header declares `@numbers: <kind>`. |
| `one-place` | an asset path or a sentence written in two generated modules. Content JSON is data, not code. |

**A skipped rule is not a pass.** Typecheck and lint are only as good as who ran them: without `--tools` the report says `skipped` and names the command, and the CI gate fails if any rule was skipped.

Two rules accept a **visible declaration** (`// @numbers: glue — …`, `// @size: glue — …`) instead of a silent pass; the report names every module that declares one, with its line count and the number of literals covered.

## What the gate found in the generated code (fixed here, not waived)

- `site/shaders/shaders/<Name>.js` — the kit's shader modules were written under `shaders/` twice.
- `site/runtime/bus.ts` — 435 lines with no provenance header; now headed `@evidence glue:` with `@numbers: glue` and `@size: glue` naming the one input bus every kit ships byte for byte.
- `gen-r3f` — `QUADS` was `any[]` and React keys were array indices, so the generated site neither typechecked nor linted; keys are now the page's own heading, sentence, image and link, `QUADS` has a type, and a measured `<img>` without the file's intrinsic size carries a stated `biome-ignore` instead of an invented width.
- The emitted engine compared a driver's `axis` against `'aspect'`, which its own union did not have.
- The port's arithmetic (strip→triangle indices, the pointer's starting centre, the clear bits, the clear colour's channels, program-id keys, `glslVersion`) now carries the `@evidence port:`/`@evidence measured:` line that says what it is.
- The generated `package.json` gained `typecheck` and `lint` scripts and a biome devDependency, so the same commands exist in the site's own project.

## Where the workflows are (and why)

The two workflow files are **not** in `.github/workflows/` in this branch. The credential this branch was pushed with is a GitHub App installation without the `workflows` permission, and GitHub refuses a push that creates or updates a file there:

```
! [remote rejected] … (refusing to allow a GitHub App to create or update workflow `.github/workflows/ci.yml` without `workflows` permission)
```

So they ship as reviewed files to apply, and the code they run is on the branch:

- `docs/ci-proposed/phase6-ci-job.yml` — the **"L4 gate"** job for `ci.yml` (runs `pnpm check:l4`).
- `docs/ci-proposed/phone.yml` — the **"Phone path"** workflow.

```bash
git checkout round94-phase6-scale-and-l4-ci
cp docs/ci-proposed/phone.yml .github/workflows/phone.yml
# paste the job from docs/ci-proposed/phase6-ci-job.yml into .github/workflows/ci.yml
```

`pnpm check:l4` is the same command the job runs, and it passes locally on this branch (see below), so applying the job adds no new failure surface.

## Evidence

- `round94.test.ts` — **17 unit tests**: every L4 rule failing on the thing it names and passing without it (a tape inside the site vs the recording staying in the run; a module with no header; a file over 400 lines and one that declares its own length; a literal cited by token, identity, the evidence above it, or its module's declaration — and one that is not; a hex colour not read as a number; an asset path and a sentence written in two modules, with content JSON ignored; typecheck and lint never counted as a pass nobody ran); the cache's stable JSON and file/tree hashes, a key moving with its name and its evidence, a miss then a hit then a different evidence running again, an empty answer not cached; `regenerate()` writing the codebase and the L4 report from a run folder, serving both stages from the cache, **re-running only the site stage when only the stylesheet changed**, refusing a run made before this round **by name**, reading a run that moved (a recorded absolute design path that no longer exists falls back to the folder of that name), and verifying a folder from disk while ignoring the gate's own declaration file; and `importRun()` filing a run under its id, re-pointing the design folder it names, saying the trace folder was not in what was imported, and refusing a second copy or a folder that is not a run.
- `round94.e2e.test.ts` — **one real-browser test** (CI's Chromium; this container has no launchable browser): a page's own WebGL2 ping-pong frame is recorded through the real recorder, rebuilt into a pipeline, written into a run folder, and then generated and verified **with the browser closed** — the port carries the recording's own 128×128 target and `repeats: 4`, every module parses, `tsc` and `biome` both pass, and a second regeneration is served from the cache.
- Locally: `pnpm check:l4` passes — 33 files, 1,782 lines, all seven rules (typecheck and lint included); `biome` **0 errors** (17 warnings, 27 infos), `tsc` clean, `vitest` **1023 passed / 37 skipped / 6 failed** — the same six this container always fails (five PDF tests that need Node's `Iterator`, `round10`'s passwd read, `hub doctor`'s capability read).

## What this PR does not do (honest)

- **No L4 number for any of the three sites.** That needs a real run of each on a machine that can render them; the gate, the command and the phone path to run it are here.
- `typecheck` and `lint` prove the generated code as DEA wrote it, not that the site builds with its real dependencies installed (`npm install && npm run build` in `site/` is that proof; the generated `package.json` carries the scripts).
- The content-hash cache covers the two codegen stages. The capture stages keep v4's time-based entry (`--from`, and the cache's 24 h age limit) unchanged.
- Phase 5's gaps stay gaps: a site's own per-frame JavaScript values, uniform blocks as UBOs, and meshes are not invented here either.
- The phone path decodes on a runner with no GPU, so a site that needs real hardware carries what could be measured and names the rest as gaps.
