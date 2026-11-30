# Architecture & Technique Breakdown: https://www.igloo.inc/

- **Stack**: three.js 165
- **DOM-to-WebGL sync**: yes
- **Scroll**: unknown · static 0, moving 0, fixed 0
- **Network**: 99 requests · 66 3D models · 46 textures · 0 fonts

## Ordered Render & Post-Processing Chain

2. **scene** → `t90` (13 draws): ShaderMaterial with uColor1, uColor2, uIntroColor, uProgress, ShaderMaterial with uProgress, uProgress2, tNoise, tMap, ShaderMaterial with uProgress, uProgress2, uColor1, uColor2, ShaderMaterial with uProgress, uProgress2, tNoise, tMap, ShaderMaterial with tWind, uAlpha, ShaderMaterial with uMousePos, uProgress, uProgress2, tNoise (13 draw(s) into t90: a scene pass) ≈
3. **post** → `t11` (1 draw): ShaderMaterial with tTexture1, tTexture2, uProjMatrix, uViewMatrix (runs after the scene into a render target with one draw) ≈
4. **scene** → `t90` (10 draws): ShaderMaterial with uCount, tTexture1, tTexture2, uMousePos, ShaderMaterial with uShow1, uShow2, tMap, uColor, ShaderMaterial with uShow1, uShow2, tMap, uColor, ShaderMaterial with uShow1, uShow2, tMap, uColor, LineBasicMaterial with uProgress, uAlpha, LineBasicMaterial with uProgress, uAlpha, uScrollAlpha, uIntroMaterialize, ShaderMaterial with uSize, uColor, ShaderMaterial with tNoise, tNumbers, uProgress, uAlpha, ShaderMaterial with uSize, tNums, uColor (10 draw(s) into t90: a scene pass) ≈
5. **grade** → `t91` (1 draw): ShaderMaterial with tDiffuse, tLUT, uLUTSize, uLUTIntensity (final grade / tone mapping pass — it reads tLUT) ≈
6. **scene** → `t99` (6 draws): ShaderMaterial with tScene, uIntro, uColor, ShaderMaterial with tMap, tBlocks, uColor, uColor2, ShaderMaterial with uShow1, uShow2, tMap, uColor, ShaderMaterial with tMap, uColor, uShow, uRand (6 draw(s) into t99: a scene pass) ≈
7. **bloom** → `t100` (1 draw): LuminanceMaterial (bloom / glow threshold pass — it reads threshold) ≈
8. **blur** → `t101` (1 draw): DownsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
9. **blur** → `t102` (1 draw): DownsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
10. **blur** → `t103` (1 draw): DownsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
11. **blur** → `t104` (1 draw): DownsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
12. **blur** → `t105` (1 draw): DownsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
13. **blur** → `t106` (1 draw): DownsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
14. **blur** → `t107` (1 draw): UpsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
15. **blur** → `t108` (1 draw): UpsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
16. **blur** → `t109` (1 draw): UpsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
17. **blur** → `t110` (1 draw): UpsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
18. **blur** → `t111` (1 draw): UpsamplingMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
19. **blur** → `t112` (1 draw): EffectMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
20. **blur** → `t113` (1 draw): EdgeDetectionMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
21. **blur** → `t114` (1 draw): SMAAWeightsMaterial (one of 14 consecutive passes that never upscale, 1440px → 23px: a mip / blur pyramid) ≈
22. **bloom** → `screen` (1 draw): EffectMaterial (bloom / glow threshold pass — it reads luminance) ≈

## Shaders by Owner / Pass

- **MousePosProgressProgress2Shader** (scene): drivers=[clock], samplers=[morphTexture, tNoise, tMap, tWind, tGroundGlow, tTriangles]
- **ProgressProgress2Color1Shader** (scene): drivers=[clock], samplers=[morphTexture, tMap, tTriangles, tNoise]
- **ProgressProgress2NoiseShader** (scene): drivers=[clock], samplers=[morphTexture, tNoise, tMap, tWind, tTriangles]
- **ProgressProgress2NoiseShader2** (scene): drivers=[clock], samplers=[morphTexture, tNoise, tMap, tWind, tTriangles]
- **MapBlocksColorShader** (scene): drivers=[none], samplers=[morphTexture, tMap, tBlocks]
- **MapColorShowShader** (scene): drivers=[none], samplers=[morphTexture, tMap]
- **Show1Show2MapShader** (scene): drivers=[none], samplers=[morphTexture, tMap]
- **Show1Show2MapShader2** (scene): drivers=[none], samplers=[morphTexture, tMap]
- **Show1Show2MapShader3** (scene): drivers=[none], samplers=[morphTexture, tMap]
- **Color1Color2IntroColorShader** (scene): drivers=[none], samplers=[morphTexture]
- **NoiseNumbersProgressShader** (scene, points): drivers=[clock], samplers=[morphTexture, tNoise, tNumbers]
- **SizeNumsColorShader** (scene): drivers=[none], samplers=[morphTexture, tNums]

## Techniques & Online Research

### Ordered WebGL post-processing pipeline
- **Evidence**: 21 passes detected: ShaderMaterial with uColor1, uColor2, uIntroColor, uProgress (scene) → ShaderMaterial with tTexture1, tTexture2, uProjMatrix, uViewMatrix (post) → ShaderMaterial with uCount, tTexture1, tTexture2, uMousePos (scene) → ShaderMaterial with tDiffuse, tLUT, uLUTSize, uLUTIntensity (grade) → ShaderMaterial with tScene, uIntro, uColor (scene) → LuminanceMaterial (bloom) → DownsamplingMaterial (blur) → DownsamplingMaterial (blur)
- **Search query**: `three.js custom postprocessing EffectComposer multi pass bloom tone mapping SMAA`
- **References**:
  - [Building up a basic demo with Three.js - Game development | MDN](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/Building_up_a_basic_demo_with_Three.js): We use Math.sin, ending up with quite an interesting result. This scales the torus, repeating the process, as sin is a periodic function. We're wrapping the scale value in Math.abs, to pass the absolu...
  - [Building up a basic demo with Three.js - Game development | MDN](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/Building_up_a_basic_demo_with_Three.js): # Building up a basic demo with Three.js A typical 3D scene in a game — even the simplest one — contains standard items like shapes located in a coordinate system, a camera to view it, lights and mate...
  - [Three js - Glossary | MDN](https://developer.mozilla.org/en-US/docs/Glossary/Three_js): # Three js three.js is a JavaScript-based WebGL engine that can run GPU-powered games and other graphics-powered apps straight from the browser. The three.js library provides many features and APIs fo...

### DOM-to-WebGL quad synchronization
- **Evidence**: Full-screen / quad shaders sampling DOM or UFX textures
- **Search query**: `sync DOM elements with WebGL Three.js quads scroll shader Codrops`
- **References**:
  - [Building up a basic demo with Three.js - Game development | MDN](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/Building_up_a_basic_demo_with_Three.js): ## Renderer A renderer is a tool that displays scenes right in your browser. There are a few renderers: WebGL is the default, and others include WebGPU, Canvas, SVG, CSS, and DOM. They differ in how e...
  - [Building up a basic demo with Three.js - Game development | MDN](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/Building_up_a_basic_demo_with_Three.js): ## Summary Now you know the basics of Three.js; happy experimentation! You can continue reading the 3D Games on the Web documentation if you want to learn more. You could also try learning WebGL and W...
  - [Three js - Glossary | MDN](https://developer.mozilla.org/en-US/docs/Glossary/Three_js): # Three js three.js is a JavaScript-based WebGL engine that can run GPU-powered games and other graphics-powered apps straight from the browser. The three.js library provides many features and APIs fo...

### GPU particle / point-cloud simulation
- **Evidence**: Point-cloud shader(s): NoiseNumbersProgressShader
- **Search query**: `Three.js FBO GPGPU particles ping pong render target tutorial`

## Scalable Synthesis Notes

- Preserve pass order (scene → post → scene → grade → scene → bloom) in modular R3F / Three.js render targets.
- Keep text/layout semantic in React/Next.js HTML for accessibility and responsiveness, and bind WebGL planes via ResizeObserver/getBoundingClientRect.
