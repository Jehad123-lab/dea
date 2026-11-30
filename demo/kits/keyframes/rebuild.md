# Editable rebuild of https://threejs.org/examples/webgl_animation_keyframes.html

A three.js project made from the render graph DEA recorded: each draw is a three.js object with a RawShaderMaterial (the site's GLSL in `shaders/`), a BufferGeometry, a camera and a model matrix; each framebuffer is a WebGLRenderTarget; the passes run in the site's order from `pipeline.json`. Change a uniform, a blend mode, a shader file, the camera, or switch a pass off, and the picture follows.

**Editable rebuild score: canvas 89.1%, page 94.2%** (against the original first screen).

| | |
|---|---|
| draws | 158 (2 frames, alternating) |
| materials | 14 RawShaderMaterials from 14 programs |
| render targets | 0 |
| cameras | 2 |
| matrices | 158 draws: three.js derives exactly the matrices the site uploaded from the camera and the model matrix |
| raw WebGL steps | 10 (uploads, blits, mipmaps, attachments) |
| clears | 2 |

## Where recorded bytes are still used

- recorded: 301 vertex/index buffers, 0.4 MB (the geometry of each draw)
- recorded: 7 textures, 39.1 MB (image pixels and the starting state of simulation targets)
- --own-assets: the site's images are an 32×32 grid of their own average colours (lookup tables stay as recorded) and 26 large mesh(es) are stand-ins: 26 coarse shape(s) of at most 16 cells per side, 0 box(es); their bytes are not in the kit

### Stand-ins (26, most vertices first)

| material | program | draw | instances | shares its buffer with | vertices: site → stand-in | triangles turned back / kept both sides | inputs kept | inputs lost (read as 0) |
|---|---|---|---|---|---|---|---|---|
| 1 | outline #379 | triangles | - | 1 other draw(s) | 55921 → 4224 | 1781 / 142 | normal | - |
| 1 | outline #379 | triangles | - | 1 other draw(s) | 55921 → 4224 | 1781 / 142 | normal | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 46938 → 20374 | 1676 / 30 | normal, uv, uv1 | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 46938 → 20374 | 1676 / 30 | normal, uv, uv1 | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 23062 → 8652 | 218 / 28 | normal, uv, uv1 | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 23062 → 8652 | 218 / 28 | normal, uv, uv1 | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 19672 → 7491 | 335 / 36 | normal, uv, uv1 | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 19672 → 7491 | 335 / 36 | normal, uv, uv1 | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 12782 → 4761 | 161 / 14 | normal, uv, uv1 | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 12782 → 4761 | 161 / 14 | normal, uv, uv1 | - |
| 1 | outline #379 | triangles | - | 1 other draw(s) | 11027 → 1185 | 210 / 14 | normal | - |
| 1 | outline #379 | triangles | - | 1 other draw(s) | 11027 → 1185 | 210 / 14 | normal | - |
| 1 | outline #379 | triangles | - | 1 other draw(s) | 3206 → 756 | 43 / 0 | normal | - |
| 1 | outline #379 | triangles | - | 1 other draw(s) | 3206 → 756 | 43 / 0 | normal | - |
| 3 | alpha #390 | triangles | - | 1 other draw(s) | 2579 → 1405 | 14 / 0 | normal, uv, uv1 | - |
| 3 | alpha #390 | triangles | - | 1 other draw(s) | 2579 → 1405 | 14 / 0 | normal, uv, uv1 | - |
| 2 | alpha_0 #384 | triangles | - | 1 other draw(s) | 2418 → 2152 | 0 / 0 | normal, uv | - |
| 2 | alpha_0 #384 | triangles | - | 1 other draw(s) | 2418 → 2154 | 0 / 0 | normal, uv | - |
| 2 | alpha_0 #384 | triangles | - | 1 other draw(s) | 2418 → 2166 | 0 / 0 | normal, uv | - |
| 2 | alpha_0 #384 | triangles | - | 1 other draw(s) | 2418 → 2152 | 0 / 0 | normal, uv | - |
| 2 | alpha_0 #384 | triangles | - | 1 other draw(s) | 2418 → 2154 | 0 / 0 | normal, uv | - |
| 2 | alpha_0 #384 | triangles | - | 1 other draw(s) | 2418 → 2166 | 0 / 0 | normal, uv | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 1792 → 775 | 19 / 2 | normal, uv, uv1 | - |
| 5 | normal #397 | triangles | - | 1 other draw(s) | 1792 → 775 | 19 / 2 | normal, uv, uv1 | - |
| 7 | Material_5511 #454 | triangles | - | 1 other draw(s) | 1612 → 349 | 29 / 6 | normal, uv | - |
| 7 | Material_5511 #454 | triangles | - | 1 other draw(s) | 1612 → 349 | 29 / 6 | normal, uv | - |

- instances: how many copies one draw makes (instanced drawing); "-" is a single copy, also for a batched mesh drawn piece by piece (multi-draw)
- triangles turned back: stand-in triangles that turned over when their corners moved to the cell average and were turned back to face the way the site's did; kept both sides: triangles kept in both windings, the two sides of a thin shell

## Passes

- 1: meshes → screen 1440×900 (14 programs) ≈ 79 draw(s) of geometry with more than two triangles

