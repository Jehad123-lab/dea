# Render graph of https://www.igloo.inc/

Recorded live by DEA: 2 consecutive frames of the site's WebGL2 context (1440×900 drawing buffer), every call with its arguments, and every buffer, texture, program and render target as it was when the frames began. The replay (`replay/replay.js`) runs exactly these calls, so it draws what the site drew.

✔ Verified = read from the recording (target, programs, draws, inputs, blend, depth). ≈ Inferred = the role DEA reads from those facts, with why.

## Frame 1: 21 passes, 47 draws

### Pass 0: meshes (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#499)
- ✔ Programs: program #228 (uColor1, uColor2, uIntroColor, uProgress); program #234 (uProgress, uProgress2, uAlpha, tNoise, …); program #236 (uProgress, uProgress2, uColor1, uColor2, …); program #238 (uProgress, uProgress2, uAlpha, tNoise, …); program #240 (uAlpha, tWind); program #242 (uMousePos, uProgress, uProgress2, uAlpha, …)
- ✔ Draws: 13 (116,028 vertices as triangles)
- ✔ Reads: tNoise ← tex#136 32×32 0x8e8d; tMap ← tex#155 2048×2048 0x8e8d; tWind ← tex#133 256×256 0x8e8d; tTriangles ← tex#135 512×512 0x8e8d; tMap ← tex#144 2048×2048 0x8e8d; tMap ← tex#154 2048×2048 0x8e8d; tGroundGlow ← tex#152 1024×1024 0x8e8d
- ✔ Blend on (SRC_ALPHA, 1-SRC_ALPHA, ONE, 1-SRC_ALPHA); depth test on, write on
- ≈ Role: meshes, because 13 draw(s) of geometry with more than two triangles

### Pass 1: downsample (≈)

- ✔ Target: render target 36×36 RGBA32F (tex#12)
- ✔ Programs: program #243 (tTexture1, tTexture2)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: tTexture1 ← tex#19 36×36 RGBA32F (render target); tTexture2 ← tex#20 36×36 RGBA32F
- ✔ Blend off; depth test on, write on
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 2: points (particles) (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#499)
- ✔ Programs: program #244 (uAlpha, tTexture1); program #247 (uShow1, uShow2, uColor, uBlink, …); program #249 (uShow1, uShow2, uColor, uBlink, …); program #252 (uShow1, uShow2, uColor, uBlink, …); program #254 (uProgress, uAlpha, diffuse, opacity); program #256 (uAlpha, uScrollAlpha, uIntroMaterialize, diffuse, …); program #257 (uSize, uColor); program #258 (uProgress, tNumbers); program #259 (uSize, uColor, tNums)
- ✔ Draws: 10 (8,178 vertices as triangles, 5,406 vertices as lines, 257 vertices as points)
- ✔ Reads: tTexture1 ← tex#12 36×36 RGBA32F (render target); tMap ← tex#43 512×1024 RGBA8; tNumbers ← tex#157 32×1024 0x8e8d; tNums ← tex#151 280×36 RGBA8
- ✔ Blend on (SRC_ALPHA, 1-SRC_ALPHA, ONE, 1-SRC_ALPHA); depth test on, write off
- ≈ Role: points (particles), because 2 draw(s) of gl.POINTS

### Pass 3: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#497)
- ✔ Programs: program #501 (uLUTSize, uLUTIntensity, uGradientAlpha, tDiffuse, …)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: tDiffuse ← tex#499 1440×900 RGBA16F (render target); tLUT ← tex#502 32×32 RGBA16F
- ✔ Blend off; depth test on, write on
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 4: meshes (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#515)
- ✔ Programs: program #39 (uIntro, uColor, tScene); program #86 (uColor, uShow, uRand, tMap, …); program #90 (uShow1, uShow2, uColor, tMap); program #95 (uColor, uShow, uRand, uActive, …)
- ✔ Draws: 6 (195 vertices as triangles)
- ✔ Reads: tScene ← tex#497 1440×900 RGBA16F (render target); tMap ← tex#41 128×128 RGBA8; tBlocks ← tex#42 1024×1024 RGBA8; tMap ← tex#43 512×1024 RGBA8; tMap ← tex#44 64×128 RGBA8
- ✔ Blend on (SRC_ALPHA, 1-SRC_ALPHA, ONE, 1-SRC_ALPHA); depth off
- ≈ Role: meshes, because 6 draw(s) of geometry with more than two triangles

### Pass 5: bloom / blur (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#517)
- ✔ Programs: LuminanceMaterial #520 (threshold, smoothing, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#515 1440×900 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 6: bloom (downsample) (≈)

- ✔ Target: render target 720×450 RGBA16F (tex#521)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#517 1440×900 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 7: bloom (downsample) (≈)

- ✔ Target: render target 360×225 RGBA16F (tex#523)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#521 720×450 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 8: bloom (downsample) (≈)

- ✔ Target: render target 180×113 RGBA16F (tex#524)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#523 360×225 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 9: bloom (downsample) (≈)

- ✔ Target: render target 90×57 RGBA16F (tex#525)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#524 180×113 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 10: bloom (downsample) (≈)

- ✔ Target: render target 45×29 RGBA16F (tex#526)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#525 90×57 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 11: bloom (downsample) (≈)

- ✔ Target: render target 23×15 RGBA16F (tex#527)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#526 45×29 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 12: bloom / blur (≈)

- ✔ Target: render target 45×29 RGBA16F (tex#528)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#527 23×15 RGBA16F (render target); supportBuffer ← tex#526 45×29 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 13: bloom / blur (≈)

- ✔ Target: render target 90×57 RGBA16F (tex#530)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#528 45×29 RGBA16F (render target); supportBuffer ← tex#525 90×57 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 14: bloom / blur (≈)

- ✔ Target: render target 180×113 RGBA16F (tex#531)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#530 90×57 RGBA16F (render target); supportBuffer ← tex#524 180×113 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 15: bloom / blur (≈)

- ✔ Target: render target 360×225 RGBA16F (tex#532)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#531 180×113 RGBA16F (render target); supportBuffer ← tex#523 360×225 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 16: bloom / blur (≈)

- ✔ Target: render target 720×450 RGBA16F (tex#533)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#532 360×225 RGBA16F (render target); supportBuffer ← tex#521 720×450 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 17: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#534)
- ✔ Programs: EffectMaterial #536 (e0BlendOpacity, e0Intensity, inputBuffer, e0Map)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#515 1440×900 RGBA16F (render target); e0Map ← tex#533 720×450 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 18: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#537)
- ✔ Programs: EdgeDetectionMaterial #538 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#534 1440×900 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 19: SMAA anti-aliasing (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#539)
- ✔ Programs: SMAAWeightsMaterial #540 (texelSize, resolution, inputBuffer, areaTexture, …)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#537 1440×900 RGBA8 (render target); areaTexture ← tex#541 160×560 RGBA8; searchTexture ← tex#542 64×16 RGBA8
- ✔ Blend off; depth off
- ≈ Role: SMAA anti-aliasing, because SMAA textures or names in the program

### Pass 20: composite to screen (≈)

- ✔ Target: screen 1440×900
- ✔ Programs: EffectMaterial #543 (texelSize, e0BlendOpacity, inputBuffer, e0WeightMap)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#534 1440×900 RGBA16F (render target); e0WeightMap ← tex#539 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: composite to screen, because a full-screen draw into the canvas

## Frame 2: 21 passes, 47 draws

### Pass 21: meshes (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#497)
- ✔ Programs: program #228 (uColor1, uColor2, uIntroColor, uProgress); program #234 (uProgress, uProgress2, uAlpha, tNoise, …); program #236 (uProgress, uProgress2, uColor1, uColor2, …); program #238 (uProgress, uProgress2, uAlpha, tNoise, …); program #240 (uAlpha, tWind); program #242 (uMousePos, uProgress, uProgress2, uAlpha, …)
- ✔ Draws: 13 (116,028 vertices as triangles)
- ✔ Reads: tNoise ← tex#136 32×32 0x8e8d; tMap ← tex#155 2048×2048 0x8e8d; tWind ← tex#133 256×256 0x8e8d; tTriangles ← tex#135 512×512 0x8e8d; tMap ← tex#144 2048×2048 0x8e8d; tMap ← tex#154 2048×2048 0x8e8d; tGroundGlow ← tex#152 1024×1024 0x8e8d
- ✔ Blend on (SRC_ALPHA, 1-SRC_ALPHA, ONE, 1-SRC_ALPHA); depth test on, write on
- ≈ Role: meshes, because 13 draw(s) of geometry with more than two triangles

### Pass 22: downsample (≈)

- ✔ Target: render target 36×36 RGBA32F (tex#19)
- ✔ Programs: program #243 (tTexture1, tTexture2)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: tTexture1 ← tex#12 36×36 RGBA32F (render target); tTexture2 ← tex#13 36×36 RGBA32F
- ✔ Blend off; depth test on, write on
- ≈ Role: downsample, because a full-screen draw into a target half the size of the previous one

### Pass 23: points (particles) (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#497)
- ✔ Programs: program #244 (uAlpha, tTexture1); program #247 (uShow1, uShow2, uColor, uBlink, …); program #249 (uShow1, uShow2, uColor, uBlink, …); program #252 (uShow1, uShow2, uColor, uBlink, …); program #254 (uProgress, uAlpha, diffuse, opacity); program #256 (uAlpha, uScrollAlpha, uIntroMaterialize, diffuse, …); program #257 (uSize, uColor); program #258 (uProgress, tNumbers); program #259 (uSize, uColor, tNums)
- ✔ Draws: 10 (8,178 vertices as triangles, 5,406 vertices as lines, 257 vertices as points)
- ✔ Reads: tTexture1 ← tex#19 36×36 RGBA32F (render target); tMap ← tex#43 512×1024 RGBA8; tNumbers ← tex#157 32×1024 0x8e8d; tNums ← tex#151 280×36 RGBA8
- ✔ Blend on (SRC_ALPHA, 1-SRC_ALPHA, ONE, 1-SRC_ALPHA); depth test on, write off
- ≈ Role: points (particles), because 2 draw(s) of gl.POINTS

### Pass 24: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#499)
- ✔ Programs: program #501 (uLUTSize, uLUTIntensity, uGradientAlpha, tDiffuse, …)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: tDiffuse ← tex#497 1440×900 RGBA16F (render target); tLUT ← tex#502 32×32 RGBA16F
- ✔ Blend off; depth test on, write on
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 25: meshes (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#515)
- ✔ Programs: program #39 (uIntro, uColor, tScene); program #86 (uColor, uShow, uRand, tMap, …); program #90 (uShow1, uShow2, uColor, tMap); program #95 (uColor, uShow, uRand, uActive, …)
- ✔ Draws: 6 (195 vertices as triangles)
- ✔ Reads: tScene ← tex#499 1440×900 RGBA16F (render target); tMap ← tex#41 128×128 RGBA8; tBlocks ← tex#42 1024×1024 RGBA8; tMap ← tex#43 512×1024 RGBA8; tMap ← tex#44 64×128 RGBA8
- ✔ Blend on (SRC_ALPHA, 1-SRC_ALPHA, ONE, 1-SRC_ALPHA); depth off
- ≈ Role: meshes, because 6 draw(s) of geometry with more than two triangles

### Pass 26: bloom / blur (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#517)
- ✔ Programs: LuminanceMaterial #520 (threshold, smoothing, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#515 1440×900 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 27: bloom (downsample) (≈)

- ✔ Target: render target 720×450 RGBA16F (tex#521)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#517 1440×900 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 28: bloom (downsample) (≈)

- ✔ Target: render target 360×225 RGBA16F (tex#523)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#521 720×450 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 29: bloom (downsample) (≈)

- ✔ Target: render target 180×113 RGBA16F (tex#524)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#523 360×225 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 30: bloom (downsample) (≈)

- ✔ Target: render target 90×57 RGBA16F (tex#525)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#524 180×113 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 31: bloom (downsample) (≈)

- ✔ Target: render target 45×29 RGBA16F (tex#526)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#525 90×57 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 32: bloom (downsample) (≈)

- ✔ Target: render target 23×15 RGBA16F (tex#527)
- ✔ Programs: DownsamplingMaterial #522 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#526 45×29 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom (downsample), because bloom or blur names in the program

### Pass 33: bloom / blur (≈)

- ✔ Target: render target 45×29 RGBA16F (tex#528)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#527 23×15 RGBA16F (render target); supportBuffer ← tex#526 45×29 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 34: bloom / blur (≈)

- ✔ Target: render target 90×57 RGBA16F (tex#530)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#528 45×29 RGBA16F (render target); supportBuffer ← tex#525 90×57 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 35: bloom / blur (≈)

- ✔ Target: render target 180×113 RGBA16F (tex#531)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#530 90×57 RGBA16F (render target); supportBuffer ← tex#524 180×113 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 36: bloom / blur (≈)

- ✔ Target: render target 360×225 RGBA16F (tex#532)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#531 180×113 RGBA16F (render target); supportBuffer ← tex#523 360×225 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 37: bloom / blur (≈)

- ✔ Target: render target 720×450 RGBA16F (tex#533)
- ✔ Programs: UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#532 360×225 RGBA16F (render target); supportBuffer ← tex#521 720×450 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: bloom / blur, because bloom or blur names in the program

### Pass 38: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA16F (tex#534)
- ✔ Programs: EffectMaterial #536 (e0BlendOpacity, e0Intensity, inputBuffer, e0Map)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#515 1440×900 RGBA16F (render target); e0Map ← tex#533 720×450 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 39: full-screen pass (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#537)
- ✔ Programs: EdgeDetectionMaterial #538 (texelSize, inputBuffer)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#534 1440×900 RGBA16F (render target)
- ✔ Blend off; depth off
- ≈ Role: full-screen pass, because a full-screen draw into a render target

### Pass 40: SMAA anti-aliasing (≈)

- ✔ Target: render target 1440×900 RGBA8 (tex#539)
- ✔ Programs: SMAAWeightsMaterial #540 (texelSize, resolution, inputBuffer, areaTexture, …)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#537 1440×900 RGBA8 (render target); areaTexture ← tex#541 160×560 RGBA8; searchTexture ← tex#542 64×16 RGBA8
- ✔ Blend off; depth off
- ≈ Role: SMAA anti-aliasing, because SMAA textures or names in the program

### Pass 41: composite to screen (≈)

- ✔ Target: screen 1440×900
- ✔ Programs: EffectMaterial #543 (texelSize, e0BlendOpacity, inputBuffer, e0WeightMap)
- ✔ Draws: 1 (3 vertices as triangles)
- ✔ Reads: inputBuffer ← tex#534 1440×900 RGBA16F (render target); e0WeightMap ← tex#539 1440×900 RGBA8 (render target)
- ✔ Blend off; depth off
- ≈ Role: composite to screen, because a full-screen draw into the canvas

## Programs

| program | own uniforms | samplers | draws |
|---|---|---|---|
| EffectMaterial #543 (texelSize, e0BlendOpacity, inputBuffer, e0WeightMap) | texelSize, e0BlendOpacity, inputBuffer, e0WeightMap | inputBuffer, e0WeightMap | 2 |
| program #228 (uColor1, uColor2, uIntroColor, uProgress) | uColor1, uColor2, uIntroColor, uProgress | – | 2 |
| program #234 (uProgress, uProgress2, uAlpha, tNoise, …) | uProgress, uProgress2, uAlpha, tNoise, tMap, tWind, tTriangles | tNoise, tMap, tWind, tTriangles | 2 |
| program #236 (uProgress, uProgress2, uColor1, uColor2, …) | uProgress, uProgress2, uColor1, uColor2, uAlpha, tMap, tTriangles, tNoise | tMap, tTriangles, tNoise | 6 |
| program #238 (uProgress, uProgress2, uAlpha, tNoise, …) | uProgress, uProgress2, uAlpha, tNoise, tMap, tWind, tTriangles | tNoise, tMap, tWind, tTriangles | 10 |
| program #240 (uAlpha, tWind) | uAlpha, tWind | tWind | 4 |
| program #242 (uMousePos, uProgress, uProgress2, uAlpha, …) | uMousePos, uProgress, uProgress2, uAlpha, tNoise, tMap, tWind, tGroundGlow, tTriangles | tNoise, tMap, tWind, tGroundGlow, tTriangles | 2 |
| program #243 (tTexture1, tTexture2) | tTexture1, tTexture2 | tTexture1, tTexture2 | 2 |
| program #244 (uAlpha, tTexture1) | uAlpha, tTexture1 | tTexture1 | 2 |
| program #247 (uShow1, uShow2, uColor, uBlink, …) | uShow1, uShow2, uColor, uBlink, tMap | tMap | 4 |
| program #249 (uShow1, uShow2, uColor, uBlink, …) | uShow1, uShow2, uColor, uBlink, tMap | tMap | 2 |
| program #252 (uShow1, uShow2, uColor, uBlink, …) | uShow1, uShow2, uColor, uBlink, tMap | tMap | 2 |
| program #254 (uProgress, uAlpha, diffuse, opacity) | uProgress, uAlpha, diffuse, opacity | – | 2 |
| program #256 (uAlpha, uScrollAlpha, uIntroMaterialize, diffuse, …) | uAlpha, uScrollAlpha, uIntroMaterialize, diffuse, opacity | – | 2 |
| program #257 (uSize, uColor) | uSize, uColor | – | 2 |
| program #258 (uProgress, tNumbers) | uProgress, tNumbers | tNumbers | 2 |
| program #259 (uSize, uColor, tNums) | uSize, uColor, tNums | tNums | 2 |
| program #501 (uLUTSize, uLUTIntensity, uGradientAlpha, tDiffuse, …) | uLUTSize, uLUTIntensity, uGradientAlpha, tDiffuse, tLUT | tDiffuse, tLUT | 2 |
| program #39 (uIntro, uColor, tScene) | uIntro, uColor, tScene | tScene | 2 |
| program #86 (uColor, uShow, uRand, tMap, …) | uColor, uShow, uRand, tMap, tBlocks | tMap, tBlocks | 2 |
| program #90 (uShow1, uShow2, uColor, tMap) | uShow1, uShow2, uColor, tMap | tMap | 6 |
| program #95 (uColor, uShow, uRand, uActive, …) | uColor, uShow, uRand, uActive, tMap | tMap | 2 |
| LuminanceMaterial #520 (threshold, smoothing, inputBuffer) | threshold, smoothing, inputBuffer | inputBuffer | 2 |
| DownsamplingMaterial #522 (texelSize, inputBuffer) | texelSize, inputBuffer | inputBuffer | 12 |
| UpsamplingMaterial #529 (texelSize, radius, inputBuffer, supportBuffer) | texelSize, radius, inputBuffer, supportBuffer | inputBuffer, supportBuffer | 10 |
| EffectMaterial #536 (e0BlendOpacity, e0Intensity, inputBuffer, e0Map) | e0BlendOpacity, e0Intensity, inputBuffer, e0Map | inputBuffer, e0Map | 2 |
| EdgeDetectionMaterial #538 (texelSize, inputBuffer) | texelSize, inputBuffer | inputBuffer | 2 |
| SMAAWeightsMaterial #540 (texelSize, resolution, inputBuffer, areaTexture, …) | texelSize, resolution, inputBuffer, areaTexture, searchTexture | inputBuffer, areaTexture, searchTexture | 2 |

Change a value live: `replay.setUniform("<program label or id>", "<uniform>", value)`. Switch a pass off: `replay.setPassEnabled(<pass index>, false)`.

