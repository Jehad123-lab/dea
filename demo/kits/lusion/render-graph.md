# Render graph of https://lusion.co

Recorded live by DEA: 2 consecutive frames of the site's WebGL2 context (1440×900 drawing buffer), every call with its arguments, and every buffer, texture, program and render target as it was when the frames began. The replay (`replay/replay.js`) runs exactly these calls, so it draws what the site drew.

✔ Verified = read from the recording (target, programs, draws, inputs, blend, depth). ≈ Inferred = the role DEA reads from those facts, with why.

## Frame 1: 38 passes, 85 draws

### Pass 0: simulation step (feedback: reads its previous result) (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#118)
- ✔ Programs: program #120 (u_paintTexelSize, u_scrollOffset, u_drawFrom, u_drawTo, …)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_lowPaintTexture ← tex#121 180×112 RGBA8 (render target); u_prevPaintTexture ← tex#167 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: simulation step (feedback: reads its previous result), because a full-screen draw into a render target that reads an earlier result (prev/trail/feedback names)

### Pass 1: downsample (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#121)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#118 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 2: full-screen pass (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#123)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#121 180×112 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 3: full-screen pass (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#121)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#123 180×112 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 4: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #135 (u_clipScale, u_clipOffset, u_color0, u_color1, …); program #138; program #140; program #141 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 36 (1,037,010 vertices as triangles)
- ✔ Reads: u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_matcap ← tex#142 512×512 RGBA16F
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 36 draw(s) of geometry with more than two triangles

### Pass 5: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#143)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 6: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #144 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 1 (29,628 vertices as triangles)
- ✔ Reads: u_matcap ← tex#142 512×512 RGBA16F; u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_sceneTexture ← tex#143 1440×900 RGBA8 (render target)
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 1 draw(s) of geometry with more than two triangles

### Pass 7: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#143)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 8: downsample (≈)

- ✔ Target: render target 720×450 RGBA8 (tex#145)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#143 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 9: full-screen pass (≈)

- ✔ Target: render target 720×450 RGBA8 (tex#146)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#145 720×450 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 10: downsample (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#147)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#146 720×450 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 11: full-screen pass (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#148)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#147 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 12: downsample (≈)

- ✔ Target: render target 180×113 RGBA8 (tex#149)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#148 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 13: full-screen pass (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#150)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#149 180×113 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 14: downsample (≈)

- ✔ Target: render target 90×56 RGBA8 (tex#151)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#150 180×112 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 15: full-screen pass (≈)

- ✔ Target: render target 90×56 RGBA8 (tex#152)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#151 90×56 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 16: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #153 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …); program #141 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 6 (177,768 vertices as triangles)
- ✔ Reads: u_matcap ← tex#142 512×512 RGBA16F; u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_blurredTextures[0] ← tex#146 720×450 RGBA8 (render target); u_blurredTextures[1] ← tex#148 360×225 RGBA8 (render target); u_blurredTextures[2] ← tex#150 180×112 RGBA8 (render target); u_blurredTextures[3] ← tex#152 90×56 RGBA8 (render target)
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 6 draw(s) of geometry with more than two triangles

### Pass 17: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#143)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 18: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #144 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 1 (29,628 vertices as triangles)
- ✔ Reads: u_matcap ← tex#142 512×512 RGBA16F; u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_sceneTexture ← tex#143 1440×900 RGBA8 (render target)
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 1 draw(s) of geometry with more than two triangles

### Pass 19: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#143)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 20: downsample (≈)

- ✔ Target: render target 720×450 RGBA8 (tex#145)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#143 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 21: full-screen pass (≈)

- ✔ Target: render target 720×450 RGBA8 (tex#146)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#145 720×450 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 22: downsample (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#147)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#146 720×450 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 23: full-screen pass (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#148)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#147 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 24: downsample (≈)

- ✔ Target: render target 180×113 RGBA8 (tex#149)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#148 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 25: full-screen pass (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#150)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#149 180×113 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 26: downsample (≈)

- ✔ Target: render target 90×56 RGBA8 (tex#151)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#150 180×112 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 27: full-screen pass (≈)

- ✔ Target: render target 90×56 RGBA8 (tex#152)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#151 90×56 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 28: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #153 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …); program #141 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 7 (207,396 vertices as triangles)
- ✔ Reads: u_matcap ← tex#142 512×512 RGBA16F; u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_blurredTextures[0] ← tex#146 720×450 RGBA8 (render target); u_blurredTextures[1] ← tex#148 360×225 RGBA8 (render target); u_blurredTextures[2] ← tex#150 180×112 RGBA8 (render target); u_blurredTextures[3] ← tex#152 90×56 RGBA8 (render target)
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 7 draw(s) of geometry with more than two triangles

### Pass 29: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#154)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 30: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #122 (u_texture); program #155 (u_viewportResolution, u_domXY, u_domWH, u_bgColor, …)
- ✔ Draws: 2 (6 vertices as triangles)
- ✔ Reads: u_texture ← tex#154 1440×900 RGBA8 (render target)
- ✔ Blend on (SRC_ALPHA, 1-SRC_ALPHA, ONE, 1-SRC_ALPHA); depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 31: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#156)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 32: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#154)
- ✔ Programs: program #157 (u_screenPaintTexelSize, u_amount, u_rgbShift, u_multiplier, …)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#156 1440×900 RGBA8 (render target); u_screenPaintTexture ← tex#118 360×225 RGBA8 (render target); u_blueNoiseTexture ← tex#136 128×128 RGBA8
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 33: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#154 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 34: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#156)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 35: SMAA anti-aliasing (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#158)
- ✔ Programs: program #161 (u_texelSize, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#156 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: SMAA anti-aliasing, because SMAA textures or names in the program

### Pass 36: SMAA anti-aliasing (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#162)
- ✔ Programs: program #163 (u_texelSize, u_edgesTexture, u_areaTexture, u_searchTexture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_edgesTexture ← tex#158 1440×900 RGBA8 (render target); u_areaTexture ← tex#164 160×560 RGBA8; u_searchTexture ← tex#165 66×33 RGBA8
- ✔ Blend off; depth off
- ≈ Role: SMAA anti-aliasing, because SMAA textures or names in the program

### Pass 37: SMAA anti-aliasing (≈)

- ✔ Target: screen 1440×900
- ✔ Programs: program #166 (u_texelSize, u_weightsTexture, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_weightsTexture ← tex#162 1440×900 RGBA8 (render target); u_texture ← tex#156 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: SMAA anti-aliasing, because SMAA textures or names in the program

## Frame 2: 38 passes, 85 draws

### Pass 38: simulation step (feedback: reads its previous result) (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#167)
- ✔ Programs: program #120 (u_paintTexelSize, u_scrollOffset, u_drawFrom, u_drawTo, …)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_lowPaintTexture ← tex#121 180×112 RGBA8 (render target); u_prevPaintTexture ← tex#118 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: simulation step (feedback: reads its previous result), because a full-screen draw into a render target that reads an earlier result (prev/trail/feedback names)

### Pass 39: downsample (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#121)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#167 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 40: full-screen pass (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#123)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#121 180×112 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 41: full-screen pass (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#121)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#123 180×112 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 42: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #135 (u_clipScale, u_clipOffset, u_color0, u_color1, …); program #138; program #140; program #141 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 36 (1,037,010 vertices as triangles)
- ✔ Reads: u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_matcap ← tex#142 512×512 RGBA16F
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 36 draw(s) of geometry with more than two triangles

### Pass 43: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#143)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 44: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #144 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 1 (29,628 vertices as triangles)
- ✔ Reads: u_matcap ← tex#142 512×512 RGBA16F; u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_sceneTexture ← tex#143 1440×900 RGBA8 (render target)
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 1 draw(s) of geometry with more than two triangles

### Pass 45: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#143)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 46: downsample (≈)

- ✔ Target: render target 720×450 RGBA8 (tex#145)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#143 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 47: full-screen pass (≈)

- ✔ Target: render target 720×450 RGBA8 (tex#146)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#145 720×450 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 48: downsample (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#147)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#146 720×450 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 49: full-screen pass (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#148)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#147 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 50: downsample (≈)

- ✔ Target: render target 180×113 RGBA8 (tex#149)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#148 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 51: full-screen pass (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#150)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#149 180×113 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 52: downsample (≈)

- ✔ Target: render target 90×56 RGBA8 (tex#151)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#150 180×112 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 53: full-screen pass (≈)

- ✔ Target: render target 90×56 RGBA8 (tex#152)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#151 90×56 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 54: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #153 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …); program #141 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 6 (177,768 vertices as triangles)
- ✔ Reads: u_matcap ← tex#142 512×512 RGBA16F; u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_blurredTextures[0] ← tex#146 720×450 RGBA8 (render target); u_blurredTextures[1] ← tex#148 360×225 RGBA8 (render target); u_blurredTextures[2] ← tex#150 180×112 RGBA8 (render target); u_blurredTextures[3] ← tex#152 90×56 RGBA8 (render target)
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 6 draw(s) of geometry with more than two triangles

### Pass 55: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#143)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 56: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #144 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 1 (29,628 vertices as triangles)
- ✔ Reads: u_matcap ← tex#142 512×512 RGBA16F; u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_sceneTexture ← tex#143 1440×900 RGBA8 (render target)
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 1 draw(s) of geometry with more than two triangles

### Pass 57: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#143)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 58: downsample (≈)

- ✔ Target: render target 720×450 RGBA8 (tex#145)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#143 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 59: full-screen pass (≈)

- ✔ Target: render target 720×450 RGBA8 (tex#146)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#145 720×450 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 60: downsample (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#147)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#146 720×450 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 61: full-screen pass (≈)

- ✔ Target: render target 360×225 RGBA8 (tex#148)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#147 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 62: downsample (≈)

- ✔ Target: render target 180×113 RGBA8 (tex#149)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#148 360×225 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 63: full-screen pass (≈)

- ✔ Target: render target 180×112 RGBA8 (tex#150)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#149 180×113 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 64: downsample (≈)

- ✔ Target: render target 90×56 RGBA8 (tex#151)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#150 180×112 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 65: full-screen pass (≈)

- ✔ Target: render target 90×56 RGBA8 (tex#152)
- ✔ Programs: program #124 (u_delta, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#151 90×56 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 66: meshes (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #153 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …); program #141 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …)
- ✔ Draws: 7 (207,396 vertices as triangles)
- ✔ Reads: u_matcap ← tex#142 512×512 RGBA16F; u_blueNoiseTexture ← tex#136 128×128 RGBA8; u_blurredTextures[0] ← tex#146 720×450 RGBA8 (render target); u_blurredTextures[1] ← tex#148 360×225 RGBA8 (render target); u_blurredTextures[2] ← tex#150 180×112 RGBA8 (render target); u_blurredTextures[3] ← tex#152 90×56 RGBA8 (render target)
- ✔ Blend off; depth test on, write on
- ≈ Role: meshes, because 7 draw(s) of geometry with more than two triangles

### Pass 67: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#154)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 68: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #122 (u_texture); program #155 (u_viewportResolution, u_domXY, u_domWH, u_bgColor, …)
- ✔ Draws: 2 (6 vertices as triangles)
- ✔ Reads: u_texture ← tex#154 1440×900 RGBA8 (render target)
- ✔ Blend on (SRC_ALPHA, 1-SRC_ALPHA, ONE, 1-SRC_ALPHA); depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 69: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#156)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 70: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#154)
- ✔ Programs: program #157 (u_screenPaintTexelSize, u_amount, u_rgbShift, u_multiplier, …)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#156 1440×900 RGBA8 (render target); u_screenPaintTexture ← tex#167 360×225 RGBA8 (render target); u_blueNoiseTexture ← tex#136 128×128 RGBA8
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 71: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#125)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#154 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 72: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#156)
- ✔ Programs: program #122 (u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#125 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 73: SMAA anti-aliasing (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#158)
- ✔ Programs: program #161 (u_texelSize, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_texture ← tex#156 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: SMAA anti-aliasing, because SMAA textures or names in the program

### Pass 74: SMAA anti-aliasing (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#162)
- ✔ Programs: program #163 (u_texelSize, u_edgesTexture, u_areaTexture, u_searchTexture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_edgesTexture ← tex#158 1440×900 RGBA8 (render target); u_areaTexture ← tex#164 160×560 RGBA8; u_searchTexture ← tex#165 66×33 RGBA8
- ✔ Blend off; depth off
- ≈ Role: SMAA anti-aliasing, because SMAA textures or names in the program

### Pass 75: SMAA anti-aliasing (≈)

- ✔ Target: screen 1440×900
- ✔ Programs: program #166 (u_texelSize, u_weightsTexture, u_texture)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: u_weightsTexture ← tex#162 1440×900 RGBA8 (render target); u_texture ← tex#156 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: SMAA anti-aliasing, because SMAA textures or names in the program

## Programs

| program | own uniforms | samplers | draws |
|---|---|---|---|
| program #166 (u_texelSize, u_weightsTexture, u_texture) | u_texelSize, u_weightsTexture, u_texture | u_weightsTexture, u_texture | 2 |
| program #120 (u_paintTexelSize, u_scrollOffset, u_drawFrom, u_drawTo, …) | u_paintTexelSize, u_scrollOffset, u_drawFrom, u_drawTo, u_pushStrength, u_dissipations, u_vel, u_curlScale, u_curlStrength, u_lowPaintTexture, u_prevPaintTexture | u_lowPaintTexture, u_prevPaintTexture | 2 |
| program #122 (u_texture) | u_texture | u_texture | 20 |
| program #124 (u_delta, u_texture) | u_delta, u_texture | u_texture | 36 |
| program #135 (u_clipScale, u_clipOffset, u_color0, u_color1, …) | u_clipScale, u_clipOffset, u_color0, u_color1, u_aspect, u_smooth, u_blueNoiseTexelSize, u_blueNoiseCoordOffset, u_blueNoiseTexture | u_blueNoiseTexture | 2 |
| program #138 | – | – | 44 |
| program #140 | – | – | 4 |
| program #141 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …) | u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, u_nearRotationList, u_nearColorList, u_nearTransparencyLumaList, u_roughness, u_color, u_blueNoiseTexelSize, u_blueNoiseCoordOffset, u_matcap, u_blueNoiseTexture | u_matcap, u_blueNoiseTexture | 44 |
| program #144 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …) | u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, u_nearRotationList, u_nearColorList, u_nearTransparencyLumaList, u_roughness, u_color, u_blueNoiseTexelSize, u_blueNoiseCoordOffset, u_matcap, u_blueNoiseTexture, u_sceneTexture | u_matcap, u_blueNoiseTexture, u_sceneTexture | 4 |
| program #153 (u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, …) | u_lightPosition, u_selfPositionRadius, u_selfRotation, u_nearPositionRadiusList, u_nearRotationList, u_nearColorList, u_nearTransparencyLumaList, u_roughness, u_color, u_blueNoiseTexelSize, u_blueNoiseCoordOffset, u_blurredTextureSizes, u_matcap, u_blueNoiseTexture, u_blurredTextures | u_matcap, u_blueNoiseTexture, u_blurredTextures[0], u_blurredTextures[1], u_blurredTextures[2], u_blurredTextures[3] | 4 |
| program #155 (u_viewportResolution, u_domXY, u_domWH, u_bgColor, …) | u_viewportResolution, u_domXY, u_domWH, u_bgColor, u_globalRadius | – | 2 |
| program #157 (u_screenPaintTexelSize, u_amount, u_rgbShift, u_multiplier, …) | u_screenPaintTexelSize, u_amount, u_rgbShift, u_multiplier, u_colorMultiplier, u_shade, u_blueNoiseTexelSize, u_blueNoiseCoordOffset, u_texture, u_screenPaintTexture, u_blueNoiseTexture | u_texture, u_screenPaintTexture, u_blueNoiseTexture | 2 |
| program #161 (u_texelSize, u_texture) | u_texelSize, u_texture | u_texture | 2 |
| program #163 (u_texelSize, u_edgesTexture, u_areaTexture, u_searchTexture) | u_texelSize, u_edgesTexture, u_areaTexture, u_searchTexture | u_edgesTexture, u_areaTexture, u_searchTexture | 2 |

Change a value live: `replay.setUniform("<program label or id>", "<uniform>", value)`. Switch a pass off: `replay.setPassEnabled(<pass index>, false)`.

