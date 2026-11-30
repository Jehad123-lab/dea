# 3D scene recovered from https://lusion.co/

26 mesh draw(s) read back from the GPU buffers of the recorded frame and written to `public/scene/scene.glb` with their model matrices and the camera. Load it with `scene/scene.js` or open it in Blender.

| draw | vertices | indices | model matrix from | instances | model file (by vertex count) |
|---|---|---|---|---|---|
| 1:58 | 12 | 30 | none (drawn in clip space or a custom transform) | 1 | – |
| 1:65 | 4,940 | 29,628 | the modelView matrix (no view matrix: the camera is at the origin) | 1 | – |
| 1:137 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:148 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:159 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:170 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:181 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:192 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:203 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:214 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:225 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:236 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:247 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:259 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:292 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:426 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:438 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:448 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:458 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:487 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:617 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:629 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:641 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:651 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:662 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:673 | 4,940 | 29,628 | the model matrix uniform | 1 | – |

✔ Camera from draw 1:65's projection uniform (no view matrix): perspective, vertical field of view 11.6°, aspect 1.600, near 0.100, far 200.

✔ Geometry and matrices are read from the recording. ≈ A vertex shader can move vertices further (displacement, skinning, morphs, particles on textures): those moves are not baked into the glTF; the replay keeps them.
