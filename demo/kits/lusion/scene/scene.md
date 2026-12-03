# 3D scene recovered from https://lusion.co

26 mesh draw(s) read back from the GPU buffers of the recorded frame and written to `public/scene/scene.glb` with their model matrices and the camera. Load it with `scene/scene.js` or open it in Blender.

| draw | vertices | indices | model matrix from | instances | model file (by vertex count) |
|---|---|---|---|---|---|
| 1:62 | 12 | 30 | none (drawn in clip space or a custom transform) | 1 | – |
| 1:69 | 4,940 | 29,628 | the modelView matrix (no view matrix: the camera is at the origin) | 1 | – |
| 1:131 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:142 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:153 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:164 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:175 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:186 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:196 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:207 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:219 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:231 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:262 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:409 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:538 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:550 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:562 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:574 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:585 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:597 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:609 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:621 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:631 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:642 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:654 | 4,940 | 29,628 | the model matrix uniform | 1 | – |
| 1:666 | 4,940 | 29,628 | the model matrix uniform | 1 | – |

✔ Camera from draw 1:69's projection uniform (no view matrix): perspective, vertical field of view 19.6°, aspect 1.600, near 0.100, far 200.

✔ Geometry and matrices are read from the recording. ≈ A vertex shader can move vertices further (displacement, skinning, morphs, particles on textures): those moves are not baked into the glTF; the replay keeps them.
