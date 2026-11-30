# 3D scene recovered from https://threejs.org/examples/webgl_animation_keyframes.html

72 mesh draw(s) read back from the GPU buffers of the recorded frame and written to `public/scene/scene.glb` with their model matrices and the camera. Load it with `scene/scene.js` or open it in Blender.

| draw | vertices | indices | model matrix from | instances | model file (by vertex count) |
|---|---|---|---|---|---|
| 1:6 | 24 | 36 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object531_normal_0 |
| 1:18 | 11,027 | 27,372 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object674_outline_0 |
| 1:20 | 55,921 | 122,202 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object674_outline_0 |
| 1:25 | 3,206 | 8,898 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object675_outline_0 |
| 1:35 | 2,418 | 5,022 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object619_alpha_0 |
| 1:39 | 2,418 | 5,022 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object619_alpha_0 |
| 1:44 | 170 | 408 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object622_alpha_0 |
| 1:49 | 2,418 | 5,022 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object619_alpha_0 |
| 1:58 | 88 | 168 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_interiors_0 |
| 1:63 | 2,579 | 4,581 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object705_Material #5516_0 |
| 1:70 | 88 | 120 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_interiors_0 |
| 1:81 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:87 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:93 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:99 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:105 | 5 | 9 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › leaf_normal_0 |
| 1:110 | 17 | 72 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › hand2_normal_0 |
| 1:115 | 17 | 72 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › hand2_normal_0 |
| 1:120 | 32 | 138 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › body_normal_0 |
| 1:125 | 17 | 72 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › hand2_normal_0 |
| 1:130 | 17 | 72 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › hand2_normal_0 |
| 1:135 | 171 | 195 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › wire7_normal_0 |
| 1:141 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:147 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:152 | 169 | 195 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › wire4_normal_0 |
| 1:158 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:164 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:169 | 169 | 195 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › wire4_normal_0 |
| 1:174 | 155 | 540 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object081_normal_0 |
| 1:179 | 155 | 540 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object081_normal_0 |
| 1:184 | 171 | 195 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › wire7_normal_0 |
| 1:189 | 155 | 540 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object081_normal_0 |
| 1:194 | 72 | 138 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object532_normal_0 |
| 1:199 | 24 | 66 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object531_normal_0 |
| 1:204 | 46,938 | 87,828 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_normal_0 |
| 1:210 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:216 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:222 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:228 | 29 | 90 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:246 | 114 | 288 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object688_normal_0 |
| 1:248 | 114 | 288 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object688_normal_0 |
| 1:250 | 104 | 429 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_normal_0 |
| 1:252 | 114 | 288 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object688_normal_0 |
| 1:254 | 114 | 288 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object688_normal_0 |
| 1:256 | 114 | 288 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object688_normal_0 |
| 1:258 | 114 | 288 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object688_normal_0 |
| 1:274 | 19,672 | 52,050 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_metalmat_0 |
| 1:279 | 150 | 576 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object608_metalmat_0 |
| 1:284 | 16 | 42 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object704_metalmat_0 |
| 1:289 | 1,034 | 2,406 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object675_metalmat_0 |
| 1:294 | 516 | 1,152 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object680_metalmat_0 |
| 1:298 | 516 | 1,152 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object680_metalmat_0 |
| 1:303 | 158 | 612 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object689_metalmat_0 |
| 1:316 | 29 | 117 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object224_metalmat_0 |
| 1:331 | 74 | 366 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object078_Plastic_Soft_0 |
| 1:336 | 114 | 348 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object688_normal_0 |
| 1:341 | 117 | 348 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › wire2_Plastic_Soft_0 |
| 1:346 | 23,062 | 50,805 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_Plastic_Soft_0 |
| 1:351 | 154 | 384 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object704_Plastic_Soft_0 |
| 1:357 | 12,782 | 28,314 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_paintmat_0 |
| 1:362 | 51 | 180 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object608_paintmat_0 |
| 1:367 | 1,792 | 5,544 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object675_paintmat_0 |
| 1:373 | 312 | 696 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_glassmat_0 |
| 1:378 | 314 | 948 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object675_glassmat_0 |
| 1:385 | 1,612 | 4,746 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_Material #5511_0 |
| 1:394 | 124 | 156 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_glass_transp_0 |
| 1:408 | 417 | 957 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_alpha_glass_0 |
| 1:418 | 300 | 444 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object649_Material #5512_0 |
| 1:434 | 14 | 36 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object706_Material #5518_0 |
| 1:448 | 14 | 36 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object706_Material #5518_0 |
| 1:462 | 14 | 36 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object706_Material #5518_0 |
| 1:476 | 14 | 36 | the model matrix uniform | 1 | ≈ LittlestTokyo.glb › Object706_Material #5518_0 |

✔ Camera from draw 1:6's projection uniform (no view matrix): perspective, vertical field of view 40.0°, aspect 1.600, near 1.00, far 100.

✔ Geometry and matrices are read from the recording. ≈ A vertex shader can move vertices further (displacement, skinning, morphs, particles on textures): those moves are not baked into the glTF; the replay keeps them.
