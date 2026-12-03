# 3D scene recovered from https://lusion.co

26 mesh draw(s) read back from the GPU buffers of the recorded frame and written to `public/scene/scene.glb` with their model matrices and the camera. Load it with `scene/scene.js` or open it in Blender.

| draw | vertices | indices | model matrix from | instances | model file (by vertex count) |
|---|---|---|---|---|---|
| 1:58 | 12 | 30 | none (drawn in clip space or a custom transform) | 1 | – |
| 1:64 | 4,940 | 29,628 | the modelView matrix (no view matrix: the camera is at the origin) | 1 | – |
| 1:132 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:143 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:154 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:164 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:175 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:185 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:196 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:207 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:217 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:228 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:240 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:270 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:401 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:413 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:424 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:435 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:446 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:475 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:605 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:617 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:629 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:640 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:651 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:663 | 4,940 | 29,628 | the model matrix uniform | 1 | – |

✔ Camera from draw 1:64's projection uniform (no view matrix): perspective, vertical field of view 19.6°, aspect 1.600, near 0.100, far 200.

✔ Geometry and matrices are read from the recording. ≈ A vertex shader can move vertices further (displacement, skinning, morphs, particles on textures): those moves are not baked into the glTF; the replay keeps them.
