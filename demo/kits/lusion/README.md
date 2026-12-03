# Extracted from https://lusion.co (react)

> **QUICK MODE: a rough result.** Two recorded frames, no motion decode, a short live trace (10 s of watching by default, `--trace-ms` for longer), no parameter sweep, no research, no build check. Run without `--quick` for the full extract and its scores.

Made by DEA from what the site actually rendered. ✔ Verified = read from the live page. ≈ Inferred = DEA filled a gap.

> **Provenance.** Source: https://lusion.co · extracted 2026-12-03 with DEA.
> The shaders, code, fonts, textures and models came from that site and belong to their owners: study them, and swap in your own before you ship anything public.

## Run it

```bash
npm install
npm run dev
```

## What is here

- ✔ `tokens/tokens.css` (CSS variables), `tokens/tailwind.preset.js`, `tokens/tokens.json` (W3C design tokens): colours, fonts, type sizes, durations and easing curves read from the rendered page.
- No GSAP motion was alive on the page; `motion/keyframes.css` has the CSS motion.
- ✔ `motion/keyframes.css`: the `@keyframes` the site ships and its transition styles as classes.
- ✔ `kit/stack.json` + `report/stack.md`: what the site is built with (framework, engine and version), read after the recording from its own scripts and runtime markers, with each signal labelled ✔ Verified or ≈ Inferred, and the kit shell it calls for.
- ≈ The first screen’s page is DEA’s own markup: absolute boxes and text where the site’s elements sat, keyed by their DOM path (`data-dea-k`). The site’s live WebGL input (pointer, scroll, viewport) is wired.
- ✔ CSS `:hover`: 4 element(s) answer the pointer (0 measured with a real pointer): outline-color, outline-style, transform · Go to home page / LET'S TALK — read from the site’s own stylesheet rules (`declared`) and, where a real pointer was moved over the element, from the computed style before and after (`measured`), and written as `[data-dea-k="…"]:hover` rules under `@media (hover: hover) and (pointer: fine)` in `index.html` / `Hero.jsx` / `app/globals.css`. Only the properties a hover state changes are carried; `:active`, `:focus`, clicks, menus and route changes are not.
- ✔ `shaders/ShaderMaterial.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_time, u_sss, u_sssColor. ✔ 13 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds).
- ✔ `shaders/ShaderMaterial2.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_time, u_sss, u_sssColor. ≈ u_blurredTextures come from another render pass on the site: wire your own render target. ✔ 13 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds).
- ✔ `shaders/ShaderMaterial3.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_time, u_sss, u_sssColor. ≈ u_sceneTexture come from another render pass on the site: wire your own render target. ✔ 13 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds).
- ✔ `shaders/ShaderMaterial4.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_position, u_quaternion, u_scale, u_domPivot, u_domPadding, u_colorBg. ✔ 5 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds); ≈ guess: u_resolution ← the viewport size.
- ✔ `shaders/ShaderMaterial5.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_colorPaint, u_activeRatio. ✔ 8 value(s) from the live trace. Drivers: ≈ u_aspect ← the viewport aspect; ≈ guess: u_resolution ← the viewport size.
- ✔ `shaders/BlackTunnelMaterial.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_time, u_loopLinearBlend, u_sunFactor, u_sunPosition, u_ambientColor, u_sunFadeColor. ✔ 1 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds).
- ✔ `shaders/BlackTunnelMaterial2.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_time, u_loopLinearBlend, u_sunFactor, u_sunPosition, u_ambientColor, u_sunFadeColor. ✔ 1 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds).
- ✔ `shaders/BlackTunnelMaterial3.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_time, u_loopLinearBlend, u_sunFactor, u_sunPosition, u_ambientColor, u_sunFadeColor. ✔ 1 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds).
- ✔ `shaders/ShaderMaterial6.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_position, u_quaternion, u_scale, u_domXYFrom, u_domWHFrom, u_domPivot. ✔ 6 value(s) from the live trace. Drivers: ≈ guess: u_resolution ← the viewport size; ≈ guess: u_time ← a clock: +1 per second (seconds); ≈ guess: u_aspectScale ← the viewport aspect.
- ✔ `shaders/WhiteTunnelMaterial.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_time, u_loopLinearBlend, u_frameOutRatio, u_faceLedLight, u_cardPosition, u_sunPosition. ✔ 1 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds).
- ✔ `shaders/WhiteTunnelMaterial2.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (≈ plane stand-in geometry). ≈ Starting values guessed for u_time, u_loopLinearBlend, u_frameOutRatio, u_faceLedLight, u_cardPosition, u_sunPosition. ✔ 1 value(s) from the live trace. Drivers: ≈ guess: u_time ← a clock: +1 per second (seconds).
- ✔ `shaders/RawShaderMaterial.js`: the exact GLSL the site compiled, as a three.js RawShaderMaterial (full-screen quad). ≈ Starting values guessed for u_aspect. ✔ 5 value(s) from the live trace. Drivers: ≈ u_viewportResolution ← the viewport size; ≈ u_aspect ← the viewport aspect.
- ≈ Placeholders of the same size (your own images go here): `public/textures/1-t68.png`, `public/textures/2-LDR_RGB1_0.png`

## The site's own frames: (a) capture replay and (b) editable rebuild

Two different things, scored separately. **(a) Capture replay**: the recorded calls played back. It is the ground truth for the score, not code to build on. **(b) Editable rebuild**: the same render graph turned into a three.js project (materials, geometry, cameras, render targets, passes) that you can change; it still reads the recorded vertex and texture bytes where `rebuild.md` says so.

| | canvas | page | in the kit |
|---|---|---|---|
| (a) capture replay | 99.6% | 99.9% | no (--own-assets): scored, then removed |
| (b) editable rebuild (99.3% against (a)) | 98.9% | 99.7% | `rebuild/rebuild.js` + `public/rebuild/` (what the project runs) |

- ✔ (b) `public/rebuild/pipeline.json`: 162 draws in the site's order as 14 RawShaderMaterials (GLSL in `public/rebuild/shaders/`), 4 camera(s), 18 render targets, 0 raw WebGL step(s). three.js reproduces the site's matrices from the camera and model matrix on 92 draw(s).
- recorded in (b): 0.0 MB of vertex/index buffers and 2.9 MB of texture pixels and simulation start state; --own-assets: images are coarse colour grids and large meshes are stand-ins, 92 mesh(es) are stand-ins (92 coarse shapes, 0 boxes); their bytes are not in the kit. See `rebuild.md`.
- timeline: none, the kit holds the recorded frame (trace 40.2 s); left out: u_vel, u_blueNoiseCoordOffset on 6 programs (try --trace-ms 180000)
- matrix time tape: 51 channel(s) (0 measured, 51 captured) play 0 s past the recorded moment; left out: modelMatrix (the trace's samples jump between matrices)
- per-draw time tape: none: uniforms a site sets once per draw are held at the scored frame (no recorded draw came near a measured value: u_delta, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, u_nearColorList, u_nearTransparencyLumaList, u_color)
- ✔ `report/motion.md` + `kit/motion.json`: every uniform, matrix and channel the kit moves or **holds**, by name and with its source (captured / measured / decoded / glue), so nothing pinned is hidden.

✔ DEA recorded 2 consecutive frames of the site's WebGL right before the reference screenshot: every call with its arguments, and every buffer, texture, shader program and render target as it was when the frames began (read back from the GPU). 3.4 MB in `public/replay/`.

- ✔ `replay/replay.js` runs exactly those calls with the site's own GLSL, geometry and textures: 76 passes, 162 draws, 14 programs. Passes seen (≈ roles read from the facts): simulation step (feedback: reads its previous result), downsample, full-screen pass, meshes, SMAA anti-aliasing.
- ✔ `render-graph.md`: every pass in order, its target, programs, draws, the textures it reads, blend and depth.
- ≈ Clock uniforms (a value named like time that grew between the frames) advance with real time; everything else replays as recorded, frame after frame. `replay.setUniform(program, name, value)` overrides a value, `replay.setPassEnabled(i, false)` switches a pass off.
- (a) alone: canvas 99.6%, page 99.9%. The project does not run it: it is the reference.
- ✔ `public/scene/scene.glb` + `scene/scene.js`: 26 mesh(es) read back from the GPU buffers with their model matrices and the camera (from the view and projection uniforms); see `scene/scene.md`. Rendered with a plain material it scores canvas 18.1%: the placement is the site's, the look is in the replay.
- ≈ --own-assets: 3 uploaded texture(s) in the replay are an 32×32 grid of their own average colours at the same size (tones, no detail); 1 lookup table(s) (colour LUTs, ramps, tiny data textures: the site's code tables, not artwork) are kept as recorded; render targets and geometry are the frames' own.

## How close the rebuild is

DEA rendered `preview/index.html` and compared it with the original first screen after its intro (`preview/original.png` vs `preview/final.png`, side by side in `preview/side-by-side.png`). The score is 0.3 colour + 0.35 brightness layout + 0.35 edges, at 96×60.

- Start: 19.6% similar
- After DEA's own analysis (palette, screen colour, each shader, opacity): 99.7%
- After research and retry: 99.7% (already 99.7% similar (target 92%))
- Final parts: colour 99.5%, brightness layout 99.9%, edges 99.7%
- **Canvas only** (the WebGL picture alone, the site's text hidden; 0.6 × SSIM at three scales + 0.2 × edges + 0.2 × tones): 14.3% at the start → 98.9%; canvas 98.9% (SSIM 98.8%, edges 99.6%, tones 98.7%, 6% hidden under text)
- Kept parameters: background #ffffff, text #000000, font Aeonik, size 50, program __rebuild, opacity 1
- Page environment: DEA answered 8 CPU cores and 8 GB (navigator.hardwareConcurrency, deviceMemory); the page lost 1 WebGL context(s) (first at 172 s, 1440x900 canvas).

The page score compares colour layout, not text or motion: a high score means the first screen reads the same, not that the code is identical. The canvas score looks only at the 3D picture, so text and colour cannot carry it: read it to judge the effect itself.

## Techniques behind it

Recognised in the decoded pipeline (✔ the evidence), with free sources to learn each one (links only; nothing copied):

- **SMAA anti-aliasing**: ✔ SMAA materials in the frame
- **Blue-noise dithering**: ✔ a blue-noise texture sampled with gl_FragCoord

## Gap → path to result

What DEA could not fully decode yet, what it knows anyway, its best reconstruction (Inferred), and the next probe that would close the gap.

### G1. 99 uniform starting value(s) are guesses

**Known**

- ✔ 68 uniform values were read from the live trace.
- ≈ Guessed: ShaderMaterial.u_time, ShaderMaterial.u_sss, ShaderMaterial.u_sssColor, ShaderMaterial2.u_time, ShaderMaterial2.u_sss, ShaderMaterial2.u_sssColor, ShaderMaterial3.u_time, ShaderMaterial3.u_sss, ShaderMaterial3.u_sssColor, ShaderMaterial4.u_position …

**Missing:** The trace never saw these set (they belong to programs that did not draw while DEA watched, or are set once before the trace hook).

**Next probe**

- `dea trace https://lusion.co --ms 30000`: watch longer and scroll the whole page so every program draws
- `dea trace https://lusion.co --break uniform:u_time`: pause where one is set and read the caller variables

### G2. Samplers fed by other passes

**Known**

- ✔ ShaderMaterial2.u_blurredTextures, ShaderMaterial3.u_sceneTexture read textures the site draws at runtime.

**Missing:** Which pass writes each one is wired by order in pipeline.js (Inferred), not read from the code.

**Best reconstruction now (Inferred):** pipeline.js connects each pass to the targets it read in the recorded frame.

**Next probe**

- `dea assets https://lusion.co`: see which program drew into which target, and the call that created each target

### G3. No live GSAP timelines were captured

**Known**

- ✔ CSS @keyframes and transitions are in motion/keyframes.css.

**Missing:** Either the site animates without GSAP, or its intro tweens had finished before DEA read the GSAP instance.

**Next probe**

- `dea motion https://lusion.co`: record motion from the first frame and fit curves
- `dea code https://lusion.co`: read the gsap.to/timeline calls in the code itself


## Where it came from

- design run: 20261203-002246-lusion-co-ff342267
- motion run: skipped (quick mode)
- reused from the cache (not observed again in this run): reference + capture (2026-12-03T04:23:53.341Z), design (2026-12-03T00:25:50.052Z), assets (2026-12-03T00:20:35.590Z), trace (2026-12-03T00:21:25.197Z)
- assets run: 20261203-001852-lusion-co-56f4f24f
- live trace run: 20261203-002035-lusion-co-424fb325

