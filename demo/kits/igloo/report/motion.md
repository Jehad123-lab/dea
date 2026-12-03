# Motion: what the kit moves and what it holds

- site: https://www.igloo.inc/ · kit: react · 2 recorded frame(s)
- **1** held at the scored frame · 0 clock(s) · 22 ramp(s) (0 looping) · **87** matrix channel(s) on the time tape · 0 per-draw channel(s) · 2 live feedback pass(es) · 4 live input(s) · pointer tape 0 frame(s) · scroll tape 0 stop(s)
- every value says where it came from: **captured** (the recording), **measured** (a second load of the page, or computed from samples), **decoded** (the site's own code), **glue** (DEA's wiring).

## Held at the scored frame (1)

These differ between the recorded frames and nothing in the kit moves them: they keep the value of the frame DEA scored. This is the list that used to be invisible.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `modelMatrix (10#0)` | 249 | program #249 | captured | the model moved between frame 1 and the scored frame 2; no matrix channel covers it, so it is held |

## Animated (22)

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `uProgress` | 228 | program #228 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.963 |
| `uIntroMaterialize` | 230 | program #230 | measured | ramp: 54.7 s of samples from the recorded moment, then holds 1 |
| `uProgress` | 234 | program #234 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.689 |
| `uProgress2` | 234 | program #234 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.728 |
| `uProgress` | 236 | program #236 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.689 |
| `uProgress2` | 236 | program #236 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.728 |
| `uAlpha` | 236 | program #236 | measured | ramp: 68.7 s of samples from the recorded moment, then holds 1 |
| `uProgress` | 238 | program #238 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.689 |
| `uProgress2` | 238 | program #238 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.728 |
| `uAlpha` | 240 | program #240 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.787 |
| `uProgress` | 242 | program #242 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.689 |
| `uProgress2` | 242 | program #242 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.728 |
| `uAlpha` | 244 | program #244 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.41 |
| `uAlpha` | 254 | program #254 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.11 |
| `uAlpha` | 256 | program #256 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 0.058 |
| `uIntroMaterialize` | 256 | program #256 | measured | ramp: 16.7 s of samples from the recorded moment, then holds 1 |
| `e0Intensity` | 536 | EffectMaterial #536 | measured | ramp: 75.5 s of samples from the recorded moment, then holds 1.112 |
| `uShow1` | 247 | program #247 | measured | ramp: 106.2 s of samples from the recorded moment, then holds 0.551 |
| `uShow1` | 90 | program #90 | measured | ramp: 106.2 s of samples from the recorded moment, then holds 0.551 |
| `uShow2` | 247 | program #247 | measured | ramp: 106.2 s of samples from the recorded moment, then holds 0.306 |
| `uShow2` | 90 | program #90 | measured | ramp: 106.2 s of samples from the recorded moment, then holds 0.306 |
| `uShow` | 86 | program #86 | measured | ramp: 106.2 s of samples from the recorded moment, then holds 0.554 |

## Looping ramps (0)

No ramp repeats: each one plays once and holds its last value.

## Matrix time tape (87)

Camera and model matrices recorded over time and played on the kit's clock (measured: the live trace's own series; captured: the recording's timed frames). The recorded matrix anchors each channel, so the scored frame is unchanged.

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `viewMatrix` | 234 | program #234 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 236 | program #236 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 238 | program #238 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 240 | program #240 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 242 | program #242 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 247 | program #247 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 249 | program #249 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 252 | program #252 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 254 | program #254 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 256 | program #256 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 258 | program #258 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `viewMatrix` | 259 | program #259 | captured | view matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 228 | program #228 | captured | model matrix over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 1 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 2 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 3 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 4 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 5 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 6 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 7 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 8 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 9 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 10 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 11 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 12 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 13 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 14 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 15 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 16 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 17 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 18 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 19 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 20 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 21 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 22 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 23 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 24 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 25 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 26 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 27 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 28 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 29 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 30 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 31 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 32 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 33 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 34 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 35 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 36 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 37 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 38 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 39 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 40 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 41 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 42 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 43 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 44 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 45 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 46 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 47 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 48 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 49 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 50 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 51 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 52 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 53 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 54 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 55 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 56 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 57 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 58 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 59 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 60 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 61 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 62 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 63 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 64 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 65 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 66 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 67 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 68 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 69 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 230 | program #230 | captured | model matrix of draw 70 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 244 | program #244 | captured | model matrix of draw 84 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 247 | program #247 | captured | model matrix of draw 85 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 252 | program #252 | captured | model matrix of draw 88 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |
| `modelMatrix` | 257 | program #257 | captured | model matrix of draw 91 over 2 samples from the recorded moment (0.0 s), 4x4, fit 1 |

Still held (no channel covers them): `modelMatrix (10#0)` on program 249

## Per-draw time tape (0)

No per-draw channel: a uniform set once per draw keeps the recorded value (the trace matched no draw of it).

## Live feedback (2)

A feedback loop runs forward on the kit's live render targets every frame, and its pointer uniforms follow the live pointer; with no pointer movement yet it keeps the recorded values (the scored picture).

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `pass 22 (pingpong)` | 243 | program #243 | measured | ping-pong between framebuffers 555 and 596, 2 uniform(s) move per frame; runs live on the live targets, its pointer uniforms follow the live pointer |
| `pass 24 (pingpong)` | 501 | program #501 | measured | ping-pong between framebuffers 567 and 547, 2 uniform(s) move per frame; runs live on the live targets, its pointer uniforms follow the live pointer |

## Live inputs (4)

| channel | program | where | source | what it does |
|---|---|---|---|--- |
| `uMousePos.0` | 242 | program #242 | decoded | pointer (x): value = recorded + 1440 x (live − recorded) |
| `uMousePos.1` | 242 | program #242 | decoded | pointer (y): value = recorded + 900 x (live − recorded) |
| `resolution.0` | 540 | SMAAWeightsMaterial #540 | decoded | viewport (width): value = recorded + 1 x (live − recorded) |
| `resolution.1` | 540 | SMAAWeightsMaterial #540 | decoded | viewport (height): value = recorded + 1 x (live − recorded) |

---

Source: `pipeline.json` of this run (frames, `ramps`, `matrixTape`, `feedback`, `clocks`, `inputs`, `tape`, `scroll`, `domBoxes`), read back after the kit was built.
