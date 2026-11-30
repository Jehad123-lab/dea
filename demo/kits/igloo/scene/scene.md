# 3D scene recovered from https://www.igloo.inc/

18 mesh draw(s) read back from the GPU buffers of the recorded frame and written to `public/scene/scene.glb` with their model matrices and the camera. Load it with `scene/scene.js` or open it in Blender.

| draw | vertices | indices | model matrix from | instances | model file (by vertex count) |
|---|---|---|---|---|---|
| 1:14 | 169 | 792 | the modelView matrix (no view matrix: the camera is at the origin) | 1 | – |
| 1:74 | 1,703 | 8,652 | the model matrix uniform | 1 | – |
| 1:77 | 1,703 | 8,652 | the model matrix uniform | 1 | – |
| 1:80 | 1,703 | 8,652 | the model matrix uniform | 1 | – |
| 1:93 | 2,780 | 14,877 | the model matrix uniform | 1 | – |
| 1:96 | 2,780 | 14,877 | the model matrix uniform | 1 | – |
| 1:110 | 2,780 | 14,877 | the model matrix uniform | 1 | – |
| 1:128 | 2,780 | 14,877 | the model matrix uniform | 1 | – |
| 1:137 | 2,780 | 14,877 | the model matrix uniform | 1 | – |
| 1:140 | 2,780 | 14,877 | the model matrix uniform | 1 | – |
| 1:176 | 60 | 90 | the model matrix uniform | 1 | – |
| 1:180 | 376 | 564 | the model matrix uniform | 1 | – |
| 1:185 | 64 | 96 | the model matrix uniform | 1 | – |
| 1:190 | 112 | 168 | the model matrix uniform | 1 | – |
| 1:217 | 8 | 12 | the model matrix uniform | 5 | – |
| 1:259 | 84 | 126 | the model matrix uniform | 1 | – |
| 1:262 | 24 | 36 | the model matrix uniform | 1 | – |
| 1:265 | 12 | 18 | the model matrix uniform | 1 | – |

✔ Camera from draw 1:14's projection uniform (no view matrix): perspective, vertical field of view 30.0°, aspect 1.600, near 0.100, far 1.00e+3.

✔ Geometry and matrices are read from the recording. ≈ A vertex shader can move vertices further (displacement, skinning, morphs, particles on textures): those moves are not baked into the glTF; the replay keeps them.
