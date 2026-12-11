# The phone path: run on GitHub Actions, read in your AI client

v5 Phase 6: *"Phone path: run on GitHub Actions, read results in your AI client."*

Decoding a site needs a browser and a process that can hold it for minutes. Reading what a run found needs neither. So the
capture happens on a GitHub runner, the whole run comes back as an artifact, and the phone only reads it.

## 1. Start the run (from the phone)

The workflow is `docs/ci-proposed/phone.yml`; copy it to `.github/workflows/phone.yml` (or apply it with `git apply`) to
make it appear in the repository's Actions. It ships as a proposal because the credential this branch was pushed with is a
GitHub App installation without the `workflows` permission, and GitHub refuses a push that writes a file under
`.github/workflows/`.

Actions → **Phone path** → *Run workflow* → paste the URL.

Inputs: `url` (required), `quick` (default on), `browser` (`chromium`, `chrome`, `msedge`), `engine` (`auto`, `buttermax`,
`off`), `site_code` (also write the Phase 4/5 codebase and its L4 report, default on).

The job runs `dea extract <url> --quick --site-code --home .dea-phone`, then `dea verify <run> --tools`, writes both
outputs into the run's summary, and uploads `dea-run-<run id>` with the whole run folder.

## 2. Bring the run down and file it

```bash
gh run download <run id> -n dea-run-20261211-120000-example-test-aaaa1111
unzip dea-run-*.zip -d dea-run
dea import dea-run                 # files it under its own id and re-points its stage folders
dea runs                           # it is now a normal run
```

`dea import` reads the run's `run.json` and copies the folder into the runs folder. A run names its stage folders
(`design`, `motion`, `assets`, `trace`) by absolute path, which stops being true the moment the folder moves: every one
that can be found inside what was imported is re-pointed at the copy, and one that cannot is said out loud instead of
being left as a path to a folder this machine never had.

## 3. Read it

```bash
dea report <run id>                # the run's own report: scores, what was measured, the gaps
dea generate <run id>              # write site/ again from the run folder: no browser, nothing fetched
dea verify <run id> --tools        # v5's L4 checks over that codebase, typecheck and lint included
```

`dea generate` runs the Phase 4 and Phase 5 codegen stages through the content-hash cache (`packages/core/src/extract/codegen/stages.ts`):

- the same evidence under the same generator is served from the cache, so a second `generate` writes nothing again;
- a bump in a generator's version (`CODEGEN_VERSIONS`) re-runs that stage and only that stage;
- changed evidence (a new design folder, a new recording) is a different key, and only the stages that read it re-run.

The inputs the stages were handed are saved in the run as `kit/codegen-inputs.json`, which is what makes a moved folder
regenerable at all: the design evidence it names, the kit's shader modules and the hero plan are read from the run, and the
L4 report is written beside them (`report/l4.md`, `l4.json`, `generate.json`).

## What this does not do

- A run made before Round 94 has no `kit/codegen-inputs.json`, and `dea generate` says so by name rather than guessing
  what its codebase was written from: run `dea extract <url> --site-code` again to get one.
- The runner has no GPU. A site whose WebGL needs real hardware can still refuse to draw there (`dea doctor`, `dea bench`);
  the run then carries what it could measure and names the rest as gaps, exactly as a run on any other machine would.
- The artifact is the run, not the rendered site: nothing on the phone plays the kit. `site/` is a codebase to read, edit
  and deploy elsewhere.
