# Editable rebuild of https://lusion.co/

A three.js project made from the render graph DEA recorded: each draw is a three.js object with a RawShaderMaterial (the site's GLSL in `shaders/`), a BufferGeometry, a camera and a model matrix; each framebuffer is a WebGLRenderTarget; the passes run in the site's order from `pipeline.json`. Change a uniform, a blend mode, a shader file, the camera, or switch a pass off, and the picture follows.

**Editable rebuild score: canvas 97.4%, page 99.5%** (against the original first screen).

| | |
|---|---|
| draws | 170 (2 frames, alternating) |
| materials | 14 RawShaderMaterials from 14 programs |
| render targets | 18 |
| cameras | 4 |
| matrices | 100 draws: three.js derives exactly the matrices the site uploaded from the camera and the model matrix |
| raw WebGL steps | 0 (uploads, blits, mipmaps, attachments) |
| clears | 60 |

## Where recorded bytes are still used

- recorded: 4 vertex/index buffers, 0.0 MB (the geometry of each draw)
- recorded: 6 textures, 2.9 MB (image pixels and the starting state of simulation targets)
- --own-assets: the site's images are an 32×32 grid of their own average colours (lookup tables stay as recorded) and 100 large mesh(es) are stand-ins: 100 coarse shape(s) of at most 16 cells per side, 0 box(es); their bytes are not in the kit

### Stand-ins (100, most vertices first, first 40)

| material | program | draw | instances | shares its buffer with | vertices: site → stand-in | triangles turned back / kept both sides | inputs kept | inputs lost (read as 0) |
|---|---|---|---|---|---|---|---|---|
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 4 | program #85 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 5 | program #113 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 5 | program #113 | triangles | - | 99 other draw(s) | 4940 → 1748 | 0 / 0 | - | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 7 | program #90 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 8 | program #99 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |
| 6 | program #87 | triangles | - | 99 other draw(s) | 4940 → 2106 | 27 / 0 | normal, daoN, daoP, ao, thickness, SN | - |

- instances: how many copies one draw makes (instanced drawing); "-" is a single copy, also for a batched mesh drawn piece by piece (multi-draw)
- triangles turned back: stand-in triangles that turned over when their corners moved to the cell average and were turned back to face the way the site's did; kept both sides: triangles kept in both windings, the two sides of a thin shell
- all 100 stand-ins: extract.json, replay.rebuild.stats.standIns

## Not carried over

- attribute left as a constant value (52×)

## Passes

- 38: simulation step (feedback: reads its previous result) → render target 360×225 RGBA8 (tex#9) (1 program) ≈ a full-screen draw into a render target that reads an earlier result (prev/trail/feedback names)
- 39: downsample → render target 180×112 RGBA8 (tex#5) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 40: full-screen pass → render target 180×112 RGBA8 (tex#8) (1 program) ≈ a full-screen draw into a render target
- 41: full-screen pass → render target 180×112 RGBA8 (tex#5) (1 program) ≈ a full-screen draw into a render target
- 42: meshes → render target 1440×900 RGBA8 (tex#72) (4 programs) ≈ 37 draw(s) of geometry with more than two triangles
- 43: full-screen pass → render target 1440×900 RGBA8 (tex#89) (1 program) ≈ a full-screen draw into a render target
- 44: meshes → render target 1440×900 RGBA8 (tex#72) (1 program) ≈ 1 draw(s) of geometry with more than two triangles
- 45: full-screen pass → render target 1440×900 RGBA8 (tex#89) (1 program) ≈ a full-screen draw into a render target
- 46: downsample → render target 720×450 RGBA8 (tex#91) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 47: full-screen pass → render target 720×450 RGBA8 (tex#92) (1 program) ≈ a full-screen draw into a render target
- 48: downsample → render target 360×225 RGBA8 (tex#93) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 49: full-screen pass → render target 360×225 RGBA8 (tex#94) (1 program) ≈ a full-screen draw into a render target
- 50: downsample → render target 180×113 RGBA8 (tex#95) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 51: full-screen pass → render target 180×112 RGBA8 (tex#96) (1 program) ≈ a full-screen draw into a render target
- 52: downsample → render target 90×56 RGBA8 (tex#97) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 53: full-screen pass → render target 90×56 RGBA8 (tex#98) (1 program) ≈ a full-screen draw into a render target
- 54: meshes → render target 1440×900 RGBA8 (tex#72) (2 programs) ≈ 5 draw(s) of geometry with more than two triangles
- 55: full-screen pass → render target 1440×900 RGBA8 (tex#89) (1 program) ≈ a full-screen draw into a render target
- 56: meshes → render target 1440×900 RGBA8 (tex#72) (1 program) ≈ 1 draw(s) of geometry with more than two triangles
- 57: full-screen pass → render target 1440×900 RGBA8 (tex#89) (1 program) ≈ a full-screen draw into a render target
- 58: downsample → render target 720×450 RGBA8 (tex#91) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 59: full-screen pass → render target 720×450 RGBA8 (tex#92) (1 program) ≈ a full-screen draw into a render target
- 60: downsample → render target 360×225 RGBA8 (tex#93) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 61: full-screen pass → render target 360×225 RGBA8 (tex#94) (1 program) ≈ a full-screen draw into a render target
- 62: downsample → render target 180×113 RGBA8 (tex#95) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 63: full-screen pass → render target 180×112 RGBA8 (tex#96) (1 program) ≈ a full-screen draw into a render target
- 64: downsample → render target 90×56 RGBA8 (tex#97) (1 program) ≈ a full-screen draw into a target half the size of the previous one
- 65: full-screen pass → render target 90×56 RGBA8 (tex#98) (1 program) ≈ a full-screen draw into a render target
- 66: meshes → render target 1440×900 RGBA8 (tex#72) (2 programs) ≈ 7 draw(s) of geometry with more than two triangles
- 67: full-screen pass → render target 1440×900 RGBA8 (tex#100) (1 program) ≈ a full-screen draw into a render target
- 68: full-screen pass → render target 1440×900 RGBA8 (tex#72) (2 programs) ≈ a full-screen draw into a render target
- 69: full-screen pass → render target 1440×900 RGBA8 (tex#102) (1 program) ≈ a full-screen draw into a render target
- 70: full-screen pass → render target 1440×900 RGBA8 (tex#100) (1 program) ≈ a full-screen draw into a render target
- 71: full-screen pass → render target 1440×900 RGBA8 (tex#72) (1 program) ≈ a full-screen draw into a render target
- 72: full-screen pass → render target 1440×900 RGBA8 (tex#102) (1 program) ≈ a full-screen draw into a render target
- 73: SMAA anti-aliasing → render target 1440×900 RGBA8 (tex#104) (1 program) ≈ SMAA textures or names in the program
- 74: SMAA anti-aliasing → render target 1440×900 RGBA8 (tex#108) (1 program) ≈ SMAA textures or names in the program
- 75: SMAA anti-aliasing → screen 1440×900 (1 program) ≈ SMAA textures or names in the program

