# Live inputs

What the rebuilt page runs on, read from https://lusion.co (a --quick run): the pointer, the scroll, the
clock, the viewport and the live DOM rectangles, and every uniform that moved while DEA watched. Written by DEA; each
number says where it came from — **measured** on the site, **read** from a uniform name, or **glue** (DEA's own wiring).

- target: `react` · 2026-12-03T12:25:14.534Z
- scroll pane: native document scroll (the default)
- all five inputs are read in one place, `runtime/bus.ts`, which every kit ships byte for byte (three, react, next)

## Inputs the kit drives

| input | uniforms | source | evidence |
|---|---|---|---|
| pointer | `modelViewMatrix#6`, `modelViewMatrix#13`, `modelViewMatrix#14`, `modelViewMatrix#16`, `modelViewMatrix#22`, `modelViewMatrix#38`, `normalMatrix#38`, `modelMatrix#38` | **measured** | 215 uniform components followed it at |r| ≥ 0.9, eased per frame |
| scroll | – | – | the page scroll in px, and the same in wheel px (× the measured ratio) for the recorded scroll tape |
| time | 0 clock uniforms | **measured** | `performance.now()` through the bus: a uniform whose value grew between the recorded frames |
| viewport | `u_delta`, `u_blurredTextureSizes[0]`, `u_paintTexelSize`, `u_clipScale`, `u_clipOffset`, `u_viewportResolution`, `u_domXY`, `u_domWH` | **measured** | 26 uniform components followed it at |r| ≥ 0.9 |
| DOM boxes | u_domXY / u_domWH on 1 quad | **measured** | each recorded rectangle matched an element at the recorded moment (see below) |

_≈ marks an input read from a uniform's name (Inferred); unmarked rows were measured. 241 input components in all._

## Scroll

- no scroll tape was recorded for this run: the scroll uniforms follow the fitted line, and the scene does not change with the scroll stop by stop.
- **measured**: the probe read `wheel`, 0.168 px of page per px of wheel, a 900 px page — 0.168 px of page per px of wheel
- the kit's pane: native (default) — the document scrolls itself, so the keyboard, anchors, find-in-page and the browser's momentum all work.

## DOM boxes (Ufx)

**measured**: 1 recorded rectangle, 1 matched to an element on the page at the recorded moment.

| element | selector | recorded rectangle (left, top, w × h) | IoU | runtime |
|---|---|---|---|---|
| `div#home-hero-visual-container` | `#home-hero-visual-container` | 72, 198, 1296, 651 | 1.00 | live: `getBoundingClientRect()` through the bus, on scroll and on resize |

IoU is intersection over union of the recorded rectangle and the element's own at the recorded moment; 1 is the same box.

## Every uniform that moved

**measured**: the input probe moved the pointer, scrolled and resized the page for 82 animation frames
(pointer ✔, scroll ✔, resize ✔).

- the page drew in **4605 ms a frame** at 1440x900, so the pointer swept in a 720x450 window (a pointer position is a share of the window, so the fit is the same one); the sweep was sent from inside the page, one step per animation frame.
Every uniform that moved is listed, including the ones under the |r| ≥ 0.9 bar, with the best |r| any easing reached.

| program | uniform | component | moved by | best \|r\| | against | easing | in the kit |
|---|---|---|---|---|---|---|---|
| 14 | `u_drawTo` | 1 | 84.624444 | 0.946 | pointer y | 0.5 | **pointer** |
| 14 | `u_drawFrom` | 1 | 84.624444 | 0.936 | pointer y | 0.3 | **pointer** |
| 13 | `u_delta` | 1 | 0.026786 | 0.931 | viewport width | 1 | **viewport** |
| 99 | `u_blurredTextureSizes[0]` | 0 | 360 | 0.931 | viewport width | 1 | **viewport** |
| 99 | `u_blurredTextureSizes[0]` | 1 | 225 | 0.931 | viewport width | 1 | **viewport** |
| 99 | `u_blurredTextureSizes[0]` | 2 | 180 | 0.931 | viewport width | 1 | **viewport** |
| 99 | `u_blurredTextureSizes[0]` | 3 | 113 | 0.931 | viewport width | 1 | **viewport** |
| 14 | `u_paintTexelSize` | 0 | 0.002778 | 0.931 | viewport width | 1 | **viewport** |
| 14 | `u_paintTexelSize` | 1 | 0.004484 | 0.931 | viewport width | 1 | **viewport** |
| 82 | `u_clipScale` | 0 | 0.031944 | 0.931 | viewport width | 1 | **viewport** |
| 82 | `u_clipScale` | 1 | 0.420347 | 0.931 | viewport width | 1 | **viewport** |
| 82 | `u_clipOffset` | 0 | 0.000694 | 0.931 | viewport width | 1 | **viewport** |
| 82 | `u_clipOffset` | 1 | 0.101285 | 0.931 | viewport width | 1 | **viewport** |
| 101 | `u_viewportResolution` | 0 | 720 | 0.931 | viewport width | 1 | **viewport** |
| 101 | `u_viewportResolution` | 1 | 450 | 0.931 | viewport width | 1 | **viewport** |
| 101 | `u_domXY` | 0 | 47 | 0.931 | viewport width | 1 | **viewport** |
| 101 | `u_domXY` | 1 | 40.765625 | 0.931 | viewport width | 1 | **viewport** |
| 101 | `u_domWH` | 0 | 626 | 0.931 | viewport width | 1 | **viewport** |
| 101 | `u_domWH` | 1 | 515.765625 | 0.931 | viewport width | 1 | **viewport** |
| 101 | `u_globalRadius` | 0 | 10 | 0.931 | viewport width | 1 | **viewport** |
| 103 | `u_screenPaintTexelSize` | 0 | 0.002778 | 0.931 | viewport width | 1 | **viewport** |
| 103 | `u_screenPaintTexelSize` | 1 | 0.004484 | 0.931 | viewport width | 1 | **viewport** |
| 107 | `u_texelSize` | 0 | 0.000694 | 0.931 | viewport width | 1 | **viewport** |
| 107 | `u_texelSize` | 1 | 0.001111 | 0.931 | viewport width | 1 | **viewport** |
| 109 | `u_texelSize` | 0 | 0.000694 | 0.931 | viewport width | 1 | **viewport** |
| 109 | `u_texelSize` | 1 | 0.001111 | 0.931 | viewport width | 1 | **viewport** |
| 112 | `u_texelSize` | 0 | 0.000694 | 0.931 | viewport width | 1 | **viewport** |
| 112 | `u_texelSize` | 1 | 0.001111 | 0.931 | viewport width | 1 | **viewport** |
| 14 | `u_vel` | 1 | 3.377407 | 0.876 | pointer-velocity y | 0.07 | no |
| 90 | `u_color` | 0 | 0.317647 | 0.842 | pointer x | 0.5 | no |
| 90 | `u_color` | 1 | 0.282353 | 0.842 | pointer x | 0.5 | no |
| 90 | `u_color` | 2 | 0.058824 | 0.842 | pointer x | 0.5 | no |
| 99 | `u_color` | 0 | 0.317647 | 0.842 | pointer x | 0.5 | no |
| 99 | `u_color` | 1 | 0.282353 | 0.842 | pointer x | 0.5 | no |
| 99 | `u_color` | 2 | 0.058824 | 0.842 | pointer x | 0.5 | no |
| 90 | `u_selfRotation` | 2 | 0.82027 | 0.833 | pointer x | 0.5 | no |
| 99 | `u_selfRotation` | 2 | 0.82027 | 0.833 | pointer x | 0.5 | no |
| 90 | `u_selfPositionRadius` | 0 | 5.265852 | 0.828 | pointer x | 0.5 | no |
| 99 | `u_selfPositionRadius` | 0 | 5.265852 | 0.828 | pointer x | 0.5 | no |
| 90 | `u_selfRotation` | 1 | 1.539215 | 0.804 | pointer x | 0.5 | no |
| 99 | `u_selfRotation` | 1 | 1.539215 | 0.804 | pointer x | 0.5 | no |
| 14 | `u_drawTo` | 0 | 108 | 0.767 | pointer-velocity x | 0.3 | no |
| 90 | `u_nearPositionRadiusList[0]` | 0 | 6.066268 | 0.720 | pointer x | 0.5 | no |
| 99 | `u_nearPositionRadiusList[0]` | 0 | 6.066268 | 0.720 | pointer x | 0.5 | no |
| 90 | `u_selfPositionRadius` | 1 | 1.531948 | 0.707 | pointer x | 0.5 | no |
| 99 | `u_selfPositionRadius` | 1 | 1.531948 | 0.707 | pointer x | 0.5 | no |
| 87 | `u_selfRotation` | 3 | 1.756872 | 0.699 | pointer x | 0.5 | no |
| 90 | `u_selfRotation` | 3 | 1.314171 | 0.699 | pointer x | 0.5 | no |
| 99 | `u_selfRotation` | 3 | 1.314171 | 0.699 | pointer x | 0.5 | no |
| 14 | `u_vel` | 0 | 4.621938 | 0.667 | pointer-velocity x | 0.5 | no |
| 90 | `u_nearRotationList[0]` | 0 | 1.422057 | 0.667 | viewport width | 1 | no |
| 99 | `u_nearRotationList[0]` | 0 | 1.422057 | 0.667 | viewport width | 1 | no |
| 90 | `u_selfPositionRadius` | 2 | 0.795279 | 0.660 | pointer x | 0.5 | no |
| 99 | `u_selfPositionRadius` | 2 | 0.795279 | 0.660 | pointer x | 0.5 | no |
| 87 | `u_nearTransparencyLumaList[0]` | 2 | 1 | 0.624 | viewport width | 1 | no |
| 87 | `u_selfPositionRadius` | 0 | 5.952694 | 0.613 | pointer x | 1 | no |
| 87 | `u_selfRotation` | 2 | 0.659249 | 0.597 | pointer-velocity x | 0.05 | no |
| 87 | `u_nearPositionRadiusList[0]` | 0 | 7.104265 | 0.589 | pointer x | 1 | no |
| 87 | `u_selfRotation` | 0 | 1.093601 | 0.571 | pointer x | 0.5 | no |
| 90 | `u_nearPositionRadiusList[0]` | 1 | 4.177949 | 0.551 | pointer y | 0.05 | no |
| 99 | `u_nearPositionRadiusList[0]` | 1 | 4.177949 | 0.551 | pointer y | 0.05 | no |
| 87 | `u_selfRotation` | 1 | 0.587123 | 0.522 | pointer y | 0.14 | no |
| 87 | `u_selfPositionRadius` | 2 | 1.268102 | 0.512 | pointer x | 0.5 | no |
| 82 | `u_blueNoiseCoordOffset` | 0 | 0.988366 | 0.500 | pointer x | 1 | no |
| 87 | `u_blueNoiseCoordOffset` | 0 | 0.988366 | 0.500 | pointer x | 1 | no |
| 90 | `u_blueNoiseCoordOffset` | 0 | 0.988366 | 0.500 | pointer x | 1 | no |
| 99 | `u_blueNoiseCoordOffset` | 0 | 0.988366 | 0.500 | pointer x | 1 | no |
| 103 | `u_blueNoiseCoordOffset` | 0 | 0.988366 | 0.500 | pointer x | 1 | no |
| 87 | `u_color` | 1 | 0.933333 | 0.465 | pointer x | 0.3 | no |
| 87 | `u_color` | 0 | 0.976471 | 0.462 | pointer x | 0.3 | no |
| 90 | `u_nearRotationList[0]` | 2 | 1.270178 | 0.435 | pointer x | 0.5 | no |
| 99 | `u_nearRotationList[0]` | 2 | 1.270178 | 0.435 | pointer x | 0.5 | no |
| 14 | `u_drawFrom` | 0 | 108 | 0.413 | pointer-velocity x | 0.14 | no |
| 87 | `u_color` | 2 | 0.933333 | 0.393 | pointer x | 0.3 | no |
| 90 | `u_nearTransparencyLumaList[0]` | 3 | 0.933333 | 0.392 | pointer x | 0.5 | no |
| 99 | `u_nearTransparencyLumaList[0]` | 3 | 0.933333 | 0.392 | pointer x | 0.5 | no |
| 87 | `u_nearRotationList[0]` | 2 | 1.690356 | 0.379 | pointer-velocity x | 0.2 | no |
| 90 | `u_nearColorList[0]` | 3 | 0.976471 | 0.378 | pointer x | 0.5 | no |
| 99 | `u_nearColorList[0]` | 3 | 0.976471 | 0.378 | pointer x | 0.5 | no |
| 87 | `u_nearTransparencyLumaList[0]` | 0 | 1 | 0.368 | pointer y | 0.3 | no |
| 87 | `u_nearColorList[0]` | 2 | 0.933333 | 0.365 | pointer-velocity y | 1 | no |
| 87 | `u_nearRotationList[0]` | 0 | 1.163955 | 0.348 | pointer-velocity y | 1 | no |
| 87 | `u_nearTransparencyLumaList[0]` | 1 | 0.933333 | 0.340 | pointer-velocity y | 1 | no |
| 87 | `u_nearColorList[0]` | 0 | 0.976471 | 0.332 | pointer y | 0.2 | no |
| 87 | `u_nearColorList[0]` | 1 | 0.933333 | 0.328 | pointer-velocity y | 1 | no |
| 87 | `cameraPosition` | 2 | 21.16591 | 0.327 | pointer x | 0.5 | no |
| 90 | `cameraPosition` | 2 | 21.16591 | 0.327 | pointer x | 0.5 | no |
| 99 | `cameraPosition` | 2 | 21.16591 | 0.327 | pointer x | 0.5 | no |
| 87 | `u_roughness` | 0 | 0.7 | 0.305 | pointer y | 1 | no |
| 87 | `u_nearPositionRadiusList[0]` | 2 | 4.960356 | 0.300 | pointer-velocity y | 1 | no |
| 87 | `u_nearRotationList[0]` | 3 | 1.613225 | 0.300 | pointer-velocity x | 0.5 | no |
| 90 | `u_selfRotation` | 0 | 0.924841 | 0.294 | pointer x | 0.5 | no |
| 99 | `u_selfRotation` | 0 | 0.924841 | 0.294 | pointer x | 0.5 | no |
| 87 | `u_nearColorList[0]` | 3 | 0.976471 | 0.262 | pointer-velocity x | 1 | no |
| 87 | `u_nearTransparencyLumaList[0]` | 3 | 0.933333 | 0.259 | pointer-velocity x | 1 | no |
| 90 | `u_nearPositionRadiusList[0]` | 2 | 2.626507 | 0.251 | scroll | 1 | no |
| 99 | `u_nearPositionRadiusList[0]` | 2 | 2.626507 | 0.251 | scroll | 1 | no |
| 82 | `u_blueNoiseCoordOffset` | 1 | 0.940613 | 0.230 | scroll | 1 | no |
| 87 | `u_blueNoiseCoordOffset` | 1 | 0.940613 | 0.230 | scroll | 1 | no |
| 90 | `u_nearRotationList[0]` | 3 | 1.777934 | 0.230 | pointer x | 1 | no |
| 90 | `u_blueNoiseCoordOffset` | 1 | 0.940613 | 0.230 | scroll | 1 | no |
| 99 | `u_nearRotationList[0]` | 3 | 1.777934 | 0.230 | pointer x | 1 | no |
| 99 | `u_blueNoiseCoordOffset` | 1 | 0.940613 | 0.230 | scroll | 1 | no |
| 103 | `u_blueNoiseCoordOffset` | 1 | 0.940613 | 0.230 | scroll | 1 | no |
| 87 | `u_nearRotationList[0]` | 1 | 1.844926 | 0.229 | pointer-velocity y | 1 | no |
| 87 | `u_nearPositionRadiusList[0]` | 1 | 5.025537 | 0.213 | pointer-velocity x | 1 | no |
| 87 | `u_selfPositionRadius` | 1 | 6.281669 | 0.188 | pointer y | 0.3 | no |
| 90 | `u_nearRotationList[0]` | 1 | 0.900748 | 0.126 | pointer-velocity y | 0.14 | no |
| 99 | `u_nearRotationList[0]` | 1 | 0.900748 | 0.126 | pointer-velocity y | 0.14 | no |
| 90 | `u_nearColorList[0]` | 0 | 0.976471 | 0.111 | scroll | 1 | no |
| 90 | `u_nearColorList[0]` | 1 | 0.933333 | 0.111 | scroll | 1 | no |
| 90 | `u_nearTransparencyLumaList[0]` | 1 | 0.933333 | 0.111 | scroll | 1 | no |
| 99 | `u_nearColorList[0]` | 0 | 0.976471 | 0.111 | scroll | 1 | no |
| 99 | `u_nearColorList[0]` | 1 | 0.933333 | 0.111 | scroll | 1 | no |
| 99 | `u_nearTransparencyLumaList[0]` | 1 | 0.933333 | 0.111 | scroll | 1 | no |
| 90 | `u_nearColorList[0]` | 2 | 0.933333 | 0.106 | scroll | 1 | no |
| 99 | `u_nearColorList[0]` | 2 | 0.933333 | 0.106 | scroll | 1 | no |

## How the kit reads them

- `runtime/bus.ts` is the one place: `getBus().read()` returns `{ ms, time, dt, frame, pointer, scroll, viewport, dom }`, `getBus().subscribe(fn)` runs `fn` once a frame, and `getBus().box(key, selector)` registers a live DOM rectangle.
- `components/ScrollPane.tsx` publishes the scroll (a native page needs nothing: the bus reads `window.scrollY`), `components/MotionSection.tsx` reads it for its keyframes, `components/UfxOverlay.tsx` draws each quad on its element's live rectangle.
- `rebuild/rebuild.js` (the editable rebuild) reads the same bus through `window.__deaBus`: the pointer, the scroll, the viewport and the clock, and writes `u_domXY` / `u_domWH` from each element's rectangle every frame it draws.
