# Changelog

All notable changes to DEA. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
project uses [Semantic Versioning](https://semver.org/).

## [0.2.0] - unreleased

The first version published to npm. 0.1.0 was never published: npm will not take `dea-cli@0.1.0`, because an unrelated
package of that name published and withdrew 0.1.0 in 2014 and npm never reuses a version number. Everything listed under
0.1.0 below ships in 0.2.0.

### Added

- Round 85: the site's `:hover` states, and a first screen that keeps its shape at any window. **The kit answered no pointer.** Round 84 measured it: the page layer is DEA's own absolutely placed boxes keyed by DOM path, `LET'S TALK` and `MENU` were pictures, and `grep hover` found nothing. `extract/hover.ts` now reads every rule the page's stylesheets hold whose selector carries `:hover` — through `@media`/`@supports`/`@layer` and CSS nesting (`&:hover`), resolving `var(--x)` to the value the element actually gets and dropping a declaration that only repeats the base computed style — and maps each onto the layout item it belongs to: the element itself when it was recorded, else the nearest recorded box inside it (`via: self | inside`). A second pass moves a **real** pointer (the browser's own hit testing sets `:hover`; a script cannot) over each pointing element, reads the computed style before, during and after, keeps the difference only when it reverts once the pointer leaves (an animation that stays changed is named and dropped), and waits out the element's own transition so a fade is read where it lands. `--hover-measure` forces it in a `--quick` run, `--hover-ms` sets its budget, and a page still behind its loading screen is left to the stylesheet read (a pointer there hovers the loader). The kit gets `[data-dea-k="…"]:hover` rules with the site's own declarations as `!important` (the items carry inline styles, which would otherwise win), a base rule with the element's `transition` and `cursor` and `pointer-events: auto` (the page layer is `pointer-events: none` so the WebGL canvas keeps its input), all inside `@media (hover: hover) and (pointer: fine)` so a touch screen keeps the resting look — in `index.html`/`preview/index.html`, `Hero.jsx` and the Next kit's `app/globals.css`, with `report/hover.json` holding every state and where it came from. On `lusion.co`: 4 states from 56 rules — `LET'S TALK`'s dots `scale(0)` and its label sliding `translate3d(1.5em,0,0)`, `MENU`'s dots rotating 270°, the logo's link — and they are in the shipped kit's CSS. **One scale for a first screen.** At 1280x720 the headline ran into the hero panel: the text's font size was in `vw` while its line positions were in `vh`, so the words grew while their gaps shrank (at 1280 the type was 32 px in 32 px gaps, at 1440 it is 36 px in 39.5 px gaps). A first screen is one picture, not a flow: it is now placed on a stage of the recorded aspect — `--dea-w: min(100vw, 100vh × W/H)`, `--dea-h: calc(var(--dea-w) × H/W)` on `:root`, every box, every font size and letter-spacing a share of those two lengths, the stage centred, the canvas confined to it — so the screen shrinks as one and is letterboxed instead of overlapping or clipping. At the size it was read, the stage *is* the window, so the reference render and every score are unchanged. Measured on the `lusion.co` kit at 1440x900, 1280x720, 768x1024 and 375x812: **0 text boxes overlapping, 0 off the window** (171 overlaps and a headline through the panel before). 18 new tests (12 unit: the mapping, the `!important` emission, the dropped layout/script-driven properties, the measured-over-declared merge, the summary, the stage's two lengths and the reference size exact; 3 in a real browser: a stylesheet `:hover` read onto the layout's own key with its transition, a script-turned-on state caught only by the pointer and an animation refused, and the kit's own page answering a real pointer in `rgb(0,0,0)`) plus 3 stage tests and 2 updated ones.
- Round 84: one stand-in per mesh, and the live input finally reaches it. **The dark slivers were two simplifications of one shape.** lusion.co draws each 4,940-vertex cross with several programs — a far/black pass (program #157) that has no normals and a lit pass (#160) that has — and `--own-assets` simplified the same vertex buffer once per program, each with its own attribute list: the count a stand-in may keep comes from the clustering, and a normal splits a cell by six, so the black pass got **656** vertices and the lit one **980**. Two different surfaces where the site draws one, so the black far copy came through along every arm and cap. `rebuild.ts` now groups the mesh draws by (vertex buffer, draw range, index) and simplifies **once**, from the draw that knows the most attributes; every program draws the identical arrays (in the kit all five stand-ins point at the same `data.bin` offsets) and keeps only the inputs its own shader reads. The clustering and the simplification are cached per mesh per call, not per draw — the 96 stand-ins of `lusion.co` cost 5 simplifications, not 96. **The budget was an 8-bit stand-in of a smooth tube.** 4,940 vertices squeezed into 980 turned every rounded cross into a faceted block: `STANDIN_DETAIL` (default 3, `--stand-in-detail`) raises the cap to 3× the clustering's count (2,940 vertices) and never past the site's own mesh, and the QEM collapse keeps the surface closed at that budget (0 open edges). Measured on `lusion.co`, same capture, `--own-assets --quick --to auto`, detail 1 → 3: **canvas 95.1% → 99.0%, page 98.9% → 99.8%, SSIM 93.5% → 98.9%**; t=0 now shows round tubes, the holes in the caps and no slivers, and the two passes still render exactly on top of each other. **The kit never answered the pointer, and the ids are why.** The input probe and the recording meet the site's WebGL programs in two page loads, and a program's GL id is a counter over every object its load made before it: lusion.co's paint program was **14** to the probe and **158** to the recording, so Round 83 shipped 408 measured channels that named programs the kit does not have — **1 of 408 matched by luck**, and a pointer move changed nothing anywhere in the kit. `capture.ts` now records each program's FNV-1a hash of its shader sources in the probe (`progs`) and in the snapshot (`snap.programs[].hash`), and `mapProbePrograms` (replay/inputs.ts) puts every measured channel on the program that compiled the same source — two programs with one source are one program, so a channel measured on one applies to both. Verified on `lusion.co`: **241 measured channels matched by shader source (0 already had the recording's id)**, every input program exists among the kit's materials, and the fluid splat follows the pointer — `u_drawTo.y` reads 165.18 at pointer y 0.22 and 74.55 at y 0.68 (the measured fit, anchored on the recorded 112.48), where it stayed at 112.48 whatever the pointer did. **The paint simulation runs live.** The ping-pong pass keeps writing its two recorded framebuffers every frame (readback of the 360x225 target changes frame to frame), and its splat uniforms are the ones now wired. **What the checks say about the rest, honestly.** The kit loses its WebGL context after ~70 frames on this box **with no pointer input at all** (≈4 min at 4 s a frame on SwiftShader), so it is the machine, not pointer wiring, and the live gesture and the paint trail as a picture belong on a GPU machine. Hover is **not** preserved: the kit's first screen is DEA's own absolutely positioned boxes and text keyed by the site's DOM path, with no `:hover` rule anywhere, so `LET'S TALK` and `MENU` are pictures of buttons; the kit's README now says so, and reading each interactive element's hover state during the probe and emitting `[data-dea-k=…]:hover` CSS is the next round, not something this one guesses at. Verified: `biome` 0 errors, `tsc` clean, `vitest` 855 passed / 26 skipped / 1 failed (`round10`'s passwd read, this container only, unchanged), `pnpm build`, `build-motion-wasm --check` and `build-kit-bus --check` OK. 8 new tests: two programs of one mesh get the same vertices and triangles and only their own inputs, no hole is added, the budget rises with the detail and never past the site's mesh, and the program mapping (by source, to every twin, a program the recording never compiled, a capture without hashes, an id that already matches).
- Round 83: real interaction, measured fast — and stand-ins with no holes. **The probe was the bottleneck, and it was one line.** `--input-probe` spent 45 s inside the first sweep on this CPU-only box (`rest → sweep1` of six phases, 14 frames), because the sweep waited for an animation frame after every pointer position and each round trip was parked behind a 3–5 s software frame; a full run paid the preloader twice and then the tapes. It now runs the way a page plays: `capture.ts` exposes `probeStepNow`, the probe sends one step per animation frame and waits exactly one frame for it, and it runs on the page the moment the loading screen is gone, before the watch goes on and before anything is recorded. `--probe-ms` sets the budget (120 s by default with `--input-probe` in a `--quick` run, none in a full one), `dea record --input-probe` keeps the capture and the probe in the cache for a later extract, and `report/inputs.md` says what happened: the page's own frame time, the window the sweep ran in, whether the page ignored the probe's own events (then the browser's real pointer re-sweeps), and how many of the plan's steps were sent. **A sweep that is always validated.** The plan goes out and back on each axis and then rests: the way back is its own out-of-sample test (a value that only drifts with time follows the way out and fails the way back), the still window checks the fit while the pointer does not move, and the second sweep — a different order and a narrower range — is used when the probe reached it. Only a probe that never reached the still window wires nothing, which keeps Round 82's guard. Two bugs fell out of the measurements: the budget arrived as `0` (`probeMs ?? 120_000` with a `0` default), which is why every earlier `--input-probe` run stopped after two steps, and the range a live input is held inside was the range the **eased** copy reached, not the pointer's: a fit with a slow easing (k = 0.05) travelled `0.18..0.44` while the pointer went `0.20..0.80`, so the kit clamped every real pointer to the same bound and moved nothing. The range is now the pointer's own. **The stand-in is the site's mesh simplified, not re-gridded.** `--own-assets` rebuilt a 4,940-vertex cross as a 656-vertex voxel proxy: one corner per cell and every triangle that collapsed dropped, so wherever the site's shape was thinner than a cell — a cap's rim, a plate's edge — the surface opened and the kit showed the hairline seams and notched caps that Round 82 named. `replay/simplify.ts` simplifies instead of re-gridding: edges are collapsed cheapest-first under the quadric error metric (Garland and Heckbert, SIGGRAPH '97) to the vertex budget the clustering would have used, so the surface stays closed; an edge whose ends' normals turn more than 60° apart is a hard edge and is not collapsed, no edge is welded across a seam (a seam is two vertices in the recording and edges only exist inside triangles), and every other vertex input is averaged over the vertices it replaces (an id keeps one). `--stand-in-method cluster` brings the old stand-in back, and `--own-assets-cost` keeps measuring against it. On `lusion.co` the same 96 stand-ins go from **1–3 open edges (holes) to 0**, at the same 656/980 vertices, and `rebuild.md`/`extract.json` carry each stand-in's method, edges collapsed, edges refused and open edges. **What is left, measured and not claimed clean:** the side-by-side still shows dark slivers along some arms and cap rims, and they are where the site draws its crosses **twice** (the same shape as its far and near copy) and each copy is simplified on its own — two simplifications of one shape, no longer coincident, so the black far copy's silhouette comes through. The next step is to simplify a shared vertex buffer once and draw both copies from it (the memo is per buffer already; the budget and the hard-edge input have to stop depending on which program asks). **The live input is applied last.** In the runner the input was written before the per-draw time tape, which wrote the same uniforms again: lusion.co's `u_selfRotation` and `u_selfPositionRadius` are per-draw tape uniforms, so every pointer channel the probe measured did nothing. The input now rides on top of what the moment, the clocks, the ramps and the per-draw tape wrote. Verified on `lusion.co` (`--quick --own-assets --input-probe --to auto`, capture with the probe, stages reused): the probe completed **34 of 34 steps in 75 s** (frame time 5.1 s at 1440x900, 1.2 s at 720x450) with every phase reached, and `report/inputs.md` reads **408 input components** — 404 pointer (the camera's projection, the crosses' own rotation and radius uniforms at r 0.92–0.99, the site's cursor `u_drawTo` at r 1.00) and 2 viewport — where the same site gave 2 before; the built kit carries all 408, and (a) 99.6 canvas / 99.9 page, (b) **95.0 canvas / 99.1 page** (95.3 against (a)), stand-ins `96 coarse shapes, 0 boxes`, 0 open edges. **Still open, and reported as such:** the kit's own *visual* answer to a real pointer could not be confirmed on this box — headless Chromium on SwiftShader loses the WebGL context within a few frames of the first pointer move (with the inputs stripped from the pipeline it loses it too, so it is the machine, not the wiring), and the preview's clock did not advance under the harness, so every shot came out identical; that gesture belongs on Jehad's GPU PC (`dea extract https://lusion.co --own-assets --input-probe`). The probe does not measure hover styling (a CSS `:hover` is native in the kit's own markup); it measures the WebGL uniforms a pointer and a wheel move. 9 new tests: a closed plate stays closed when simplified and keeps a hard edge, a never-exceeded vertex budget, attributes averaged and ids kept, the plan's out-and-back legs, a value wired through a probe with no second sweep, a drift still refused, the way-back check itself, and the fit that ignores the frames after the page stopped drawing.
- Round 82: the same scene in two spaces, and what lusion.co's breakup really was. **The model did not break: one copy of it moved.** lusion.co draws its 22 crosses **twice per frame into one depth-tested pass** — a far copy (program #85 + #113, camera 0/2) and a near copy (program #87/#90/#99, camera 1/3) — and the two copies are one constant **pure-z translation** apart (frame 0: objects `0/0/22.576`, camera `0/0/−22.576`; frame 1: `±24.734`), the site's camera-relative trick. Round 81's tape moved only the owners it had measured a series for (the near camera, 17 of the near copy's 22 draws) and left the far copy at the recorded frame; the far copy's stale depth buffer then rejected the moved colour wherever the two surfaces coincide, and the crosses tore into flat shards at any t > 0 — at t = 0.3 s, not only after a long run. Isolated in a headless Chromium on a fixed clock: tape off renders intact, the view channels alone shatter exactly like the reported screenshot, the per-draw channels alone leave occlusion bites. **The fix is carried, not guessed.** `replay/matrices.ts` `carryAcrossShiftedPasses` pairs the programs of one frame that draw the same objects — the recorded 3×3 blocks equal and **one common translation for every pair** (22 of 22 at `0/0/22.576`, and `pureShiftOf` refuses anything that also turns or scales) — and likewise pairs cameras whose recorded views differ by one pure translation with the same projection. A measured channel is then copied onto the sibling owner (`program`, the sibling draw's own ordinal, `corr' = shift × corr`, `carriedFrom` kept for the report), so both copies move by the same motion and the depth buffer stays true; a pair that is not one clean offset, a frame where two objects cannot be told apart by their turn, or an owner that has its own measured channel is left alone, and the kit needed no change at all (it looks a channel up by the step's own program). `extract` runs the carry after the per-draw tape and says it: `matrix tape: program #85 draws the same 22 objects as #87 in frame 2, 0/0/−20.504 away: its 18 channel(s) carried, so both copies move together` (22 channels on lusion.co; 100 matrix channels in all), and `report/motion.md` names the source of each carried row. **A probe that stopped early wires nothing.** The `--input-probe` run on this CPU-only box spent its 45 s inside the first sweep — `rest → sweep1` of six phases, 14 frames — yet `report/inputs.md` listed **18 uniform components as measured pointer followers at |r| ≥ 0.9** and the kit drove them from the pointer: a time drift fitted to a monotone sweep, never checked out of sample, because `holdsOutOfSample` returned "holds" when the second sweep was missing and the scalar fit never asked whether the probe had exercised the input at all. A candidate is now offered only for an input the probe really moved (each pointer axis on its own, the scroll, the window), a fit with no second sweep to predict is **not** a measurement, a cached capture's own `probe.json` is reused by `--quick --input-probe` instead of "the probe did not run", and the report says `stopped early: the probe reached rest → sweep1 only … no uniform is wired to the pointer or the scroll from this probe`. On lusion.co the inputs drop from 20 to 2 (the viewport uniform read from its name), and the nine uniform components that really do grow with time are reported as clocks. **Still open, and reported as such:** the stand-in's t=0 seams are the 656-vertex voxel proxy of a 4,940-vertex cross (the cell grid's own edges), not a shader or normal bug; and the pointer/scroll **tapes** (a full, non-`--quick` recording) cannot be taken on this box inside one tool call — the site's preloader alone runs 83 s and the scroll tape's stops cost up to a minute each in software WebGL, so the run has to be made on Jehad's GPU PC. Verified on `lusion.co` (`--own-assets --quick --input-probe --to auto --from trace=…`, fresh capture): (a) 99.2 canvas / 99.8 page, (b) **95.8 canvas / 99 % page** (96.5 against (a)) — the scored frame is unchanged, as the carry is the identity there. In the built kit (headless Chromium, SwiftShader, the kit's clock jumped to 5 s and 10 s so every shot is the same picture): the crosses stay whole and the hero drifts and turns, where the same kit without the carry was shards at 0.8 s (`work/dea-r82/v-f40.png` → `final-t5000.png`, `final-t10000.png`). 10 new tests: the translation test and its refusals, a draw channel carried to the sibling draw and anchored on it, the sibling's own ordinal (not the frame's), a view channel under every program drawing with the sibling camera, ambiguity and a ragged pass left alone, an owner's own channel kept, and the probe guards (no pointer fit without a second sweep, no pointer candidate for an axis that never moved, an exercised probe still wired).
- Round 81: the per-draw time tape, so `lusion.co`'s hero finally moves per object. **The measurement that was missing.** The site's main object drift lives in uniforms set once per draw of a program (`u_selfPositionRadius`, `u_selfRotation`, `u_nearRotationList`, …) and in a `modelMatrix` set once per object: one value per draw, so the per-(program, uniform) series the trace kept swept through every object in turn and every consumer refused it by name — the vector ramp (`set per draw`), the matrix tape (`the trace's samples jump between matrices`) — and the kit held the scored frame (278 of 278 moved cells `held` in `idle`, Round 80). **The trace now measures each object, not each uniform.** `debug/trace.ts` groups the site's WebGL calls into frames (a `requestAnimationFrame` callback starts one; a page without rAF starts one after an 8 ms gap with no draw), records the values each frame sets for a uniform, and — because lusion.co **sorts its draws** (the same object reaches the uniform under a different draw ordinal from one frame to the next: measured, 22 objects, per-ordinal series with max steps of 0.67–0.8 of their own range) — follows each object **by value**, as one is: the frame's values are assigned to the tracks they come nearest (a global shortest-first assignment against each track's predicted next value, with a threshold of the median gap between the frame's own values, so two objects are never merged and one object is not split), quaternions compared as rotations (q and −q are the same rotation), and every track sampled every 100 ms up to 96 components. Only a uniform whose frame really carries more than one value is a per-draw one, a track needs two samples, and a matrix a site sets once per frame (a camera) stays with the matrix tape. `trace.json` carries them as `tracks`; `report/motion.md`'s table names them (`set per draw: N object(s) tracked`). **Playing them by draw ordinal.** `replay/ramps.ts` `perDrawRampsFromTrace` matches every draw the recording holds to the tracked object whose value at the recorded moment is nearest (and only when no other object sits as near: a colour palette or two identical rotations cannot be told apart and is left alone), anchors each draw on its own recorded value (`t = 0` is exactly the scored frame, the samples after it are the measured motion shifted onto it), and thins them to a point budget (a 92-float neighbour list gets about 9 points, a vec4 up to 48) — 4 channels over 25 draws on lusion.co. `perDrawMatricesFromTrace` does the same for `modelMatrix`, where the hero's place on screen actually is: an affine model matrix is matched on its translation (two objects are told apart by where they are, not by a rotation component that barely differs), each draw gets a matrix channel numbered **inside its program** (`pk`) with `corr` = recorded × inverse(state), played through the existing `matrixAt` blend (a rotation stays orthonormal) — 21 channels on lusion.co, where the one series a matrix channel needed before was refused. **Where it is applied.** `runner.ts` numbers every draw inside its own program (`step._pord`, so another program drawing in between does not shift it), writes each draw's own value from the per-draw tape (a scalar as a number, a vec4 into the array or the `Vector4` the material keeps), applies a per-draw matrix channel only on its own draw, never writes on a live feedback pass (the paint simulation keeps its own loop), and does none of it with `animate: false`; a draw the trace never saw there keeps the recorded value instead of another object's. `replay/channels.ts` covers those uniforms in `report/motion.md` and `kit/motion.json` (`per-draw` rows, the matrix rows naming `of draw N in its program`), so the held list keeps only what is really held, and `rampsFromTrace` no longer turns a per-draw uniform into one series over the program. **Verified on `lusion.co`** (`dea record` + a fresh **150 s** trace, then `--quick --own-assets --to auto --from trace=…`, cache reused): `per-draw time tape: 4 uniforms on 3 programs, 25 draws each with its own measured series, play 74.3 s` and `per-draw matrices: 21 draws (modelMatrix) … anchored on the recorded matrix`; (a) 99.0 canvas / 99.8 page, (b) **95.7 canvas / 99.1 page** — the scored frame is unchanged. `report/motion.md`: **12 held** (was 16), 77 matrix channels (56 + 21 per-draw), 4 per-draw channels. In the built kit (headless Chromium, SwiftShader): the hero's objects sit exactly on the recorded matrices at t = 0 and move on their own after it — draw 4 `(1.92, −1.93, −1.35) → (2.35, −2.23, −1.39)` in 15 s, draw 3 `(1.10, 0.38, −0.87) → (1.35, 0.38, −0.80)`, and the vec4 uniforms beside them (`u_selfPositionRadius` material 6 `(−1.147, −1.709, 1.466) → (−1.247, −1.711, 1.552)` in 10 s) — against the Round 80 kit, which holds material 7/8 on the recorded `(2.155, 1.239, 0.656)` and does not move them at all. The three-mode harness could not be read on this box today: the kit's canvas does not come up on the shared fixed clock (a flat colour, `ready.kit false`) and the site's own canvas reads blank, and **a control run of the Round 80 kit under the same settings reads the same 6.4%** (this run 6.2%), so that number is the machine, not this change; the report says so instead of scoring a blank frame. 15 new tests: per-draw series (one per object, matched by value not by ordinal — a scene that reorders still pairs each object, an unmatched draw returns null, a value two objects share is left alone, a 92-float list stays inside its point budget, a matrix is never a float channel), per-draw matrices (anchored, exact at t = 0, moving after it, paired by position), the runner's guards (`_pord`, the animate guard, never a feedback pass), and `report/motion.md` covering a per-draw uniform.
- Round 80: `lusion.co`'s three modes measured honestly, and what the site's motion is really made of. **The mode reset was inventing the failure.** `compareModes` re-applied `setViewportSize` at the start of every mode, even to the size the page already had; on lusion.co that re-initialises the renderer and blanks the hero canvas for the whole mode. Measured: a second `idle` mode straight after a first one scored **4.3% against that first mode's 61.6%**, with the site's own hero gone from its frames — so the 5.1% (pointer) and 4.5% (scroll) the scoreboard carried were the site's post-reset blank state compared against the kit, not the kit ignoring input. The viewport is now re-applied only when it really changes, and after a real resize the clock is stepped until both canvases draw again before anything is scored. **The resize lands on the last step of the pointer mode** instead of its eighth (`inputScript`): a site that re-inits its renderer on a resize costs one frame at the end of a mode, not every frame after it. **A blank canvas is not a drawn one.** `waitForDrawing` used to read the whole canvas rectangle, so the page's own heading drawn over a white canvas counted as "drawn" and the kit was frozen before its first real frame: the kit's `idle` frames 1–2 were a white page scored at 45.7% / 44.9%. The check now reads the middle band of the canvas (away from headings and the bottom line) and must find more than one flat colour, and both sides are stepped on the frozen clock until their canvas is a picture before the first mode (a report says so when one never comes up). A mode that ends with a side's canvas not a picture — a lost WebGL context on a software renderer — says so by name instead of reading its frames as held. **Coverage, not held.** Each side's scroll is read after every step (`runInputScript` returns the page's `scrollY`, its scroll range and its window height): a frame where the site is scrolled past what the kit's page can scroll is marked `outOfRange` and kept out of the held/moved count (a new `exclude` option in `scoreGridSequence`, `outOfRange` in the mode report and its markdown, and a `coverage:` line per mode). **A crashed side keeps the frames it gave.** A page that closes mid-script (this box's SwiftShader runs out of memory on the 1440x900 recording) used to abort the whole comparison with an exception; the script now stops at that step, keeps the frames before it, and the mode reports which side stopped and why. **Vector ramps, with the guard the site needs.** `dea trace` records every vector uniform's whole value over time (`seriesV`, 2–64 components every 150 ms, unchanged values skipped), `rampsFromTrace` builds a vector ramp from that measured series (anchored on the recorded vector, thinned, played by `rampAtVec`), and the rebuild runner writes the components back where the material keeps them (a `THREE.Vector4`'s components, an array as an array). A vector is only played when every draw of its program carries the same value and the whole array was recorded: lusion.co's `u_selfPositionRadius` / `u_nearRotationList` are set once per object, and writing one series over all of them collapsed the hero's shapes into shards — the run is now refused by name rather than shipped, and the honest conclusion is that this site's per-object drift needs a per-draw tape, not a per-uniform one. A uniform on a live feedback pass (the paint simulation, which already runs every frame on the kit's own targets and follows the live pointer) is left to that loop instead of being fought by a recorded series (`u_drawFrom`, `u_drawTo`, `u_vel` on lusion.co). `rampPlays` accepts a ramp whose thinned series keeps only its two ends (a straight measured drift), while a series that ends at the recorded moment is still dropped. Verified on `lusion.co` (`--quick --own-assets --to auto`, a fresh **150 s** trace, stages reused, the site's own 100 s settle): the trace now carries 46 matrix series and 137 vector series, so `matrix time tape: 56 channels (5 measured from the trace) play 70.8 s past the recorded moment` where the last run read `0 measured` and `play 0 s` — the kit's camera moves after the recorded moment for the first time on this site; (a) 99.3 canvas / 99.9 page, (b) 96.0 / 99.2 (unchanged). The rebuilt kit moves on its own: mean luma 4.5 over 4 s live, and about 1 luma a fixed step under the shared clock (under the 16-cell grid's bar, so the grid still reads it as holding). Under the harness, `idle` scored **79.5% with 278 of 278 moved cells held** on the one run whose kit canvas survived the mode; every later run lost the kit's WebGL context mid-mode on this box, which the report now names (`the kit's canvas is not a picture at the end of this mode`) instead of scoring blank frames as held. 9 new tests: vector ramps (thinning, interpolation, anchor, length and per-draw guards, a series that ended), the grid's `exclude`/`outOfRange` accounting, and the resize step landing at the end of the pointer mode.
- Round 79 (P3 of the Playback plan: one fixed clock on both sides, one input script played on both, a 16 x 16 grid that says where the kit holds, and `--to auto` as the default shell). **One clock, taken by both pages.** `replay/clock.ts` installs the same clock in the live site and in the kit before their own scripts run (`addInitScript`): it starts live so loaders and intros play, then `freezeClock` stops it and `stepClock(n)` advances it by exactly n fixed steps, running one animation frame and the timers that fall due at each step. It patches `requestAnimationFrame`/`cancelAnimationFrame`, `performance.now`, `Date.now` and `setTimeout`/`setInterval`; microtasks and promises behave as before; a frame callback that throws is counted and never stops the harness. CSS transitions and animations run on the compositor and are not stepped, and every report says so. The kit's input bus reads `window.__deaClock.now()` when a harness installed one, so the kit's own components and the runner take the same time as the comparison does. **One input script, played on both.** `replay/inputscript.ts` builds idle, pointer and scroll steps from numbers alone (a straight pointer sweep, a fixed 160 px wheel step, one resize to 1280x800), and `runInputScript` sends each step's input, takes the same fixed steps on both sides and screenshots at the same step — so a difference in the pictures is a difference in the pages, not in what they were told. **A 16 x 16 grid, per frame.** `replay/grid.ts` scores every pair of frames on 256 cells: SSIM per cell, movement per cell on each side, and the cells the site moved while the kit held them (`held`), with the worst cell named. It refuses to read cells from pairs that are not the same picture: a frame whose pair is under 50% similar, or whose canvas is one flat colour, is counted (`incomparable`, `blank`) and left out of the held count, while a kit that matches what the site showed one step ago is read as held (that is the failure the grid is for). `replay/modes.ts` runs the three modes on one page per side and scores them, writing `motion-modes.json`/`motion-modes.md` and `replay.motionModes` in `extract.json`; a standalone entry point (`packages/core/scripts/verify-modes.mts`) runs the same comparison against a kit an earlier run built. **The scoreboard carries them beside the still scores**: `dea.scoreboard/2` adds the three modes' SSIM, movement ratio and held cells to each run's row (`held i/p/s`, `kit/site`), reads them from `extract.json` or the run's `motion-modes.json`, and accepts `motionRatio` (a minimum) and `heldRatio` (a maximum) as targets; `docs/scoreboard.json` records the last measurement per site with its run id and what it means. **`--to auto` is the default `--to`.** `see/stack.ts` resolves it from the stack evidence the design run already read (`three` → the three.js page, `react`, `next`, `framer`), the pick is said in the log and in `extract.md`, `kit/stack.json` names the shell the run actually built (with `you (--to …)` when it was chosen by hand), and a later bundle read that disagrees is written down rather than acted on behind the user's back; explicit `--to three|react|next|vanilla|framer` are unchanged. Verified on `threejs.org/examples/webgl_geometry_cube.html` (`--quick --own-assets --to auto --playback`, fresh cache): `--to auto` picked the three kit, (a) 100 / 99.5 canvas / page, (b) 98.9 / 99.5, and the three modes wrote 30 frames of 16 x 16 cells — **idle 87.4% SSIM, pointer 85.7%, scroll 86.1%, the kit moving 0% of the site with every cell the site moved (425 / 384 / 418) held**: the kit is a still of a cube the site spins, which the still-frame score could not see. On `lusion.co` (`--quick --own-assets --to auto`, reused stages, fresh cache): `--to auto` picked the three kit, (a) 99.2 canvas / 99.7 page, (b) **95.7 canvas / 99.0 page** (96.5% against (a)); the standalone three-mode check on that built kit (800 ms steps, 4 shots, the site given 100 s and the kit 8 s to settle) read **idle 70.4% SSIM with the kit moving 0% of the site and 271 of 271 moved cells held**, and named pointer (5.1%) and scroll (4.5%) as pairs that are not the same picture, so their held cells are not read — the kit does not follow the site under the pointer or the wheel, and the report says exactly that instead of scoring it. 31 new tests: the clock's fixed steps, timer order, throw counting, bus wiring and one-line report; the script's determinism, each mode's inputs, the resize step and a shortened plan; the grid's tiling, an identical pair, a frozen kit, half the frame, a moving kit, a resize, a pair of different pictures and a blank side; the mode report's compact scores and markdown; the scoreboard's motion read (both files), the maximum/minimum direction of the two targets, the columns and the file's new keys; and `--to auto`'s three, react, next, fallback and explicit paths.
- Round 78 (P2 of the Playback plan: the matrix time tape, ramps that loop, a feedback loop run live, and `report/motion.md`). **A camera is a channel now, not a still.** `dea trace` records every matrix uniform's whole value over time (`seriesM`, 9 or 16 elements every 150 ms, unchanged values skipped), and `replay/matrices.ts` turns those series into a matrix time tape: a trace matrix uniform finds its recording program by shader key, the matrix the recording holds on the scored frame anchors it, and the series from the sample nearest that matrix on becomes the tape. Each sample is applied as `recorded x inverse(anchor) x sample(t)`, so the correction is the identity at the recorded moment and the picture DEA scored does not move while what came after it does; between two samples an affine matrix turns as a rotation (quaternion nlerp, scale lerp, position lerp) and a projection blends number by number, so nothing shears or shrinks. A recorded timed sequence (a motion loop) is a tape too (`matrixChannelsFromFrames`). A uniform whose samples jump back and forth between matrices — one `modelMatrix` set once per object, so the trace's samples land on whichever object drew last — is left out by name rather than guessed at, and so is a series that never comes near the recorded matrix; every channel says where it came from (`measured` / `captured`) and carries the camera (`cam`) or draw (`k`) it belongs to, so a program that draws with two cameras only has its tape applied where the matrix really was. **A ramp that repeats loops.** `detectLoop` puts a ramp's samples on a uniform grid, compares the series with itself at every lag and takes the shortest period with |r| >= 0.9 over at least two whole cycles; the runner wraps such a ramp at its measured period (`lp`) instead of holding its last value, so a pulse keeps pulsing. **A feedback loop runs live.** `replay/feedback.ts` reads a paint simulation out of the recording itself: a pass that samples the image it writes is a self-loop, and a draw that writes framebuffer A reading B on one recorded frame and writes B reading A on the next is a ping-pong (the two frames a simulation's read/write order needs); the runner keeps those passes running forward on the live render targets, drives their pointer uniforms from the live pointer through the tape's own fit (a splat lands where the mouse is, not where the recorded tape went), stops replaying the pointer tape for them, and keeps the recorded values until the pointer has actually moved. **`report/motion.md` names every held value.** `replay/channels.ts` reads the built pipeline back and lists, by name with its source tag, every uniform, camera and model matrix the live pin freezes at the scored frame, beside the clocks, ramps (looping ones with their period), matrix channels, live feedback passes and inputs — the list that used to be invisible, plus `kit/motion.json` for machines and a `timeline:` line in `extract.md`/`extract.json`. Verified on `www.igloo.inc` (`--quick --own-assets --to three`, 150 s trace, fresh cache): (a) 100 / 100, (b) **99.7 canvas / 99.8 page** — the best this kit has scored; **0 held** values, **18 ramps** on 12 programs playing 80.1 s of the intro, **10 measured matrix channels** (a view matrix of camera 2 over 59 samples, 151.3 s of camera pull-back), **2 live feedback passes** (ping-pong between framebuffers 564/605 and 576/556), 4 inputs, `modelMatrix` left out by name (the trace's samples jump between objects). In the built kit (Vite, headless Chromium, SwiftShader): the camera's view matrix moves on its own once the tape reaches the pull-back — z −28.8551 to −28.8442 in 3 s at t = 76 s — uProgress runs 0.135 to 0.177 in 4 s, the drawn pixels change (mean luma 153.66 to 152.11 over 1.6 s), and 0 console or page errors. Verified on `lusion.co` (`--quick --own-assets --to next`, fresh cache): (a) 99.3 / 99.9, (b) 96.0 / 99.2 unchanged; `next build` compiled and type-checked, and the built kit ran headless with the bus pointer live (0.5 to 0.766 / 0.325) and 0 console or page errors, its ramp moving (u_roughness 0.10 to 0.59 in 2.5 s). Its report reads **17 held** channels (2 of them cameras no channel covers), 1 ramp (50.8 s), 0 looping ramps, **58 matrix channels** (3 view, 5 projection, 50 model — all captured from the recording's two frames 3.5 s apart), **1 live feedback pass** (pass 38, ping-pong between framebuffers 115 and 145, 2 uniforms moving per frame) and 2 live inputs; the trace's own camera series was left out by name on this page (its samples belong to a different camera: a 2.2x wider projection), which is exactly the case the tape refuses to guess at. 20 new tests: the matrix tape's recording, anchoring and blend (a rotation stays orthonormal, the scored frame is exact), ramp period detection and looping playback, a self-loop and a ping-pong read from two frames, `report/motion.md`'s held/animated/looping/live lists, and the runner's tape, loop and live-pointer wiring.

- Round 77 (P1 of the Playback plan: one input bus, a native page, and DOM boxes that follow their element — its own PR; Town's Round 76 is separate). **One place owns the page's inputs.** `runtime/bus.ts` is the single source of truth for the clock, the pointer, the scroll, the viewport size and the live rectangle of every DOM element a WebGL quad is placed from; the same file is emitted into the `three`, `react` and `next` kits byte for byte (`scripts/build-kit-bus.mjs` embeds the tested TypeScript, `--check` fails on a stale copy, and a test proves the emitted bytes are the tested source). The runner no longer registers a wheel, scroll or pointer listener of its own: `start()` reads `window.__deaBus` (pointer, scroll, viewport, clock, DOM boxes), takes its clock from it (`nowMs()`, the same ms every component reads) and keeps its old listeners only for a page without a bus (a Framer code component carries the file alone). The react-three-fiber scenes of the `next` and `react` kits read the pointer, scroll, time and viewport from the bus too, and the vanilla kit creates it at boot. **The scroll is page px x the measured ratio, and never clamped to what the probe saw**: `signalOf` returns the live scroll unchanged and `delta` drops the `lo`/`hi` clamp for scroll fits, so scrolling past the recorded extent still moves the page; pointer fits keep their clamp and their measured span. **`ScrollPane` is a native page by default**: the document scrolls itself (keyboard, anchors, Ctrl+F, the scrollbar, the browser's momentum), the pane only adds a spacer when the measured page height is taller than the kit's content, and `--virtual-scroll` puts the content on the moving pane (the wheel, a touch drag, the keys, published to the bus) for a site that scrolls its content rather than its window — before P1 the mere measurement of a wheel scroll switched every kit to that pane. `MotionSection` drives its keyframes from a bus motion value instead of motion/react's own window listener. **A quad follows its element.** At the recorded moment the page is asked which element each recorded DOM rectangle (`u_domXY` / `u_domWH`, `u_ufxRect`) belongs to, by intersection over union, and its CSS selector is kept (`kit/dom-sync.json`, pipeline.json `domBoxes`); at runtime the bus measures that element's `getBoundingClientRect()` on scroll and on resize and the runner writes `u_domXY` / `u_domWH` from it every frame it draws, with the recorded rectangle as the fallback and the element sitting on it (IoU >= 0.8, the recorded size within a tenth) when the kit's own markup does not carry the site's selector. On `lusion.co` the match is 1 of 1 rectangle: `#home-hero-visual-container` (1296x651, IoU 1.00). **`report/inputs.md`** lists the inputs the kit drives (measured / read from a name / glue), the scroll reading and the tape ratio, the DOM boxes with their selector and IoU, and every uniform that moved while DEA watched — the ones under the `|r| >= 0.9` bar included, with the best `|r|` any easing reached (`fitInputs` now returns `scanned` for all of them, and the live trace's own series is used when the probe did not run). `--quick` can take the probe too with `--input-probe` (45 s budget). `--to three` is accepted as the three.js kit (`vanilla` is the same target). `window.__deaKit.rebuild` exposes the mounted rebuild for a console or a live check. Verified on `lusion.co` (`--quick --own-assets`, fresh cache, stages reused): (a) 99.3 / 99.8, (b) 96.0 / 99.2 as before, `next build` compiled and type-checked, the `three` and `react` kits built with Vite, and headless Chromium on the built Next.js kit read the bus and the uniforms live — scroll `0 -> 1200` px with the wheel/keyboard (page px, ratio 1), `u_domXY` `[72, 198.78] -> [0, -600]` and `u_domWH` `[1296, 651.22] -> [1440, 334.78]`, `-> [1000, 361.38]` after a resize, pointer `0.694 / 0.667`, no console or page errors. 23 new tests.

- Round 75 (P0 of the Playback plan: stop freezing and breaking): **a bad frame no longer kills the kit's loop**. `runner.ts` `start()` books the next `requestAnimationFrame` before it renders, wraps the frame in try/catch and counts the failures in a row; one bad frame is skipped and counted, 30 in a row stop the loop, hide the canvas so the kit's own still shows behind it, and dispatch `dea-kit-fatal`. `fail()` now says each distinct message once with `console.warn` and keeps the whole list on `window.__deaKit` on a dev server (`?deadev` works anywhere). The capture replay player does the same. **A lost WebGL context is handled**: `webglcontextlost` is prevented and stops the loop, and `webglcontextrestored` builds the render graph again from `pipeline.json` and carries on with the live inputs the page had (`mountRebuild` owns the rebuild, and the object it returns reads through to the live one, so `rb.renderer` and `rb.stop()` keep working); the replay says it needs a remount rather than guessing. **The scene cannot take the page down**: `--to next` writes `components/KitErrorBoundary.tsx` and `app/page.tsx` wraps `<Scene />` in it, with the kit's own still (`public/rebuild/poster.png`) as the fallback and the page's HTML left outside the boundary. **The scroll pane answers touch and the keyboard**: a drag is a touch or a pen only (a mouse drag selects text again), Space / Page Up / Page Down / arrows / Home / End move the content, and a pane with nothing below the fold hands the wheel and the keys back to the browser. **UfxOverlay adds no colour of its own**: the DEA-written blue tint is gone, and without the site's captured program the component renders nothing and the report says `Ufx: no captured program`. **The stack is read, written and labelled**: `kit/stack.json` and `report/stack.md` hold what the site is built with, read after the recording so late chunks count (the design run's runtime markers plus the site's own scripts), each signal labelled ✔ Verified or ≈ Inferred with the evidence behind it, the kit shell `--to auto` would pick and why, and both three.js revisions (the site's and the kit's, with the reason they differ); one line in the CLI summary and `extract.md`. New detection rules: R3F from `__r3f` on the scene objects (Verified) or the bundle (Inferred), Svelte from `__svelte` or its scope classes, Astro from `/_astro/`, and which Next.js router the site streams (`__next_f` App Router, `__NEXT_DATA__` Pages Router); `useFrame` is no longer a signal on its own in `code/scripts.ts` (jehaduddin.vercel.app has none). 19 new tests.

- Round 74: the Lusion handbook gaps closed, and a WASM playback check. **Passes get their real owners**: the teardown now writes which app class names each shader's variable (`shaders/INDEX.tsv` gained `usedBy`: `fragSn.frag.glsl` is `ScreenPaint`'s, though its literal sits in a `frag$n` module), and `matchProgramShaders`/`glslTokens` pair every recorded program with the teardown GLSL it runs by fingerprint — the identifiers a source owns, with three.js's prefix and GLSL's vocabulary dropped — so a pass's owner is the class that uses the shader, never the class the literal happened to sit in; a source several programs share is an include and never names an owner. On lusion.co the render graph goes from 5 of 38 passes owned to **38 of 38 with a shader match and 23 verified** (`Blur`, `FboHelper`, `AboutHeroGround`, `ScreenPaintDistortion`, `Smaa`), roles `blur` 19, `post` 11, `antialias` 3, `scene` 3, `dom-sync` 1, `distortion` 1 where it read 34 × `post` + 4 × `scene`. **DOM-to-WebGL sync is evidence**: `detectDomSync` counts the rectangle a quad is placed from (`u_domXY` + `u_domWH`, `u_ufxRect`), the Ufx/ScrollDomRange classes together with the shader chunk they share, and a sampler the site named for the page (`u_ufxTexture`); `u_texture` no longer means anything (`/dom|text|ufx/` made every second site a DOM-sync site). On lusion.co: `pass 32 places its quad from a DOM rectangle (u_domxy, u_domwh); the bundle has ScrollDomRange, UfxMesh, Ufx, PreUfx, UfxTextMesh; frameVert.vert.glsl carries u_domXY / u_domWH (from the chunk ufxVert.chunk.glsl)`. **`Scroll: unknown` is gone in a quick run**: `probeScroll` takes one wheel step in a fresh page, reads the content's displacement until it stops growing (a damped scroll keeps moving; one read after 900 ms reported lusion.co at 0.038 px of page per px of wheel from a preloader digit that had moved 15 px), and `summarizeScrollProbe` says native / wheel / unknown with the facts ("the window stayed at 0 px after scrolling a screen... a 400 px wheel moved div.content by 300 px"); a ratio under 0.15 is reported as no ratio rather than a tiny one. `scroll-probe.json` keeps the raw reading, and `--playback` runs the playback check in a `--quick` run too. **The Next.js kit runs the scroll and the DOM sync the site runs**: `--to next` emits `components/ScrollPane.tsx` (a virtual scroll taking the measured ratio and page height as props) and `components/DomRange.tsx` when the probe read a wheel scroll, and `components/UfxOverlay.tsx` (one WebGL quad per DOM rectangle, `u_domXY`/`u_domWH`) when the render graph saw real DOM quads; `app/layout.tsx` wraps the page in them. Each of those files says what was measured and what is DEA's own code, and none of the site's code is copied: on lusion.co the layout reads `<ScrollPane ratio={0.213}>`. **A WASM playback check**: `packages/core/src/wasm/motion.wat` builds to a 1080-byte `motion.wasm` (wabt, dev only, `scripts/build-motion-wasm.mjs`, `--check` for CI) whose kernel scores RGBA8 frames in Node — SSIM over 8×8 windows matching the TypeScript scorer to 0.02, the share of pixels that changed, and mean luma movement — and `extract/motion.ts` takes six frames of the live site and six of the kit (350 ms apart, after each side's own settle), decodes the PNGs (`extract/png.ts`, zlib, no image library), and reports per-frame similarity, movement each step carries per side, the share of pixels changing, kit/site motion ratio and temporal drift, plus the finding a still screenshot cannot give ("the kit moves 92% as much as the site", "similarity rises 8.01 points a frame"). It writes `motion.json`/`motion.md`, appears in `self-check.md` as "Playback (the site against the kit, frame by frame)", and on lusion.co scored 6 frame pairs at 1440×900 in 386 ms. 24 new tests: the kernel against the existing SSIM, a frozen kit, a drifting kit, size mismatch, PNG round trip, GLSL fingerprints (including an include shared by every program), DOM-sync false positives, the probe's verdicts, and the shader-shaped teardown index.
- Round 73: the cost run's 24 and 32-cell grid lines build the whole kit at that grid (`gridVariantOpts`, rebuild `proxyGrid`), exactly what `--stand-in-grid N` ships, so their score and KB are the shipped kit's. With the flag given, a log line names it and what the page's cost run advised (`gridFlagLine`): "stand-in grid: 16 cells (--stand-in-grid); this page's cost run of 2026-11-30 advised 24". `shaderNames` (replay/graph.ts) reads whole sampler and varying names: Round 70's regex let `\w*` eat the name, so `tNumbers` read as `s` and `TEXT_SHADER` never saw a sampler name (all 7 kept igloo.inc programs came from the `median(` fallback); program 290's tNumbers (a 32x1024 data texture with no bytes) now gets its skipped line (helper's find). A frame rendered from a shader-module preview is named `<module> (module preview)` and a flat one is a warning, not a fault: the preview draws one module alone with null samplers and the trace's last uniforms (igloo.inc's MousePosProgressProgress2Shader at uAlpha 1, while its pass, program 274, draws at uAlpha 0; helper's find). Note: the stored grid is read before a cost run too, so a later `--own-assets-cost` run on a page with a stored 24-cell pick scores its lines from 24 (36 and 48 cells); pass `--stand-in-grid 16` to compare against 16 again Round 67 made only the biggest keys finer, a mixed kit that packs less well: lusion.co's 24-cell line quoted +227 KB where the shipped 24-cell kit grew 139.4 KB (data.bin +142,616 B, pipeline.json +102 B; helper's measurement)
- Round 72 (helper's Round 70/71 nits): the 24 and 32-cell grid lines are scored first (a 100 s budget dropped 32), and the advice names a dropped grid ("32 cells: not measured (budget)"); their byte cost is measured against a 16-cell variant built the same way, not the shipped kit (the line said +227 KB where lusion.co's real kit grew 139 KB); grid labels use the grid the variants scale from (--stand-in-grid 24 with a cost run scored 36/48 cells labelled 24/32); the text atlases reach extract.json (`replay.rebuild.textAtlases`) and extract.md; TEXT_SHADER also reads num and score names, and a text-looking sampler with no uploaded bytes is named as skipped (igloo.inc's tNumbers on program 403).
- Round 71: the advised stand-in grid is stored per page. After a cost run whose grid lines gain at least 0.5 canvas (`gridPick`; the smaller kit wins within 0.2), the pick goes to the content cache under the page, viewport and section (`gridKey`), and later --own-assets runs of that page ship it without the flag, logging "stand-in grid: 24 cells, advised by this page's cost run of <date> (+1.5 canvas, +227 KB); --stand-in-grid overrides". `--stand-in-grid N` always wins; --no-cache skips it.
- Round 70: text atlases kept as recorded under --own-assets. A program whose sampler or varying names read like glyph, font, digit, MSDF or atlas text keeps the images it samples, like lookup tables, and the log names them (a 32x32 colour grid turned igloo.inc's numbers sections into white quads at about 90 s). `--stand-in-grid N` sets the stand-in grid (default 16), and after a cost run a "stand-in grid:" line says which grid pays on this site: +0.5 canvas or more, the smaller kit within 0.2 (lusion.co: 24 cells, +1.5 for 227 KB, over 32 cells, +1.3 for 288 KB). The --trace-ms hint suggests a longer trace than the one that ran (it said 180000 after a 180000 run).
- Round 69: a render pass is now owned by the class the pass itself proves, not by whatever class name happens to sit in a program name. On lusion.co every pass's program is called `RawShaderMaterial`, which matched the site's `Material` class (three.js's own, sitting in a gap between two three.js spans) and won every time: the log said `38 of 38 pass(es) matched` and all 38 passes read `post ← Material`. `matchPassOwners` now takes the evidence a pass carries — the samplers, uniforms and `#define`s its GLSL declares (`u_areaTexture`, `SMAA_MAX_SEARCH_STEPS`), the texture files it reads (`smaa-area.png`), its program names, the teardown's shaders whose uniforms it binds (`smaaBlendFrag`), and the class's own fields used as the pass's uniforms (ScreenPaintDistortion keeps `amount`, `rgbShift`, `multiplier`, `colorMultiplier`, `shade`) — and pairs names as whole camelCase words, so a name is never found inside another word. three.js's own classes (`Material`, `ShaderMaterial`, `RawShaderMaterial`, `BufferGeometry`, `Mesh`, `Object3D`, `DepthTexture`, ...) and any class inside a `three` library span can never own a pass, a class is only a candidate when it can say what a pass is for (its name names a role, or it extends a post-processing base), and a pass that draws a scene is left to the scene instead of being handed to a post effect that its materials happen to sample. `classifyPass` also reads the role from that evidence when no owner is found, and a run of consecutive passes that never upscales and takes the picture down to half its width or less is reported as a mip/blur pyramid from the recorded target sizes. On lusion.co the graph now reads 5 of 38 passes owned (`ScreenPaint`, `ScreenPaintDistortion`, `Smaa` ×3, each with the fact that named it), roles `antialias` 3, `distortion` 2, `blur` 19, `dom-sync` 1, `scene` 3, `post` 10 instead of 38 × `Material`. `--teardown` also takes the folder its help documents: a `code/teardown` folder is descended into its bundle folders, so `--teardown <run>/code/teardown` finds `classes.json` instead of silently classifying from names alone, and an explicit `--teardown` that yields no classes now warns.
- Round 68: the kit's timeline reaches the artifacts. Round 67 computed the ramp summary but never wrote it: extract.json now carries `replay.rebuild.ramps` and extract.md a "timeline:" line under (b). A ramp must run at least 1 s and 2 points past the recorded moment, or it is dropped and named (igloo --quick's only ramp, uIntro, ended at the recorded moment and only pinned the intro at 0.9974 against a recorded 1). Log wording: left-out uniforms are counted by program ("uProgress, uAlpha left out on 12 programs"), "1 tweened uniform plays", the QUICK banners say the trace watches 10 s by default (its sample clock runs longer), the shared-buffer line marks x as stand-in entries across the recorded frames (not the replay's draw count), and keys with equal vertex counts sort by draws, then material.
- Round 67: the Lusion handbook pipeline, in DEA. A shipped bundle is now torn down with an AST (`packages/core/src/code/teardown.ts`, `@babel/parser`): the library boundaries are found from what a bundle declares, its license banner and its own signatures (three, fflate, splittype, gsap, lenis, normalizeWheel, EXRLoader, dayjs, vimeo), the site's code is split at every top-level class and named function into numbered modules (`001_MathUtils.js`, each starting with `// bytes start-end`, libraries kept as `lib_three.js`), every class gets a parent, fields (including the ones only written in the constructor, `this.uTime = 0`) and method list with parameters and byte size (`class_inventory.txt`, `classes.json`), and every GLSL string becomes a file named after its owner (`HomeBalloons.fragSp.frag.glsl`) with kind, byte offset and uniforms (`shaders/INDEX.tsv`). `dea code` runs it on the two largest app bundles (4 MB and 2 bundles default; `--no-teardown`) and lists the result in `code.json` and code.md; on a real 736 KB Vite bundle it found 228 modules, 68 app classes (805 methods) and 89 GLSL sources. The render graph now uses that inventory: `classifyPass` combines the recorded pipeline signals (a pass that reads the target it writes is a simulation), the owning app class and its parent, and the program names, and every pass carries a role, an owner and the reason it got that role (PreUfx is a pre-pass into the texture the paint pass distorts, PostUfx the effect over the DOM layer, ScreenPaint the pointer distortion, Final grade the tone mapping, SMAA/FSR their own roles). `dea extract` loads the inventory from the latest `dea code` run of the same site (or `--teardown <dir>`) and passes the assets run's network summary, which was `null` in architecture.json. The generated Next.js app declares every field its `SECTIONS` carry (`fixed`, `xPct`, `wPct`, `y`, `h`, `fontSizeClamp`, `win`, `yStart`, `yEnd`) and ships a strict `tsconfig.json`, so `--to next` type-checks.
- Round 67: a file check and a frame check before a kit is called done, both of which can send it back to be built once more. `packages/core/src/assets/recover.ts` compares the saved files against the recorded network log, validates each by its own bytes (PNG/JPEG/WebP/KTX2/GLB/WOFF2/wasm/EXR/MP3/MP4 magic, a JSON parse, UTF-8 and no HTML error page for code and shaders, and a file under 60% of the size the network reported is truncated even when its head is right), fetches a missing file from its recorded URL and re-fetches an empty or corrupt one once without cache (timeout, fetch cap, paths that cannot leave the run folder), and writes `assets/recovery.json`/`.md` with verified / fetched_from_network / recovered / unrecoverable per file. `packages/core/src/extract/framecheck.ts` reads every frame the kit rendered (luma mean, spread, dark share, an 8×8 difference hash) and reports a frame that failed, is black or white, is one flat colour, or repeats the one before it while the rest move. `dea extract` runs the recovery before the kit copies its textures and models, then the frame check after it scores, and builds the editable rebuild once more when the recovery changed bytes or a frame is not a picture (never in `--quick`, never twice); `self-check.json`/`.md` record the frames, the decision and the second build's score. `--no-recover-assets` and `--no-self-check` turn either off.
- Round 67: the shared-buffer cost lines name each key by the draws it owns (lusion.co: 44, 44, 4, 4, 4 of 100 draws; "object 1" was 44 draws), add a line with the biggest and third biggest keys real together (does real-draws add up like real-buffers?), and score the biggest keys' stand-ins on 24 and 32 cells side by side, each with the stand-in vertices and kit bytes it adds, so the grid size can be chosen. The shared-buffer log line moved out of the cost block and prints on every run. Round 66 follow-ups: a vec3 the trace sees moving (igloo's uMousePos) stays a name-based input, since only scalars can become ramps; the ramps line names the left-out uniforms, prints when there are none, and gives the trace's real length (its sample clock runs past --trace-ms: 191.8 s on a 180000 request); extract.json (`replay.rebuild.ramps`) and extract.md carry the kit's timeline; the --quick help and banner say it keeps a 10 s trace. The trace samples once per page frame, at most every 150 ms: a slow box samples less often (126 samples in 180 s, about 1.2 s apart, on the test PC).
- Round 66: uniform ramps, so a tweened intro plays instead of freezing. The igloo.inc kit was a still of one instant of a 165 s intro: 2 recorded frames 1.4 s apart at 86-89 s into the page, and live mode pins every uniform that differs between them to the last frame's value, so only detected clocks advanced (the grain and constellation shimmered, uProgress, uIntroMaterialize, uAlpha never moved). The intro is per-program uniforms written by tweens. The live trace samples every uniform every 150 ms (now up to 1400 samples, 210 s; was 160) and records each program's shaderKey; rampsFromTrace matches the trace's programs to the recording's by shader source, keeps the scalar uniforms it saw animate, finds the recorded moment on the trace's clock (the median, over uniforms, of the sample nearest the recorded value), thins each series and writes pipeline.json "ramps". The runner plays them from the recorded moment and holds each uniform's last value; everything else stays pinned as before. A uniform the trace never brought near its recorded value (the trace ended first) is left out and the log says to use --trace-ms. --quick keeps the trace (10 s; it was off, so quick runs saw 0 drivers); new --trace-ms sets its length (a 165 s intro needs about 180000). A uniform the trace saw animate is no longer made an input from its name (igloo.inc's uScrollAlpha is set to 2 then 0, never to a scroll fraction). Ramps move uniforms only: camera pose and model matrices are recorded per frame, so the camera pull-back and the later scenes need the time tape (next).
- Round 65: which objects in a shared vertex buffer hold the stand-in cost. On lusion.co the real-meshes line is +1.5 canvas (Round 64: post-processing images +0.1, so the gap is the stand-ins), but all 100 stand-ins read one buffer, so per-material and per-mesh lines equal the real-meshes one. Each stand-in now records its draw (standInKey: material, buffer, first index, count); new rebuildPipeline option realDraws keeps the site's mesh for those draws only (the buffers they read are kept without making the other draws on them real), and gridScale takes draws as well as a buffer. costDrawSplit picks the buffer with the most stand-ins (at least 4); --own-assets-cost scores its 3 biggest objects one at a time, the other objects together and the 3 biggest on a 24-cell grid, right after the real-images line, and the log names the split. The data.bin log line now says how much smaller pipeline.json got. The runner reads stand-in arrays as views into data.bin when aligned. Nothing shipped changes.
- Round 64: a cost line for the post-processing passes' images, and the stand-in meshes stored in data.bin. lusion.co ships (b) 96.0 canvas against (a) 99.3 over 76 passes and 18 render targets (SSIM 94.8, tones 97.3; 64x64 grids add +0.2). The passes already run as recorded in (b); what --own-assets changes in them is the images they sample (noise, dither, lens dirt, LUTs become colour grids). postImageTextures finds the passes that are not the scene's (isScenePass: meshes, instanced meshes, particles) and the images they read; the log names the passes by role, and --own-assets-cost scores "the site's real images for the post-processing passes only" second, so a 120 s budget reaches it. placeholderTextures takes a keep set. 32x32 grids made pipeline.json grow (+52% keyframes, +77% skinning_blending, +27% igloo.inc) while data.bin did not change: not the colour grids (they are written into the image bytes in data.bin) but the stand-in meshes, whose cells also split on the UV's grid cell and were written as JSON numbers. packProxies moves their vertices, indices and attributes into data.bin (4-byte aligned, equal arrays stored once) and the steps keep { o, n }; the runner reads both forms, so older kits still load. Nothing is scored differently.
- Round 63 fix: --quick full runs store their tuning too. The store was guarded by !quick, and every full pass in the PC loop runs with --quick, so nothing was ever cached and --own-assets-cost-only on lusion.co still said "no cached full run" and read (a) 95.0 / (b) 92.2 against the full run's 99.4 / 96.3. The cached tuning records whether a --quick run made it, the log says so, and a --quick run never replaces a full-sweep tuning. A run without a text layout never replaces a tuning that has one (tuningRank: layout first, then full sweep over --quick): a --reference run (no recording) stored background #717281 and no layout, and cost-only reused it for exactly the untuned numbers; such an entry still logs as "(settings, plain heading)". On copies of the cache, lusion.co's settings alone were worth +0; settings plus the site's text layout reproduced the full run exactly, (a) 99.4 / 99.8 and (b) 96.3 / 99.2, because the layout's canvas rect also places the canvas in the frame.
- Round 63: 32x32 colour grids ship, and cost-only reuses the full run's tuning. Jehad's call on the Round 62 numbers: TEX_GRID is now 32 (--own-assets-cost measured +7.4 canvas points on three.js keyframes, +4.6 on skinning_blending, +1.6 on lusion.co, never a loss); the 24-cell grid on keyframes' biggest mesh is not taken (+1.3 for +2570 stand-in vertices, +216 KB pipeline.json). --own-assets-cost-only skipped the parameter sweep and the text-layout pick, so (a), the shipped kit and every cost line were scored with untuned defaults: on lusion.co the cost pass read (a) 94.9 / (b) 90.4 against 99.3 / 94.3 in a full run of the same recording (keyframes 81.1 vs 81.7). A full run now caches its tuning (settings and text layout, cache namespace 'tuning', one entry per page, viewport and section) and --own-assets-cost-only reuses it, saying so in the log, or says it is scoring with the defaults when no full run is cached. costGrids measures 64x64 now that 32 ships. The CLI help says default 32.
- Round 62: adaptive stand-in cells, scored before shipping, and a 1.5x finer grid measured on the biggest mesh. On three.js keyframes the Littlest Tokyo building (material 5's 46938-vertex mesh) alone holds +4.3 canvas points: the round 1887 coin sign became an octagonal lump, window and balcony slats merged into flat planes, street props collapsed into blobs, while flat walls and roofs held corners they did not need. cellUnevenness ranks each grid cell by 1 - |area-weighted facing| / area times the square root of its vertices, and finds the flat 2x2x2 blocks. proxyMeshAdaptive merges the flat blocks into one corner and splits the most uneven cells in two per axis, as many as fit under the plain grid's vertex count (a binary search), so no more of the site's shape is shipped. New rebuildPipeline options standInCells ('grid', the default, or 'adaptive') and gridScale (one vertex buffer's grid scaled, cost runs only); StandInInfo.cells records split, merged and budget, and StandInInfo.grid any grid other than 16. --own-assets-cost scores 'adaptive stand-in cells (same vertex budget)' and the biggest mesh on a 24-cell grid right after the real-images and real-meshes lines, so a 120 s budget reaches them. The folds variant is retired (Round 61: +0); the option stays. Nothing shipped changes.
- Round 61: which of material 5's meshes holds its points, and folded stand-in triangles left out as a cost variant. On three.js keyframes material 5 (normal #397) costs +3.9 canvas points as a whole across five meshes drawn twice each (46938, 23062, 19672, 12782 and 1792 vertices); the 46938-vertex mesh turned back 3363 folded triangles (31%; the others 2-9%). New rebuildPipeline options realBuffers (draws reading these vertex buffers keep the site's mesh) and folds ('flip', the default, or 'drop'). --own-assets-cost scores the biggest material's three biggest meshes one at a time (costMeshSplit) and a variant with folded triangles left out. Round 56's corner placements (blend, plane fit) are no longer scored: they never beat the average in four rounds (Round 60: -0.2 and -0.6), and the 120 s budget goes to the new variants. Nothing shipped changes.
- Round 60: outline shells are matched on min/max bounds again; percentiles only for the twin. Round 59 judged shells on percentile bounds only: on three.js keyframes the floating shard was gone and material 7's cost fell from +2.0 to +0.3, but 0 of 6 shells followed a body (Round 57: 2) and (b) was 80.1 / 88.5 against Round 57's 81.7 / 89.3. The 55921-vertex shells' percentile box was 475 wide and their body's about 175: the 1st percentile of two different vertex sets is not the same place on the shape. A body now passes Round 57's per-side rule on min/max bounds, or on percentile bounds only when it has the same vertex count; the thinnest still wins and the twin-only fallback is unchanged. The near-miss line judges each body on the bounds the rule uses and prints both sets of gaps. New middle rule, after the tight one and before the twin fallback: five sides tight on min/max (within 5% of the size, spread under 2%) and the sixth only wider; the offset is the median of the five, and shellOf.open and the log name the side. keyframes' 3206 shells sat +0.396..+0.499 off the 1792-vertex body on five sides and +55.8 on the front.
- Round 59: outline shells matched on percentile bounds, thinnest body first. On three.js keyframes Round 58 let 4 of 6
  shells follow a body, but the wrong ones: the 11027-vertex pair wrapped material 7 at offset 37.8 (a floating shard over
  the base), the 55921-vertex pair moved from offset 0.75 to 2.68, and the shipped canvas fell from 81.7% to 79.8% (in one
  run the old own clustering scored 0.5 above it). The 3206-vertex shell agreed with its body to +0.40..+0.50 on five
  sides and +55.8 on the sixth: one stray vertex. Matching now uses each mesh's 1st-99th percentile per axis
  (`robustBounds`), takes the thinnest body that passes Round 57's per-side rule (every gap under 5% of the size), and
  falls back to Round 58's agreement rule only for the same mesh again (same vertex count). The log names the body each
  shell follows (material, program, vertex count, offset); a near miss says "same count" or "different count".
- Round 58: outline shells on small objects find their body, and the ones that do not say why. On three.js keyframes
  only 2 of 6 outline stand-ins followed a body (the 55921-vertex pair, offset 0.75); the 11027- and 3206-vertex shells
  missed Round 57's rule that every side gap be under 5% of the shell's size. A shell is pushed out by one distance in
  world units, so on a small object that gap is a large share of its size. `bodyOfShell` now asks that the six gaps agree:
  none clearly negative, their spread within 5% of the size plus half the offset, the offset under a quarter of the size;
  a body with the shell's vertex count comes first. The log prints "outline shells: N of M follow their body's stand-in"
  and, for each shell that found none, `shellNearMiss`: the closest candidate, the rule it broke and the six gaps.
- Round 57: outline shells follow their body's stand-in. On three.js keyframes material 1 (outline #379, 6 stand-ins) is
  worth 3.6 canvas points with the site's meshes, and Round 56's corner placement bought only +0.7 (blend). An outline
  shell is the body pushed out a little and drawn inside out; clustered on its own, a shell thinner than a cell landed
  inside the body in some cells and through it in others. A stand-in of an outline material (`isOutlineProgram`) now finds
  the body it wraps (`bodyOfShell`: another material's stand-in whose site bounds sit inside the shell's, each side within
  5% of its size), and `shellFromBody` rebuilds it as the body's stand-in pushed out along its normals by the median gap,
  in the other winding. Inputs come from the body when it has the same one, else computed normals, else the shell's own
  average. On by default (`shellsFromBody`); --own-assets-cost scores the old own clustering next to it.
- Round 56: where a stand-in's corners go, measured. On three.js keyframes the site's real meshes are worth 8.6 canvas
  points, mostly material 5 (normal #397, +5.4) and material 1 (outline #379, +3.6). Each stand-in cell's one corner is the
  average of its vertices, which lies inside a curved patch, so stand-ins shrink, and an outline shell and the body it
  wraps shrink by different amounts. `surfacePoint` places a corner where the site's triangle planes touching the cell meet
  (Lindstrom's quadric placement, lightly pulled toward the average, kept within a cell's reach), and `StandInPlace` adds
  'surface' and 'blend' (halfway) next to the default 'average'. On a unit sphere the average sits inside and the plane fit
  outside, and the blend cuts the radius error to under a third at 4, 8 and 16 cells. Same cells and triangles, so no more
  of the site's shape is kept. Not the default yet: --own-assets-cost scores both against the shipped average first.
- Round 55: debug panel columns read from the screenshot, and a text-layout tie goes to the site. On threejs.org's skinning
  example the original shows the lil-gui column solid black from y=607 to the bottom, while no element or hit test reaches
  below 607. `panelColumns` scans the original below each panel in 4-row bands: a band that is flat inside the panel's
  x-range and clearly different from the picture beside it extends the panel's mask (logged as "with its column below").
  The scores compare 96x60 pictures, where a 13 px line of text is about a pixel tall, so the site's one info line could
  never beat the invented plain heading: a site layout within 0.2 points of the heading now counts as a tie and is kept,
  and the log names both scores either way.
- Round 54: debug panels left out of the text layout, and their full painted extent masked. On threejs.org's skinning
  example the layout read kept 40-odd lil-gui labels next to the one real info line, so the site's text layout lost to the
  plain heading. The layout read now keys each panel and drops every box, shape and graphic inside it (`withoutUi` does the
  same for a cached read, by key or by being at least half inside a panel). The panel box also follows what the page still
  hits below its last row (a pseudo-element or a scroll area's background), which Round 53's descendant boxes did not see.
- Round 53: cost material variants grouped by shared vertex buffers, and debug panels masked to their full extent. Since
  Round 50 a real material keeps every draw of its buffers real, so on lusion.co materials 4, 6 and 5 each scored exactly like
  the real-meshes variant (91.6%) and used up the budget the colour grids needed. Stand-ins now record their position buffer;
  materials that share one are scored once together (`costMaterialGroups`), and a group holding every stand-in is left out.
  On threejs.org's skinning example the lil-gui root is 607 px tall while its rows run on to the bottom of the screen: a
  debug panel now covers every visible box inside it, so that 310x293 strip is masked too.
- Round 52: `--own-assets-cost-only`, and Stats.js found at any depth. lusion.co's base extract plus one cost variant ran past
  300 s on a software GPU. `--own-assets-cost-only` (implies `--own-assets-cost`) takes the recording an earlier run with
  the same flags left in the cache, and scores the shipped rebuild and the cost variants only: no new watch of the site, no
  text-layout judging, whole-page read, sweep, research, interaction check or build check. With nothing cached it stops at
  once and says which run to make first. Round 51 missed threejs.org's Stats.js box, which the examples append inside
  #container: the canvas-only fixed box is now looked for in every div, not only under body.
- Round 51: debug UI left out of the scores. threejs.org's skinning example scored 78.6% on the page against 91% on the
  canvas: the lil-gui Controls panel and the Stats.js FPS box are drawn over the page, and DEA never rebuilds them. The
  layout read now finds debug panels (lil-gui, dat.gui, Tweakpane, Leva, Stats.js by its id or as a small fixed box of
  canvases; never anything over half the screen). The page score paints them the same grey in both pictures, the canvas
  score hides them like text, and the run says what was left out and where.
- Round 50: real-mesh cost variants keep shared buffers, and --own-assets-cost has a time budget. On threejs.org's skinning
  example, "the site's meshes for VanguardBodyMat only" scored -19 points: the body's shadow pass draws the same buffers with
  another material, stayed a stand-in, and its buffers were zeroed, so the real body drew from zeros. Now every draw that reads
  the position buffer of a real-material draw stays real, and the buffers a real draw reads are never zeroed (shipped kits are
  unchanged: they have no real materials). lusion.co's cost run (76 passes, 170 draws) ran past 300 s on a software GPU:
  `--own-assets-cost-budget <s>` (default 240, 30-3600) stops before a variant that would not fit, judged by the slowest one
  so far, and lists the rest as not scored.
- Round 49: smooth motion-loop playback. A loop recorded on a slow machine holds each frame for up to 250 ms (keyframes:
  30 frames at about 4 per second), so the live kit stepped. Live, the runner now blends each recorded frame into the next by
  the time already spent on it: uniforms, model matrices, uniform-block and vertex floats, and float texture uploads (three.js
  bone textures). A 4x4 block that is an affine matrix in both frames turns as a rotation (position lerp, quaternion slerp,
  scale lerp), so a bone half-way through a turn keeps its size; other floats blend number by number. The jump from the
  last frame back to the first is blended only when the loop closes on itself: pipeline.json `loop.closed` (`loopClosed`:
  the wrap is no bigger than 1.5x the median step between frames) or `options.smoothWrap`; a slice cut out of a longer
  animation shows that jump as recorded. `options.smooth: false` plays the frames as recorded.
- Round 48: clocks in uniform blocks and compact motion loops. igloo.inc keeps its time in a WebGL2 uniform block ("Global",
  binding 0) uploaded with bufferSubData each frame, so --quick still found 0 clocks and the live demo stood still.
  uboClocksOf matches the n-th uniform-block upload to a buffer in frame 0 with the n-th in frame 1; a float that moved like a
  clock (isClockStep: seconds at 0.1-10x real time, ms, or a +1 frame counter) and is not part of a run of more than two
  neighbouring floats that moved (a matrix or vector) goes to pipeline.json uboClocks { buf, byte, base, rate }; the rebuild
  runner writes base + rate x elapsed ms into the uploaded bytes live. pipeline.json frames are compacted (compactFrames): frame
  0 in full, a later frame's step as { $from } plus only what differs ($uni: changed uniforms only); the runner and the Framer
  export expand them (expandFrames). A --frames 30 loop of three.js keyframes wrote 89 MB of repeated draw steps.
  compactCapture also writes byte ranges with the same content once (sha1, 64 bytes and up), for data a loop re-uploads.
- Round 47: motion that plays. The live demos stood still: --quick recorded one frame, and one frame has no clocks (uTime
  needs two to get a rate). Two frames are now recorded by default, in --quick too (no pointer or scroll tape there, so
  SwiftShader boxes stay fast). --frames <n> (2-120, extract and record) records a motion loop: with 3 or more frames
  pipeline.json gets loop { n, ms } (loopTiming: each frame's gap to the next timestamp, the last takes the lower median,
  4-250 ms) and the rebuild plays the frames in order at that timing and loops, instead of holding the last one, so a CPU
  animation (three.js AnimationMixer: model matrices and bone-texture uploads set each frame, three.js keyframes' train,
  fan and character) moves. Each frame's uploads run in order, so ping-pong simulations keep their read/write order;
  options.loop false holds the old way. rebuild.md names the loop. The (a) capture replay is unchanged.
- Round 46: Round 45's outline-shell push removed. On three.js keyframes the shipped canvas stayed at 80.2% while the uv1
  split alone closed 0.6 points of material 5's gap; tones fell 0.6 and material 1's gap grew (+3.4 to +3.7): bigger black
  shells darkened the picture, and the thin outlines (smaller than a cell) did not come back. The UV-set split stays.
  --own-assets-grid <n> (default 8, 2-64): cells per side of each image's colour grid, for images and the stand-ins' UV split
  alike. A finer grid keeps more of the site's artwork, so it is the user's choice and never the default. --own-assets-cost also
  scores 16x16 and 32x32 grids (never shipped), so the choice has numbers. rebuild.md and the report name the grid used.
- Round 45: --own-assets stand-ins for three.js keyframes (Littlest Tokyo). Outline shells: a culled mesh whose visible faces
  point inward (its signed volume from the site's triangles disagrees with the visible winding; the outline_0 meshes, material 1
  outline #379) is an outline shell, and each stand-in corner moves out to the farthest of the site's vertices it stands for,
  along the cell's outward direction. The scene-wide shell has larger cells than the parts it wraps, and cell averages sit
  inside a curved surface, so the shell sank into the parts and the outlines were gone; a bigger shell only shows more rim,
  since its outside faces are culled. Every UV set splits a cell, not only the first: material 5 (normal #397) reads its colour
  atlas through uv and its AO map through uv1, a different layout, and uv1 was averaged across AO islands. Same position grid
  and triangles: no more of the site's shape is shipped. rebuild.md counts the pushed shell corners. visibleWinding(cull).
- Round 44: live demo. vercel.json builds demo/ (the dea-framer-hero builds failed with no output directory): demo/build.mjs
  builds every --own-assets kit in demo/kits/<slug> with Vite under /<slug>/ (a kit with public/replay/, the site's own
  bytes, is never published) and writes a landing page with the scores from demo/demos.json. Generated kits load
  rebuild/, replay/ and scene.glb from Vite's base, so a kit also runs under a sub-path.
- Round 43: --own-assets stand-in cells also split by the colour-grid cell their UV falls in (8x8, the image repeats), so a cell
  that spans several islands of a texture atlas no longer averages its UVs into some other part of the atlas (aimed at three.js
  keyframes' material 5, normal #397, +7.9 points with real meshes). Same position grid: no more of the site's shape. The
  rebuild.md stand-in table shows per row how many triangles were turned back and kept on both sides, explains the instances
  column ("-" also for a batched mesh drawn piece by piece) and points to extract.json for every row when it shows only 40.
- Round 42: --own-assets stand-in triangles keep the site's facing: a triangle that turned over when its corners moved to
  their cell's average is turned back (with back-face culling it disappeared), and a thin shell whose front and back
  collapse onto the same corners keeps both sides (the same corners in the other winding are no longer dropped as a
  duplicate). Aimed at igloo.inc's dome panels (material 1), which drew dark and hollow.
- Round 41: --own-assets stand-ins of batched meshes (many objects in one vertex buffer, multi-draw: igloo.inc's material 1,
  70 stand-ins) take their cell grid from the vertices the draw uses, not the whole buffer, so a small piece keeps its own
  16 cells per side. Id inputs (batchId, objectId, ...) keep one vertex's id per cell instead of an average (an average of two
  ids is a third object's). The rebuild.md stand-in table shows how many other draws share each buffer.
- Round 40: --own-assets stand-ins carry every float view of a vertex input (half floats and normalized or plain integers:
  the quantized normals and UVs of compressed meshes were dropped and read as 0); integer inputs are listed as lost.
  rebuild.md has a stand-in table (material, program, draw, instances, vertices site -> stand-in, inputs kept and lost) and
  extract.json carries it (rebuild.stats.standIns). --own-assets-cost also scores the site's meshes one material at a time
  (the 6 materials with the most stand-ins), so the cost line names the material the (b) gap comes from; variants are built
  one at a time. extract.md's cost line no longer repeats its label; the textures/ previews are in extract.json's file list.
- Round 39: --own-assets stand-ins keep hard edges: the cell key also carries the normal's main direction, so a flat-shaded
  model's faces are no longer averaged into one blurred normal (same 16-cell position grid: no more of the site's shape), and
  averaged normals are length 1 again. three.js keyframes (b): canvas 72.2% -> 77.5% in the sandbox, 77.0% on a PC (page 82% -> 85%). Round 38 fixes: the
  cost variants no longer stay in extract.json's file list, the cost line is in extract.md and extract.json (rebuild.ownCost,
  with vsReplay and stats), and --own-assets-cost without --own-assets says it is ignored.
- Round 38: `--own-assets-cost` (with `--own-assets`): also scores two never-shipped variants of the rebuild (the site's real
  images + stand-in meshes, image colour grids + the site's real meshes), each from its own folder, and prints what each
  placeholder kind costs. three.js keyframes: shipped 72.2%, real images 73.6% (+1.4), real meshes 88.8% (+16.6).
- Round 36: a WebGL canvas inside a CLOSED shadow root is found: the page script keeps the canvas that made each context
  (`__DEA__.canvasRefs`, `allCanvases`, `holds`), and the post-loader WebGL check, the loader checks and the layout read use it
  (igloo.inc mounts its three.js canvas in a closed root, so 3 of 4 runs skipped the recording).
- Round 35: after a loading screen, a big WebGL canvas that is on screen but whose frame count did not move is recorded anyway
  (the recorder stops in 15 s if nothing ever drew) instead of being dropped as "no WebGL" (igloo.inc flake on a slow box).
- Round 35: an unrecorded run labels its canvas score as DEA's own shader-module draft, not (a) or (b).
- Round 34: the recorder stops after 8 s on a page that never made a WebGL context (`NO_CONTEXT_MS`) instead of waiting the
  full 90 s meant for on-demand scenes (framer.com quick run).
- Round 33: a page renderer crash is recorded when it happens (`page.on('crash')` in `openSite`, `session.crashed`, a warning in the
  run) instead of surfacing later as "Target page, context or browser has been closed" on an unrelated call.

- Round 32: the page environment is reported (timings "page environment: ...", extract.md "Page environment:", extract.json
  `diff.referenceEnv`, kept in the capture cache): the GPU name and CPU masks DEA applied, WebGL contexts the page lost
  (`webglcontextlost`, time and canvas size), and an html class naming a fallback mode (static, fallback, no-webgl, lite, reduced,
  poster). jehaduddin.vercel.app's post chain lost its context on software WebGL and switched to "vscroll static", and no output
  said so; `__DEA__.coresMasked` was set but never printed.

- Round 31: the GPU mask (on by default, off with the existing no-mask option) also answers `navigator.hardwareConcurrency` and
  `navigator.deviceMemory` with at least 8, recorded as `__DEA__.coresMasked`. jehaduddin.vercel.app picks its quality tier from
  the core count (>= 8 "high", else "mid"); a 2-vCPU box got a poster image instead of the 3D hero.
- Round 31: the timings say when a WebGL canvas was on screen under the loader and is gone afterwards (it belonged to the loader).

- Round 30: after a loading screen, the reference waits for the WebGL scene (`postLoaderGlWait`, `GL_ON_SCREEN`): when the page
  showed a loader and no visible canvas (10% of the viewport or more) is drawing yet, DEA waits up to 60 s (quick) / 120 s (full)
  for one, nudging the pointer and scroll once after 10 s for a scene that mounts on first input, then takes the reference again.
  The timings say whether it drew. jehaduddin.vercel.app's watch ended at 162 s while the hero was still a poster image, so
  nothing was recorded.

- Round 29: the reference watch looks through a flat loading screen while it runs (`shouldPeel`): once the kept frame and the
  current frame are both flat and the picture has sat still for `FLAT_STILL_MS` or the watch has passed its hard cap, the loader's
  layers are hidden and a detailed page behind them becomes the reference. Not gated on the loader check. A flat look puts the
  loader back (`LOADER_UNHIDE`) and retries after 30 s, at most 4 times.
- Round 29: `LOADER_WHY` logs, whenever it changes, why the loader check matched or turned candidates down (named element, cover,
  text length, main canvas, counter layer) in the timings; every poll with `DEA_DEBUG_LOADER=1`.

- Round 28: a loader still covering the page when the reference watch ends is hidden (`LOADER_HIDE`: its layers get
  visibility hidden) and the reference is taken through it when that shows a detailed page. The timings log says so.
  jehaduddin.vercel.app's counter crawls 63 -> 64 and stalls on software WebGL while the site behind it is already laid out.
- Round 28: extract.md warns about a loader or near-uniform reference whatever the score (`--no-replay` on
  jehaduddin.vercel.app scored 95% against its "28" preloader and said nothing, because the warning only came with a low score).

- Round 27: the loader check (`LOADER_VISIBLE`, `LOADER_PROGRESS`) also sees a loader with no loader-like class or role:
  an element whose whole text is a 0-100 counter inside a fixed or absolute layer covering most of the viewport
  (jehaduddin.vercel.app's black "63" screen, which made the watch stop and became the reference).
- Round 27: `--own-assets` keeps lookup tables as recorded (`isLookupTable`: 3D textures, strips up to 4 rows or columns,
  tables up to 64x64). They are the site's code tables (colour LUTs, ramps, noise), not artwork, and averaging them shifted
  igloo.inc's colours (mauve background, pink rim). The report counts them.

- Round 26: `--own-assets` images are the average colours of an 8x8 grid at the same size (`coarseTones`, `TEX_GRID`)
  instead of a grey checker: an image keeps its tones and none of its detail, as a mesh stand-in keeps a shape and none of
  the model. lusion.co's rebuild sat at 53.6% with all 50 meshes as stand-ins because every texture was grey.
- Round 26: mesh stand-ins carry the draw's other float vertex attributes (normals, UVs, a wireframe's barycentrics,
  colours), averaged per cluster under the site's attribute names, so the site's shader reads real inputs instead of zeros.
  igloo.inc's 79 stand-ins drew its wireframe intro from zero barycentrics (rebuild 50.6% against the replay).

- Round 25: the reference watch no longer settles on a flat loading screen. A frame is "flat" when its 96x60 thumbnail
  has a luminance standard deviation under 8 and fewer than 1% edge pixels (`extract/refwait.ts`). A flat best frame
  buys more time past the hard cap (up to +20 s in quick mode, +60 s in full mode) while the picture still changes
  (it stops after 10 s without change), and a flat frame never replaces a detailed one. Before, only a rising loader
  percentage bought time past the hard cap, and quick mode never went past it: igloo.inc's grey loader has no
  percentage, so the reference was the grey screen (page score 29.9%, canvas edges 0%, the replay "matched" it 100% by
  replaying grey). When the kept frame is still flat, the report says so ("The reference looks like a loading screen")
  and the evidence ledger marks the reference Unknown.
- Round 25: `--own-assets` coarse stand-ins for TRIANGLE_STRIP and TRIANGLE_FAN draws (converted to triangle ids, GL
  strip winding, index buffers and WebGL2's fixed primitive-restart index respected) and for instanced draws (the runner
  builds the stand-in or the box as instanced geometry and keeps the recorded per-instance attributes and the instance
  count, so every instance still draws). On lusion.co all 50 large meshes were boxes before (rebuild canvas 53.6% against
  99% for the replay). A mesh that stays a box records why in `stats.boxReasons` (`mode N`, `index buffer unreadable`,
  `too few triangles left after clustering`), listed in rebuild.md as "boxes, by reason".

### Changed

- Round 34: technique detection reads only the GLSL that compiles (`activeGlsl`): code inside an `#ifdef` whose macro is not
  defined is ignored, so three.js material chunks no longer report a heightmap (three.js keyframes example).
- Round 33: the design decode survives a closed CDP session: Chrome's stylesheet and platform-font read retries on a fresh
  session and otherwise goes on with computed styles, with a warning (a PR #24 run lost its design stage ~65 s in and retried).
  The stage retry message names the likely cause.
- Round 33: the GPU name in "Page environment" is cut at a word (up to 110 characters), never mid-id ("(Subzero) (0").
- Round 33: the cache line counts stages handed in with `--from` ("N stage(s) reused (M from --from)") and the summary lists them.
- Round 33: run.json `startedAt` is the start of the extract run (it was stamped while writing, 149 ms before `finishedAt`).

- Round 32: "the loading screen finished after N s" is logged on any loader-to-no-loader change, with the last counter value only
  when one was read (PR #24's run had no counter reading and no line).

- Round 31: when the wait after the loader finds no drawing WebGL canvas, recording is skipped instead of waiting 90 s for frames
  that cannot come (a scored run went past a 300 s shell limit).

- Round 30: a visible loader over a flat kept frame holds the watch to the long cap even when its counter pauses (a --no-replay
  run stopped at 96 s on the flat loader while the next reached the hero at 163 s).
- Round 30: "the loading screen finished after N s" is logged once (it repeated on every poll after the loader cleared).

- Round 29: the watch clock (base length, hard cap, counter stall) starts at the first frame the watch got, not at page load. On
  software WebGL jehaduddin.vercel.app's first screenshots took ~49 s and ate the 2.5x hard cap. A safety stop at the long cap
  plus 2 minutes from page load remains. The end-of-watch look through the loader no longer needs the loader check to match.

- Round 28: quick mode follows a rising loader counter up to 180 s (`QUICK_LOADER_CAP_MS`; it used to stop at its 2.5x hard
  cap), and a counter is stuck after 60 s without going up (`PCT_STALL_MS`, was 45 s). Only the counter buys this time.
- Round 28: loader checks share one set of page helpers. A bare 0-100 counter (digits may be split into up to 3 spans) counts on
  any layer covering 40% of the viewport, positioned or not, but a layer (or a loader-named element) that holds the main canvas or
  more than a little text is the page, not a loader (lusion.co's real first screen was reported as a loader).

- Round 27: when the screenshot taken after recording is flat but the watch had kept a detailed frame, the watched frame is
  the reference. If every watch screenshot failed, one more is taken, so `preview/original.png` is never empty (`--no-replay`
  crashed on a 0-byte reference with "image did not load").
- Round 27: wording: "an 8×8 grid of their own average colours", "50 coarse shape(s) of at most 16 cells per side, 0 box(es)".

- Round 26: the reference watch keeps going while a loader is on screen even when its picture holds still (a counter stuck
  at 63 on jehaduddin.vercel.app outlasted the 10 s still cutoff and the black loader became ref.png). `FLAT_STILL_MS` is
  20 s and applies only with no loader; the quick-mode extra wait for a flat frame is 30 s.
- Round 26: `CAPTURE_CACHE_VERSION` 5, and a cached capture whose reference is flat is taken again instead of reused (a
  warm cache served PR #17's grey igloo.inc capture after the loader fix).
- Round 26: rebuild.md no longer prints "these bytes are the site's" under `--own-assets` when no mesh is a box.

- Round 25: the extract summary and the report counted every `--own-assets` mesh as a box ("3 mesh(es) are boxes")
  even when it was a coarse stand-in. They now say e.g. "3 mesh(es) are stand-ins (3 coarse shapes, 0 boxes)"
  (`standinSummary`), and rebuild.md gives the box count instead of "the rest boxes".
- Round 25: `docs/scoreboard.json` targets from the owner's PC (`--own-assets --quick`): jehaduddin.vercel.app page
  0.84 / canvas 0.85 (measured 84.8% / 86.3%, replay 94.7% canvas); lusion.co floors page 0.80 / canvas 0.50 (82.9% /
  53.6%, expected to rise with the instanced stand-ins); igloo.inc a canvas floor of 0.70 only (rebuild canvas 72.1%; its
  29.9% page score is against the grey loader, pending the loader fix); framer.com page 0.70 (70.3% with `--no-cache`,
  the live hero changed), no canvas target.

- Extract `--own-assets`: a large mesh is drawn as a coarse stand-in of its own shape instead of a box (`proxyMesh`,
  vertex clustering to at most 16 cells per side of its bounding box; collapsed triangles dropped, no UVs, normals from
  the faces). The kit still carries none of the mesh's buffers, only that sketch. A box is kept when too little is left.
  jehaduddin.vercel.app (`--quick`, same capture, same machine): editable rebuild canvas 62.4% with boxes, 87.6% with
  stand-ins (91.1% against the capture replay). Image placeholders were measured too and made no difference there.
- Extract: a canvas score now measures the canvas, not what is painted over it. The recorder copies the canvas in the
  same task as the site's own last recorded frame (`grabCanvasFrame`, `CAP.canvasPng()`), because a canvas without
  `preserveDrawingBuffer` holds nothing once that task ends and a screenshot taken later can lose the picture or show a
  loading screen's overlay instead. The copy goes to the kit as `preview/canvas-original.png` and replaces the screenshot
  as the reference side of the canvas score when the screenshot's canvas region carries less than half the canvas's light
  (`canvasCoveredByPage`). jehaduddin.vercel.app, whose loading screen paints an overlay over a very dark full-screen
  WebGL layer: (a) capture replay canvas 58.9% -> 94.7%, (b) editable rebuild canvas 62.8% -> 84.6% (94.7% without
  --own-assets). Where the screenshot does show the canvas, the score reads the same pixels as before.
- Browsers close on the way out. Every browser DEA starts is tracked, and SIGINT, SIGTERM, SIGHUP, an uncaught error, the
  `--budget` hard stop and the post-result watchdog close them before the process leaves; a browser whose `close()` does
  not return within the deadline has its processes (read over CDP `SystemInfo.getProcessInfo`) killed, so no Chromium is
  left behind (`packages/core/src/browser/lifecycle.ts`; `dea extract ... | Ctrl-C` exits 130 with nothing running).
- Extract: the reference watch no longer waits on an animated loading screen. Past its hard cap only a rising loader
  counter buys more time (up to 7 minutes, full runs only); quick runs stop at the hard cap. lusion.co on a 2-vCPU box
  sat in this step for 13+ minutes before; a quick run now leaves it in under a minute.
- Extract: a recording over the size cap is shrunk to fit instead of dropped. Read-only 8-bit 2D images lose their
  largest mip level (the browser's own smaller levels move up, nothing re-filtered) or are halved with a box filter,
  largest first (`fitCapture`). The three.js keyframes example (114.3 MB, one 4096x4096 mipmapped texture) now keeps its
  capture replay: canvas 100%, page 98.8%, where before it had none.
- `dea scoreboard`: the newest full run of a site is used, and a quick one only when there is none (`--full-only` skips
  quick runs); a quick run below a full-run target is shown as "below target (quick)", not counted as a regression;
  a miss too small to show at one decimal is printed with enough digits (or as "100% minus 1.1e-16"); `--timings` prints
  the time per site; `--extract` without `--sites` says so; the command exits within 5 s of writing the board even when a
  crashed browser left a handle open.
- `dea scoreboard`: DEA's reference-site scoreboard. Reads the newest saved extract run of each site in a sites file
  (`docs/scoreboard.json`: lusion.co, jehaduddin.vercel.app, a three.js example, igloo.inc, framer.com), or extracts them
  all with `--extract`, and compares the kept page and canvas scores and the editable rebuild's own scores with their
  targets. Writes markdown (`--out`) or JSON, and exits 1 when a target is missed or a site did not run. `extract.json` now
  records the capture replay's and the editable rebuild's own scores, so the board can show both.
- `live.yml` (proposed): a nightly scoreboard job that writes the board to the run page and keeps it as an artifact.
- `dea hub approvals --client <name>`: only the changes one AI client asked for.
- `record.e2e.test.ts`: `dea record` in a real browser against a local page; the second call comes from the cache and
  does not load the page again. The proposed CI runs it with the safety tests.
- `pnpm check:release` (`scripts/check-release.mjs`): checks that every version string, `server.json` and the newest
  CHANGELOG heading agree; `--release` also asks for a dated heading.
- `dea doctor`: when the browser will not start, it says how to fix it (the missing system libraries and how to install
  them, or how to install a browser).
- `dea runs --client <name>`: list the runs of one `dea serve --http` client (kept in `<home>/clients/<name>/runs`).
- Docs: `docs/remote.md` explains per-client runs, `--profile-client`, per-client Hub approvals, and the `recordOnly` /
  `dea record` split for slow machines; the CLI README lists `dea record`, `dea framer` and `--profile-client`.

- `dea framer` puts a still of the rebuild itself (`poster.png`, DEA's render of the editable rebuild, never the site's
  screenshot) beside `pipeline.json`. The component shows it while loading, on phones without WebGL and after a context
  loss when no Poster is set, and hides it if the file is missing.
- The MCP `extract` tool takes `recordOnly`: only the slow reference capture, kept in the cache for the next extract (the
  tool list stays at 20).
- When no browser starts because the system is missing libraries Chromium needs, DEA names them and says how to install
  them (`npx playwright install-deps chromium`, or without sudo: unpack the packages and set `LD_LIBRARY_PATH`).
- `dea serve --http --profile-client <names...>` (`dea-mcp --http --profile-client a,b`): only the named clients may use
  the DEA browser profile in `DEA_PROFILE` (your own sign-ins). Every other remote client browses with a fresh,
  signed-out browser. Before, every client with a token drove your signed-in profile. The local stdio server is unchanged.
- `dea serve --http`: each token (client) has its own runs folder, `<home>/clients/<client>/runs`. `list_runs`, `report`
  and "latest" never show another client's runs, or runs made by the CLI on the same machine. Background investigations
  started by a client resume in that client's folder (`DEA_RUNS_DIR`). `withRunsRoot()` in core.
- Preview scoring works offline after one online run: the preview pages go through DEA's content cache, and a pinned CDN
  file (an exact version on jsDelivr, esm.sh or unpkg, such as `three@0.170.0`) is kept past the cache's age limit
  because its bytes can never change. `isImmutableUrl()` in core.
- `test/safety.e2e.test.ts` (runs with `DEA_E2E=1`): Round 11's safety rules proved in a real browser. A click whose script
  sends a POST is stopped and asks, and sends only after the OK; a read-only click is not stopped; a logout link asks,
  typed or clicked; Enter in a form field asks.
- `dea record <url>`: only the slow part of `dea extract` (the reference screenshot and the site's recorded WebGL frames),
  kept in the cache. A later `dea extract <url>` with the same capture options reuses it instead of opening the site
  again, so a slow machine or a time-limited box can do extract in parts (record, then the stages, then extract `--from`).
- The Framer component says why it is blank, in the Framer editor only: no Source set, the Source could not be loaded
  (wrong URL, a 404 page, or missing CORS headers), or WebGL stopped on the device. Visitors still see the poster or
  nothing, never an error box.
- `dea framer <run>`: the editable rebuild as one Framer code component (three.js from esm.sh, property controls for
  Source, Poster, Animate, Follow input, Max DPR and up to 12 shader values; DPR capped at 1.5, runs only on screen,
  still in the editor, with reduced motion or `?static`; poster on load and on WebGL loss), plus `framer/site/` to host
  with CORS headers for Vercel and Netlify. Refuses a kit carrying the site's files unless `--allow-site-files`.
- `dea prune`: remove runs older than N days (30), keeping the newest 5 and any folder with a `KEEP` file; a dry run
  unless `--yes`.
- The MCP `submit` tool can approve any waiting interact action (`action` + the same arguments + the token); `select`
  and `fill` take a confirm token in the session, daemon and CLI.
- `dea-kit.json` records `ownAssets`; `dea library add` warns when a kit carries the site's recorded files.

### Fixed

- Clicking a link that logs out, deletes, unsubscribes or cancels now asks first, the same as typing its URL. Before, only
  `goto` asked, and a click on such a link went through. Found by the new real-browser safety tests.

### Safety

- A plain click, select, key press or fill that tries to send data (POST, PUT, PATCH, DELETE) is stopped before it
  leaves the browser and asks first; tracking beacons pass.
- Enter in a form field is judged as a submit, with or without a target.
- Opening a link that logs out, deletes, unsubscribes or cancels asks first (supervised, delegated) or is refused
  (restricted).

### Changed

- Versions are 0.2.0 everywhere: the three packages, the CLI, the MCP server, the Hub, the HTTP health answer and
  `server.json`.

## [0.1.0] - never published

The first release: decode a website with evidence, use what comes out, and let AI agents do the same.

### Decode

- `dea inspect`, `dea stack`: open a site in a real browser (your Chrome or Edge, or Playwright's Chromium) and save
  the evidence: network log with secrets stripped, page tree, fonts, scripts, shaders; what it is built with, each item
  with a version, a label (Verified / Inferred) and its proof.
- `dea design`: fonts per element, colours, type scale, spacing, CSS and GSAP motion, scroll behaviour, three.js scenes
  and shaders.
- `dea explain`, `dea code`, `dea api`: every script, published source maps rebuilt into original files, unpacked
  bundles, GSAP calls, shaders, listeners, known-vulnerable libraries; the APIs a page calls as OpenAPI 3.1, with the
  script line that calls each one.
- `dea assets`: every texture WebGL received (PNG previews, format, wrap/filter), render targets read back, GLB/glTF,
  KTX2, HDR/EXR, video, Lottie, Rive, fonts; the render pipeline of one frame; and the network → source → runtime chain
  (file ← loading code → program.sampler → shader line).
- `dea motion`: the live GSAP tree and ScrollTriggers, CSS/WAAPI, Lottie, Rive, Framer Motion, Theatre.js, three.js
  clips, and frame recordings fitted to clocks, eases and springs, as a runnable `timeline.js`.
- `dea trace`: live debug of WebGL with call stacks: shader compiles, every uniform with its values over time and what
  drives it (clock, scroll, pointer, viewport), texture uploads; breakpoints on WebGL calls, uniforms and script lines
  that return the caller's variables.
- Every report ends with "Gap → path to result": what is known, what is missing, the best reconstruction now, and the
  next probe. `dea investigate` runs those probes itself.

### Same result whichever AI drives it

- Structured MCP answers: `search`, `read`, `report`, `list_runs`, `detect_stack`, `inspect_site` and `extract` return
  `{ schema: "dea.result/1", tool, note, result }` as canonical JSON in `content[0]` (keys sorted, numbers rounded to 3
  decimals); run ids, times, timings, machine, file hashes and cache state are in `meta` (`structuredContent.meta`,
  `content[1]`), never in `result`.
- `search` asks the sources in DEA's own fixed order whatever order the caller listed them in.
- Tests: two clients with different call order, argument order and clock read the same `result` text; the same local
  page extracted twice gives the same evidence ledger (real-browser test).
- README: "Same inputs, same outputs, whichever AI drives it", with where it does not hold.

### Use

- `dea extract --to react|vanilla|framer`: design tokens (CSS variables, a Tailwind preset, W3C tokens for Figma
  Tokens Studio), GSAP and CSS motion, the first screen's text as laid out on the site, the site's shaders as three.js
  modules with traced uniform values and drivers, the render pipeline, textures (or same-size placeholders), a build
  check, a visual diff against the original, technique stand-ins kept only when they improve the match, research in
  free sources with citations, and a provenance note.
- `dea library add|list|search|use|remove`: decode once, reuse in every project; `dea extract --batch urls.txt`.
- A canvas-only score beside the page score on every extract (SSIM at three scales, edges and tones of the WebGL
  canvas with the text hidden), and `dea score` to score any two screenshots the same way.
- The site's own WebGL frames, recorded right before the reference screenshot and rebuilt two ways: a call-for-call
  capture replay (the ground truth) and an editable three.js project (RawShaderMaterials with the site's GLSL, render
  targets, cameras and model matrices, the passes in the site's order), each scored on its own; `render-graph.md` with
  Verified/Inferred per pass; meshes and camera read back into `scene/scene.glb`; `--own-assets` placeholders.
- The first screen's HTML around the canvas: text, pills and buttons, see-through overlays and inline SVG logos, with
  the site's fonts in their right style.
- WebGL frame recording in `dea extract`, scored two ways: (a) the capture replay, the recorded calls played back
  (`replay/replay.js`), and (b) the editable rebuild, the recorded render graph as a three.js project (RawShaderMaterials
  with the site's GLSL, geometry, cameras, render targets, passes in order; `rebuild/rebuild.js`, `rebuild.md`). A
  per-pass `render-graph.md` (Verified / Inferred) and the frame's meshes in `scene/scene.glb`. `--max-capture-mb`,
  `--no-replay`; `--own-assets` keeps the site's recorded bytes out of the kit.
- Headings keep the space where they break onto a new line; uniform "set by" names the line that assigns `.value`.

- `--timings` on every browser command (`extract`, `design`, `motion`, `assets`, `trace`, `inspect`, `score`): the wall
  time of each stage, nested, and the peak memory of DEA and of DEA plus its browsers. Always saved as `timings.json` in
  the run.
- Faster extracts: a per-URL content cache (`--no-cache`, `--cache-dir`, `--cache-max-mb`, `dea cache info|clear`)
  for files, finished decoder runs and the reference capture; one pool of browsers reused across stages and `--batch`;
  design, motion and assets → trace side by side after the reference capture (`--concurrency`, `--overlap`); waits that
  end when the page is drawing and no loader covers it; a sweep that skips knobs which change nothing on screen; and
  `--quick`, a clearly labelled rough mode. lusion.co 676 s → 327 s cold, 61 s warm; jehaduddin.vercel.app 1046 s →
  690 s cold, 142 s warm, on a 4-core machine without a GPU, full-mode scores within 0.3 points of before.

### Live input (round 5)

- Live kits hold the recorded camera (no shake: 8 consecutive frames change by 0.1–0.7 on a 0–255 scale, against 5–11 when
  the two recorded frames are played alternately), and the generated project puts the canvas under the page's text
  (`zIndex: 0`) and can show the replay beside the rebuild (`?view=replay`).
- The input probe wheels (the page's own scroll, or the sum of the wheel when a fixed stage moves by wheel events),
  moves the pointer and resizes the window; matrices (model, view, projection, normal) are fitted per draw to the pointer
  and to the scroll. `extract.md` says per input whether it is verified live, inferred from a name, or frozen, and
  `preview/interaction.jpg` plays the same pointer and scroll script on the site and on the kit with an interaction score.
- A fit moves the recorded value instead of replacing it (recorded + scale × (input − input at rest)); it is held inside
  the range it was measured over; a matrix is kept orthogonal; a projection keeps its depth range; a fit must predict the
  way back of the pointer's path and may not be steeper than its data. Before, the first pointer event blacked out the
  lusion.co rebuild (interaction score 1% → 24%).
- The first-screen layout read finds fades and overlays painted by `::before` / `::after` (the bottom of jehaduddin's
  page is darkened by one; the replay was up to 2× too bright there; page score 82.6% → 99.9%). A regular expression
  that lost its backslash in a template literal had silently disabled the whole layout read; `inpage-scripts.test.ts`
  now parses every in-page script, and the real-browser CI job prints failing assertions as annotations.
- A replay whose two recorded frames flip even with held uniforms (lusion.co) now plays the last recorded frame alone: DEA
  measures 8 live frames, patches the capture (`hold: "last"`) when they flip and measures again.
- The capture cache is keyed by the recorder's source, so a changed recorder never serves old probe data.

### General engine (round 6: other public sites)

Found by running other sites; each rule is general, none is written for one site.

- A bot-protection wall (PerimeterX, Cloudflare, DataDome, Akamai, Imperva, Kasada, captcha pages) is detected from the
  response status and headers, the page's own words and its challenge markers, and DEA stops with `Blocked by bot
  protection (<vendor>)` and a non-zero exit. It never tries to get past the wall, never solves a captcha, and writes no
  kit, so a block page is not mistaken for the site. A site that only loads a protection script is not called a wall.
- Paint order inside positioned elements: content of a positioned element without a z-index paints with that element, not
  below it (a white button's label no longer hides under the button; the nav bar no longer covers its own links).
- The capture cache key now includes the first-screen reader, so a reader change takes the capture again instead of
  reusing an older reading.
- A first-screen colour written in a newer colour space (oklch, oklab, lab, `color()`) is read back as sRGB, so the page
  background no longer falls back to a design token.
- Inline SVG icons that point at a shared sprite (`<use href="#id">`) are rebuilt with the shapes they reference.
- Button-like inputs (`type=button|submit|reset`) put their `value` on the page as text.
- Text that was one line stays one line; a block of several lines keeps its measured height and clips as the site did.
- Text kept only for screen readers (clipped to nothing) is not drawn.
- A playing hero video starts the kit's `<video>` at the second it had reached when the first screen was read; a video
  that had not shown a frame yet is drawn as its poster picture.
- Rotated text (a vertical label) is placed as its unrotated box turned about its centre; `writing-mode` is kept.
- Text a mask hides (a rolling label keeps a second copy of each letter behind its overflow clip) is read as what shows.
- The three.js revision is read out of whatever a site reports (`170`, `r170`, `0.170.0`, or a fork's own words such as
  `178 - modified by <studio>`), so the rebuild preview and the project point at a version a CDN serves. Before this, a
  fork's version string made the editable rebuild of one heavy site draw nothing (canvas 27.9%); after it, 98.9%.
- First-screen `<video>`, large images and CSS `url()` backgrounds become layers; fonts are emitted rule by rule with
  weight, style and `unicode-range`; text runs keep bold, colour and underline; box shadows and the page background
  (sampled at nine points) are kept.

### General engine (round 7)

Found by running igloo.inc and the WebGL fluid simulation; each rule is general.

- Compressed textures (BPTC, S3TC, ETC, ASTC, RGTC, PVRTC) are allocated with `texStorage2D/3D` over their whole mip chain
  before the recorded `compressedTexSubImage*` uploads, in the replay and in the rebuild. Before, they were allocated with
  `texImage2D`, which WebGL refuses for compressed formats, so every one of them was empty (igloo.inc: the dome and every
  other BC7 texture; the replay's dome was dark where the site's glows).
- The editable rebuild binds uniform blocks: each program's block bindings, each draw's buffers (`bindBufferBase/Range`)
  and the `bufferSubData` that rewrites a block while frames run. Before, a draw that read a uniform block was discarded by
  WebGL with no error shown, and the igloo.inc rebuild was black.
- A program given the model matrix and the model-view matrix but no view matrix gets a camera of `modelView x model^-1`, so
  three.js reproduces the site's model-view (before, 238 of igloo.inc's draws were off).
- `WEBGL_multi_draw` calls become one draw per range in the rebuild (they were skipped).
- Pointer-driven uniforms on the tape: a uniform the site sets only while the pointer moves (a splat's point and force) is
  fitted to the recorded pointer, as a position in one of six spaces or as the pointer's step times a gain, per set within
  a frame, and set from the live pointer in the replay and in the rebuild.
- Drag as an input: a page that listens for a press (`mousedown`, `pointerdown`, `touchstart`) gets a second tape with the
  button held; it is kept only when the hovering tape found nothing that follows the pointer. A kit with a drag tape plays
  it only while the live button is held, and the interaction check adds a drag step for such pages. On the WebGL fluid
  simulation (splats exist only while dragging) the kit now draws the splat where the drag goes.
- A run-time budget per site (`--budget <minutes>`, default 10, env `DEA_BUDGET_MIN`, 0 = off): once it is spent the
  interaction check, technique research and the build check are skipped and the run says so; 5 minutes later the command
  stops with exit code 124.
- A stage whose page crashes gets one more go, and a crash in the optional motion stage no longer ends the run (added after a full activetheory.net run died with "Target crashed"; inferred, the retry has not fired since).
- The `inputs:` line reports the pointer as verified when a recorded pointer tape follows it (it said "frozen" while the kit was following the pointer).
- The canvas to record is ranked by the part of it that is on screen (a taller canvas further down the page no longer wins
  over the first screen's), with canvases wholly off screen as the fallback.
- A hero video that was playing starts at the second it had reached in the kit's React page (a hold in the static preview was tried and removed: it showed a black frame).
- The scroll tape: extract records the page at scroll stops (a wheel step, then settled frames, eight stops and back to the
  top; native scroll or a virtual scroll that only answers the wheel) and the replay and the editable rebuild play the
  stop nearest to the live, eased scroll, with the uploads of skipped stops applied first and float uniforms and uploads
  blended between two stops when the frames line up. Verified on a purpose-written virtual-scroll scene (replay and rebuild
  forward, backward and between stops); the kit follows scroll-driven scenes that a straight-line fit of one uniform could not.
- The scroll signal: the page's own `scrollY` once it has moved by a real amount, else the sum of the wheel (a document a few
  pixels taller than the window used to read as native scrolling while the wheel drove a virtual scroll).
- Page map (`page-map.json` / `.md`): per scroll stop, the programs and draws, the change against the top, the sections and
  canvases in view, and where the scene changes.
- Evidence ledger (`evidence.json` / `.md`) and MCP `report` with `which: evidence`: every finding with its label, measurement,
  coverage (`complete`, `partial`, `not-exercised`), limits and next probe; unknowns link to findings; kit files carry sha-256;
  summary first, one finding or a slice on request. Absence is not concluded from partial coverage.
- Boot timeline: first canvas, first draw and program links from the recorder, so a reference taken while shaders were still
  linking is reported.
- The scripted interaction check runs on a fresh load of the site whenever a scroll tape was recorded (a story that plays forward
  does not always rewind, and the original's "rest" was then a later scene than the kit's), and its scroll part now has three
  depths (400, 1200 and 2000 px of wheel) so the tape is compared at more than the first stop.
- The page map finds canvases inside open shadow roots and sections that are direct children of `body`, `#root`, `#app` or `#__next`.
- A page with no WebGL gets its page map too (`page-map.json` / `.md`, found by scrolling a fresh load a screen at a time):
  the sections in view at each stop, how far the probe got, and an Unknown in the ledger saying which sections the kit does not
  contain. The map lists the innermost sections (a wrapper that holds other sections is not one).

### The whole page, and time-driven scenes

- `dea extract` follows the whole page: a fresh load, scene stable, then one stop per 0.8 screens (native scroll, or a wheel-only
  virtual scroll with its measured px per step), each stop settled so lazy content has loaded. Elements are merged into document
  coordinates and classed static, fixed (a header that stays in the window) or moving (keyframes by scroll); the kit has the page's
  height, the same elements at the same scroll positions, the background at each stop, and small canvases as pictures.
- The kit is scored at every scroll stop (`preview/page-stops.jpg`, `page-stops.json`, a "The whole page" section in `extract.md`);
  the ledger gets `page.whole` (Verified), `page.weak` (Unknown, the stops under 60%) and `input.phase`. `--own-assets` keeps the
  layout and uses placeholders for pictures.
- Canvases in closed shadow roots are found (the page hook records every `attachShadow`; igloo.inc keeps its canvas in one, which
  no query reaches). The page map, the canvas ranking and the layout read use it.
- A "scene stable" wait replaces the fixed wait before the fresh-load reference: a picture thumbnail, DOM changes and the network
  must be quiet; a scene still moving at the cap is reported as time-driven.
- Phase alignment for time-driven scenes: the fresh load waits until its picture is close to the reference picture; the result is
  recorded in `interaction.json` and the ledger, and an unaligned run is an Unknown.
- `dea stability <url> --runs N --mode both|aligned|fixed`: the interaction on N fresh loads of the original compared with the
  first, with a fixed wait and with phase alignment (`stability.json` / `stability.md`), the noise floor for interaction scores.
- When no first-screen reading beats the plain heading, the whole-page read can stand on its own if its first screen is no worse.
- A screenshot that fails once under heavy software WebGL is retried, then taken from the page's own surface.

### Round 10: the whole page for scroll-driven WebGL, a GPU check, DEA's own logins

- **The scroll tape covers the whole page.** It used to record eight stops down the first 3,000 px of a long page, so a scene that
  changes further down was never recorded. Now the first stops are close together (the first screens), and the rest of a native-scrolling
  page is spread over the stops that the stop count (40), the time (15 minutes), the run budget and the size budget (`--tape-mb`, default
  64 MB added to the recording) still allow, re-planned after every stop from where the page actually is; a stop is recorded until the scroll
  signal holds still, a long wheel input is given as a stream of notches (a site may limit what one event moves), and the page's wheel ratio
  is measured from the first stops. When a budget ends the tape before the end of the page, the recording says where and why (`ended`, in
  the page map and the report) instead of looking complete.
- **Smaller recordings.** The same bytes uploaded twice (a buffer re-sent every frame, a texture that did not change) are stored once, in the
  recorder and again when the capture is compacted; the capture cache key changed (a recording made by the older tape is not served).
- **`dea doctor`**: Node, the browser, WebGL (the renderer string and the browser's own GPU report), free disk space; says *hardware* or
  *software* (SwiftShader, llvmpipe, Windows' basic driver) and, for software, a plain warning with what to try.
- **`dea bench [url]`**: a small built-in scene (a full-window shader, many small draws, a texture upload, the animation-frame rate), and with a
  url the frame rate of that public page idle and while scrolled; writes `dea-bench.json` and `dea-bench.md`. Speed numbers only for a hardware
  GPU; software is labelled "software render, not a speed measure" and carries none. The file holds no host name, user name, path or login (tested).
  Windows runs both in CI in Edge.
- **`dea browser login|profiles|forget`** and `--profile <name>` on `dea session start` (`DEA_PROFILE` for the MCP hands tools): a browser
  profile that belongs to DEA, in `~/.dea/profiles`, which you sign in to by hand in a plain visible window with no remote-debugging port. DEA
  never opens a folder it did not make, refuses everyday browser profile folders, never attaches to a running browser, and never sees or types a
  password. In supervised mode every change on a session that uses a profile asks first. The risk is written in the README.
- **Loading screens**: the reference watch keeps waiting while the loader shows progress (a rising counter or a picture that keeps changing),
  up to seven minutes, and says so; a stuck loader is still reported, not copied.
- Design only, not built: a read-only mail connector for the Hub (`docs/hub.md`), because it cannot be tested honestly without recorded answers.

### Hub: free search and built-in connectors

- `dea search` and `dea read` (MCP tools `search`, `read`): free keyless sources (DuckDuckGo HTML, MDN, npm, GitHub repository
  search, Stack Overflow, Wikipedia, Hacker News, your own SearXNG); each result carries source, time, a verified/cached label and an
  evidence note; robots.txt is read, calls are spaced, private addresses are refused, blocked or rate-limited sources are reported
  as such and never worked around; answers are cached on disk.
- Built-in connectors in the Hub: `github` (read repos, issues, pulls, files; create issue, comment), `vercel` (list, static
  deploy), `filesystem` (one folder), `http` (one base address). Each needs a declared scope and takes its token from an
  environment variable you name.
- Every Hub call now follows the permission mode (restricted, supervised, delegated). Supervised asks before a change: in the
  terminal for `dea hub call`, through the AI app's own prompt (MCP elicitation) for the gateway; an app that cannot show the
  prompt gets no changes. Set `DEA_MODE=delegated` for the old behaviour inside the grants you gave.
- `dea hub audit` (`~/.dea/audit.jsonl`: what, where, when, mode for every change or refusal; a change that cannot be recorded
  is not made), `dea hub doctor [--live]`, `dea hub mode`, `dea hub connectors`, `dea hub add-connector`.
- History and audit lines hide secrets in free text and URL parameters as well as in argument names; tests prove tokens do not
  appear in results, errors, history, audit or config.

### Hub, phase 2

- `search`: when DuckDuckGo's HTML page is blocked, limited or empty, DuckDuckGo's lite page answers as a labelled fallback; the
  answer has `status` (`ok`, `partial`, `blocked`, `none`) and `problems` (each failed source and why); a time budget bounds the
  call; sources are still asked in DEA's fixed order.
- `read`: pages that scripts build are rendered in DEA's own headless browser (`render: auto|never|always`; private addresses
  refused; failure falls back to the served page with a warning); PDFs are read from their text layer (unpdf, MIT); RSS, Atom,
  sitemaps and gzipped sitemaps come back as lists; `method` says which; `timeoutMs` bounds the call.
- New `research` tool and `dea research`: search, read and extract in one call, passages ranked by plain code, with a trail of every
  step. The default MCP tool list is now 20 tools.
- Supervised mode, outside the AI: when the AI app cannot show the question, the change waits as an approval; `dea hub approve <id>`
  (needs a terminal), `dea hub deny`, `dea hub approvals`; one exact call, once, ten minutes. `pnpm demo:approval` walks it with a
  real stdio MCP client and is a test.
- `dea hub selftest [--live]`: offline checks of modes, approvals, scope, redaction and connectors; with `--live`, real read-only
  calls, and one read per token you put in `GITHUB_TOKEN`, `VERCEL_TOKEN` or `GITLAB_TOKEN`; an unset variable is skipped.
- `dea hub doctor` now says what works right now (browser render, PDF, each search source with `--live`, tokens set by name).
- `dea hub install --client <app>|generic`: prints the config to paste; `--write` merges it and keeps a backup under a name that is
  free (an earlier backup is never overwritten); a file that is not plain JSON is left untouched.
- New connector `gitlab` (read only; public projects need no token). Every Hub call has a time budget (60 s); a change that times
  out says its outcome is unknown.

### Act and connect

- Hands (`dea session`, MCP `browse` / `interact` / `submit`): a browser that stays open, with a policy file; submits
  always ask, logins and payments are never automated.
- `dea investigate --goal`: plans and runs the steps, with checkpoints and resume, and writes a proven report.
- DEA Hub: connect apps once and choose what each AI app may do with them; history and a kill switch.
- `dea-mcp`: 20 tools over stdio, or over Streamable HTTP with `dea serve --http` (127.0.0.1, bearer token).
- `dea mcp install --client claude|claude-code|cursor|vscode|windsurf|codex`.

### Build

- `dea-cli` and `dea-mcp` build with tsdown and run from `dist/` with plain Node 24; CI runs lint, typecheck, unit
  tests, a packed-tarball smoke test, a real-browser test on Ubuntu, and Windows with Microsoft Edge.
