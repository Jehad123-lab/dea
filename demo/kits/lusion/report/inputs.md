# Live inputs

What the rebuilt page runs on, read from https://lusion.co (a --quick run): the pointer, the scroll, the
clock, the viewport and the live DOM rectangles, and every uniform that moved while DEA watched. Written by DEA; each
number says where it came from — **measured** on the site, **read** from a uniform name, or **glue** (DEA's own wiring).

- target: `react` · 2026-12-03T14:24:15.250Z
- scroll pane: native document scroll (the default)
- all five inputs are read in one place, `runtime/bus.ts`, which every kit ships byte for byte (three, react, next)

## Inputs the kit drives

| input | uniforms | source | evidence |
|---|---|---|---|
| pointer | – | – | the pointer across the viewport, 0..1 from the left and the top |
| scroll | – | – | the page scroll in px, and the same in wheel px (× the measured ratio) for the recorded scroll tape |
| time | 0 clock uniforms | **measured** | `performance.now()` through the bus: a uniform whose value grew between the recorded frames |
| viewport | ≈`u_viewportResolution` | **read** from the name | the probe did not move it: its name says what it is (Inferred) |
| DOM boxes | u_domXY / u_domWH on 1 quad | **measured** | each recorded rectangle matched an element at the recorded moment (see below) |

_≈ marks an input read from a uniform's name (Inferred); unmarked rows were measured. 2 input components in all._

## Scroll

- no scroll tape was recorded for this run: the scroll uniforms follow the fitted line, and the scene does not change with the scroll stop by stop.
- **measured**: the probe read `wheel`, 127.18 px of page per px of wheel, a 900 px page — 127.18 px of page per px of wheel
- the kit's pane: native (default) — the document scrolls itself, so the keyboard, anchors, find-in-page and the browser's momentum all work.

## DOM boxes (Ufx)

**measured**: 1 recorded rectangle, 1 matched to an element on the page at the recorded moment.

| element | selector | recorded rectangle (left, top, w × h) | IoU | runtime |
|---|---|---|---|---|
| `div#home-hero-visual-container` | `#home-hero-visual-container` | 72, 199, 1296, 651 | 1.00 | live: `getBoundingClientRect()` through the bus, on scroll and on resize |

IoU is intersection over union of the recorded rectangle and the element's own at the recorded moment; 1 is the same box.

## Every uniform that moved

**measured, coarser**: the input probe did not run in this run (a --quick run without `--input-probe`; a full run always
takes it). The table is the live trace's own series, correlated with the pointer, scroll, viewport and clock samples it
recorded beside them. The best |r| is there for every uniform that moved, including those under 0.9.

| program | uniform | moved by | best \|r\| | against | easing | in the kit |
|---|---|---|---|---|---|---|
| ShaderMaterial | `u_mixRatio` | 0.009 | 0.995 | time | 0.2 | no |
| ShaderMaterial | `u_showRatio` | 0.004 | 0.995 | time | 0.2 | no |
| ShaderMaterial | `u_selfRotation` | 0.363 | 0.960 | time | 0.05 | no |
| ShaderMaterial | `modelViewMatrix` | 1.785 | 0.773 | time | 1 | no |
| ShaderMaterial | `modelViewMatrix` | 1.09 | 0.755 | time | 1 | no |
| ShaderMaterial | `normalMatrix` | 1.09 | 0.755 | time | 1 | no |
| ShaderMaterial | `modelMatrix` | 1.09 | 0.755 | time | 1 | no |
| ShaderMaterial | `projectionMatrix` | 7.042 | 0.753 | time | 1 | no |
| RawShaderMaterial | `u_drawFrom` | 216 | 0.716 | time | 0.05 | no |
| RawShaderMaterial | `u_drawTo` | 216 | 0.712 | time | 0.05 | no |
| ShaderMaterial | `modelViewMatrix` | 1.452 | 0.626 | time | 0.05 | no |
| ShaderMaterial | `normalMatrix` | 1.452 | 0.626 | time | 0.05 | no |
| ShaderMaterial | `modelMatrix` | 1.452 | 0.626 | time | 0.05 | no |
| ShaderMaterial | `u_color` | 0.318 | 0.555 | time | 1 | no |
| RawShaderMaterial | `u_delta` | 0.009 | 0.525 | time | 1 | no |
| ShaderMaterial | `u_nearPositionRadiusList` | 4.718 | 0.504 | time | 0.05 | no |
| ShaderMaterial | `u_nearTransparencyLumaList` | 1 | 0.472 | time | 1 | no |
| ShaderMaterial | `u_color` | 0.976 | 0.361 | time | 0.05 | no |
| ShaderMaterial | `u_selfRotation` | 1.17 | 0.357 | time | 0.05 | no |
| ShaderMaterial | `u_nearColorList` | 0.976 | 0.248 | time | 1 | no |
| ShaderMaterial | `u_nearRotationList` | 1.072 | 0.246 | time | 0.2 | no |
| ShaderMaterial | `modelViewMatrix` | 0.866 | 0.213 | time | 0.05 | no |
| ShaderMaterial | `u_nearRotationList` | 1.43 | 0.171 | time | 0.05 | no |
| ShaderMaterial | `u_nearPositionRadiusList` | 10.135 | 0.143 | time | 0.05 | no |
| RawShaderMaterial | `u_vel` | 10.944 | 0.132 | time | 0.2 | no |
| ShaderMaterial | `u_selfPositionRadius` | 5.324 | 0.132 | time | 1 | no |
| ShaderMaterial | `u_selfPositionRadius` | 9.674 | 0.093 | time | 1 | no |
| ShaderMaterial | `u_nearColorList` | 0.976 | 0.085 | time | 0.05 | no |
| ShaderMaterial | `u_roughness` | 0.7 | 0.061 | time | 0.05 | no |
| ShaderMaterial | `u_blueNoiseCoordOffset` | 0.931 | 0.023 | time | 1 | no |
| RawShaderMaterial | `u_blueNoiseCoordOffset` | 0.931 | 0.023 | time | 1 | no |
| ShaderMaterial | `u_nearTransparencyLumaList` | 1 | 0.002 | time | 0.2 | no |

## How the kit reads them

- `runtime/bus.ts` is the one place: `getBus().read()` returns `{ ms, time, dt, frame, pointer, scroll, viewport, dom }`, `getBus().subscribe(fn)` runs `fn` once a frame, and `getBus().box(key, selector)` registers a live DOM rectangle.
- `components/ScrollPane.tsx` publishes the scroll (a native page needs nothing: the bus reads `window.scrollY`), `components/MotionSection.tsx` reads it for its keyframes, `components/UfxOverlay.tsx` draws each quad on its element's live rectangle.
- `rebuild/rebuild.js` (the editable rebuild) reads the same bus through `window.__deaBus`: the pointer, the scroll, the viewport and the clock, and writes `u_domXY` / `u_domWH` from each element's rectangle every frame it draws.
