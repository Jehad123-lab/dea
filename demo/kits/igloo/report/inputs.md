# Live inputs

What the rebuilt page runs on, read from https://www.igloo.inc/ (a --quick run): the pointer, the scroll, the
clock, the viewport and the live DOM rectangles, and every uniform that moved while DEA watched. Written by DEA; each
number says where it came from — **measured** on the site, **read** from a uniform name, or **glue** (DEA's own wiring).

- target: `react` · 2026-12-03T12:32:15.513Z
- scroll pane: native document scroll (the default)
- all five inputs are read in one place, `runtime/bus.ts`, which every kit ships byte for byte (three, react, next)

## Inputs the kit drives

| input | uniforms | source | evidence |
|---|---|---|---|
| pointer | ≈`uMousePos` | **read** from the name | the probe did not move it: its name says what it is (Inferred) |
| scroll | – | – | the page scroll in px, and the same in wheel px (× the measured ratio) for the recorded scroll tape |
| time | 0 clock uniforms | **measured** | `performance.now()` through the bus: a uniform whose value grew between the recorded frames |
| viewport | ≈`resolution` | **read** from the name | the probe did not move it: its name says what it is (Inferred) |
| DOM boxes | u_domXY / u_domWH on 0 quads | **measured** | no quad was matched to an element: the kit keeps the recorded rectangles |

_≈ marks an input read from a uniform's name (Inferred); unmarked rows were measured. 4 input components in all._

## Scroll

- no scroll tape was recorded for this run: the scroll uniforms follow the fitted line, and the scene does not change with the scroll stop by stop.
- **measured**: the probe read `unknown`, a 900 px page — no element moved while the wheel ran (7 element(s) read, 0 fixed): the scroll could not be read here
- the kit's pane: native (default) — the document scrolls itself, so the keyboard, anchors, find-in-page and the browser's momentum all work.

## DOM boxes (Ufx)

No quad in this recording is placed from a DOM rectangle (`u_domXY` / `u_domWH`, `u_ufxRect`), so there is no DOM twin to follow.

## Every uniform that moved

**measured, coarser**: the input probe did not run in this run (a --quick run without `--input-probe`; a full run always
takes it). The table is the live trace's own series, correlated with the pointer, scroll, viewport and clock samples it
recorded beside them. The best |r| is there for every uniform that moved, including those under 0.9.

| program | uniform | moved by | best \|r\| | against | easing | in the kit |
|---|---|---|---|---|---|---|
| ShaderMaterial with tMap, tBlocks, uColor, uColor2 | `uShow` | 0.554 | 0.999 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `uProgress` | 0.06 | 0.997 | time | 1 | clock |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `uProgress2` | 0.051 | 0.997 | time | 1 | clock |
| ShaderMaterial with uProgress, uProgress2, uColor1, uColor2 | `uProgress` | 0.06 | 0.997 | time | 1 | clock |
| ShaderMaterial with uProgress, uProgress2, uColor1, uColor2 | `uProgress2` | 0.051 | 0.997 | time | 1 | clock |
| ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise | `uProgress` | 0.06 | 0.997 | time | 1 | clock |
| ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise | `uProgress2` | 0.051 | 0.997 | time | 1 | clock |
| LineBasicMaterial with uProgress, uAlpha | `uProgress` | 0.997 | 0.994 | time | 1 | clock |
| ShaderMaterial with tNoise, tNumbers, uProgress, uAlpha | `uProgress` | 0.956 | 0.991 | time | 1 | clock |
| LineBasicMaterial with uProgress, uAlpha, uScrollAlpha, uIntroMaterialize | `uAlpha` | 0.001 | 0.990 | time | 1 | no |
| ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise | `uMousePos` | 1.976 | 0.988 | time | 1 | clock |
| ShaderMaterial with tDiffuse, tLUT, uLUTSize, uLUTIntensity | `uGradientAlpha` | 0.003 | 0.987 | time | 1 | clock |
| ShaderMaterial with tDiffuse, tLUT, uLUTSize, uLUTIntensity | `uGradientAlpha` | 0.816 | 0.982 | time | 0.05 | no |
| ShaderMaterial with uCount, tTexture1, tTexture2, uMousePos | `uAlpha` | 0.084 | 0.976 | time | 1 | no |
| ShaderMaterial with uProgress, uProgress2, uColor1, uColor2 | `uAlpha` | 1 | 0.971 | time | 0.05 | no |
| LineBasicMaterial with uProgress, uAlpha, uScrollAlpha, uIntroMaterialize | `uAlpha` | 0.942 | 0.971 | time | 0.05 | no |
| ShaderMaterial with tWind, uAlpha | `uAlpha` | 0 | 0.965 | time | 1 | no |
| LineBasicMaterial with uProgress, uAlpha | `uAlpha` | 0.001 | 0.964 | time | 1 | no |
| ShaderMaterial with uProgress, uProgress2, uColor1, uColor2 | `modelViewMatrix` | 0.339 | 0.961 | time | 1 | no |
| ShaderMaterial with tOptions, tMap, tMapExploded, tTriangles | `modelViewMatrix` | 0.026 | 0.959 | time | 1 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `modelViewMatrix` | 0.185 | 0.959 | time | 1 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `modelViewMatrix` | 0.04 | 0.959 | time | 1 | no |
| ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise | `modelViewMatrix` | 0.026 | 0.959 | time | 1 | no |
| ShaderMaterial with uCount, tTexture1, tTexture2, uMousePos | `modelViewMatrix` | 0.026 | 0.959 | time | 1 | no |
| LineBasicMaterial | `modelViewMatrix` | 0.026 | 0.959 | time | 1 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `viewMatrix` | 0.026 | 0.959 | time | 1 | no |
| LineBasicMaterial with uProgress, uAlpha, uScrollAlpha, uIntroMaterialize | `uIntroMaterialize` | 1 | 0.958 | time | 1 | no |
| ShaderMaterial with tWind, uAlpha | `modelViewMatrix` | 0.021 | 0.958 | time | 1 | no |
| LineBasicMaterial with uProgress, uAlpha, uScrollAlpha, uIntroMaterialize | `modelViewMatrix` | 0.026 | 0.958 | time | 1 | no |
| ShaderMaterial with uSize, uColor | `modelViewMatrix` | 0.026 | 0.958 | time | 1 | no |
| ShaderMaterial with uSize, tNums, uColor | `viewMatrix` | 0.026 | 0.958 | time | 1 | no |
| ShaderMaterial with uColor1, uColor2, uIntroColor, uProgress | `modelViewMatrix` | 0.027 | 0.957 | time | 1 | no |
| EffectMaterial | `e0Intensity` | 0.388 | 0.952 | time | 0.05 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `uShow1` | 0.818 | 0.948 | time | 0.5 | no |
| ShaderMaterial with tOptions, tMap, tMapExploded, tTriangles | `uIntroMaterialize` | 1 | 0.945 | time | 0.05 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `uShow2` | 0.489 | 0.945 | time | 0.2 | no |
| ShaderMaterial with uColor1, uColor2, uIntroColor, uProgress | `uProgress` | 0.963 | 0.938 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `uProgress` | 0.689 | 0.936 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, uColor1, uColor2 | `uProgress` | 0.689 | 0.936 | time | 0.05 | no |
| ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise | `uProgress` | 0.689 | 0.936 | time | 0.05 | no |
| LineBasicMaterial with uProgress, uAlpha | `modelViewMatrix` | 0.015 | 0.932 | time | 1 | no |
| ShaderMaterial with tScene, uIntro, uColor | `uIntro` | 1 | 0.913 | time | 0.5 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `uProgress2` | 0.728 | 0.895 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, uColor1, uColor2 | `uProgress2` | 0.728 | 0.895 | time | 0.05 | no |
| ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise | `uProgress2` | 0.728 | 0.895 | time | 0.05 | no |
| ShaderMaterial with tWind, uAlpha | `uAlpha` | 0.787 | 0.878 | time | 0.05 | no |
| LineBasicMaterial with uProgress, uAlpha | `uAlpha` | 0.29 | 0.867 | time | 0.05 | no |
| ShaderMaterial with uCount, tTexture1, tTexture2, uMousePos | `uAlpha` | 0.41 | 0.857 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `modelViewMatrix` | 0.099 | 0.837 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, uColor1, uColor2 | `modelMatrix` | 1.707 | 0.478 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, uColor1, uColor2 | `modelViewMatrix` | 3.239 | 0.475 | time | 0.05 | no |
| ShaderMaterial with tNoise, tNumbers, uProgress, uAlpha | `modelViewMatrix` | 0.293 | 0.399 | time | 1 | no |
| ShaderMaterial with tOptions, tMap, tMapExploded, tTriangles | `modelViewMatrix` | 0.293 | 0.387 | time | 1 | no |
| ShaderMaterial with uColor1, uColor2, uIntroColor, uProgress | `modelViewMatrix` | 0.335 | 0.372 | time | 1 | no |
| ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise | `modelViewMatrix` | 0.293 | 0.364 | time | 1 | no |
| ShaderMaterial with uCount, tTexture1, tTexture2, uMousePos | `modelViewMatrix` | 0.293 | 0.364 | time | 1 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `viewMatrix` | 0.293 | 0.364 | time | 1 | no |
| LineBasicMaterial with uProgress, uAlpha | `modelViewMatrix` | 0.293 | 0.364 | time | 1 | no |
| LineBasicMaterial with uProgress, uAlpha, uScrollAlpha, uIntroMaterialize | `modelViewMatrix` | 0.293 | 0.364 | time | 1 | no |
| ShaderMaterial with uSize, uColor | `modelViewMatrix` | 0.293 | 0.364 | time | 1 | no |
| ShaderMaterial with uSize, tNums, uColor | `viewMatrix` | 0.293 | 0.364 | time | 1 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `uColor` | 0.955 | 0.358 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `modelMatrix` | 0.215 | 0.325 | time | 0.5 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `modelMatrix` | 0.203 | 0.306 | time | 1 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `modelMatrix` | 2.4 | 0.268 | time | 1 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `uColor` | 0.955 | 0.267 | time | 0.05 | no |
| ShaderMaterial with uShow1, uShow2, tMap, uColor | `modelMatrix` | 2.4 | 0.161 | time | 0.05 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `modelMatrix` | 0.9 | 0.157 | time | 0.5 | no |
| ShaderMaterial with tScene1, tScene2, tScroll, tBlue | `uBlueOffset` | 9.235 | 0.119 | time | 1 | no |
| ShaderMaterial with uProgress, uProgress2, tNoise, tMap | `modelViewMatrix` | 0.439 | 0.076 | time | 1 | no |
| ShaderMaterial with tWind, uAlpha | `modelViewMatrix` | 0.181 | 0.048 | time | 1 | no |
| ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise | `uMousePos` | 4.86 | 0.046 | time | 1 | **yes** |

## How the kit reads them

- `runtime/bus.ts` is the one place: `getBus().read()` returns `{ ms, time, dt, frame, pointer, scroll, viewport, dom }`, `getBus().subscribe(fn)` runs `fn` once a frame, and `getBus().box(key, selector)` registers a live DOM rectangle.
- `components/ScrollPane.tsx` publishes the scroll (a native page needs nothing: the bus reads `window.scrollY`), `components/MotionSection.tsx` reads it for its keyframes, `components/UfxOverlay.tsx` draws each quad on its element's live rectangle.
- `rebuild/rebuild.js` (the editable rebuild) reads the same bus through `window.__deaBus`: the pointer, the scroll, the viewport and the clock, and writes `u_domXY` / `u_domWH` from each element's rectangle every frame it draws.
