# Architecture & Technique Breakdown: https://lusion.co

- **Stack**: three.js 158
- **DOM-to-WebGL sync**: yes (pass 32 places its quad from a DOM rectangle (u_domxy, u_domwh))
- **Scroll**: wheel (wheelRatio 127.18) · static 96, moving 1225, fixed 9 · the window stayed at 0 px after scrolling a screen: the page does not scroll natively; a 400 px wheel moved div.footer-address-line-wrapper by 50872 px (its layout changed): a virtual scroll moves the content, not the window
- **Network**: 127 requests · 1 3D models · 1 textures · 6 fonts

## Ordered Render & Post-Processing Chain

2. **distortion** → `t7` (1 draw): RawShaderMaterial (screen paint / pointer distortion pass — it reads u_lowPaintTexture) ≈
3. **blur** → `t5` (1 draw): RawShaderMaterial (one of 3 consecutive passes that never upscale, 360px → 180px: a mip / blur pyramid) ≈
4. **blur** → `t6` (1 draw): RawShaderMaterial (one of 3 consecutive passes that never upscale, 360px → 180px: a mip / blur pyramid) ≈
5. **blur** → `t5` (1 draw): RawShaderMaterial (one of 3 consecutive passes that never upscale, 360px → 180px: a mip / blur pyramid) ≈
6. **scene** → `t65` (37 draws): ShaderMaterial, ShaderMaterial, ShaderMaterial, ShaderMaterial (37 draw(s) into t65: a scene pass) ≈
7. **post** → `t69` (1 draw): RawShaderMaterial (runs after the scene into a render target with one draw) ≈
8. **post** → `t65` (1 draw): ShaderMaterial (runs after the scene into a render target with one draw) ≈
9. **post** → `t69` (1 draw): RawShaderMaterial (runs after the scene into a render target with one draw) ≈
10. **blur** → `t70` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
11. **blur** → `t71` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
12. **blur** → `t72` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
13. **blur** → `t73` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
14. **blur** → `t74` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
15. **blur** → `t75` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
16. **blur** → `t76` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
17. **blur** → `t77` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
18. **scene** → `t65` (5 draws): ShaderMaterial, ShaderMaterial (5 draw(s) into t65: a scene pass) ≈
19. **post** → `t69` (1 draw): RawShaderMaterial (runs after the scene into a render target with one draw) ≈
20. **post** → `t65` (1 draw): ShaderMaterial (runs after the scene into a render target with one draw) ≈
21. **post** → `t69` (1 draw): RawShaderMaterial (runs after the scene into a render target with one draw) ≈
22. **blur** → `t70` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
23. **blur** → `t71` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
24. **blur** → `t72` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
25. **blur** → `t73` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
26. **blur** → `t74` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
27. **blur** → `t75` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
28. **blur** → `t76` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
29. **blur** → `t77` (1 draw): RawShaderMaterial (one of 8 consecutive passes that never upscale, 1440px → 90px: a mip / blur pyramid) ≈
30. **scene** → `t65` (7 draws): ShaderMaterial, ShaderMaterial (7 draw(s) into t65: a scene pass) ≈
31. **post** → `t78` (1 draw): RawShaderMaterial (runs after the scene into a render target with one draw) ≈

## Shaders by Owner / Pass

- **ShaderMaterial** (scene): drivers=[clock], samplers=[u_matcap, u_blueNoiseTexture, u_sceneTexture, u_blurredTextures]
- **ShaderMaterial2** (scene): drivers=[clock], samplers=[u_matcap, u_blueNoiseTexture, u_sceneTexture, u_blurredTextures]
- **ShaderMaterial3** (scene): drivers=[clock], samplers=[u_matcap, u_blueNoiseTexture, u_sceneTexture, u_blurredTextures]
- **ShaderMaterial4** (scene): drivers=[clock, viewport], samplers=[u_texture, u_depthTexture, u_blueNoiseTexture]
- **ShaderMaterial5** (scene): drivers=[viewport], samplers=[u_screenPaintTexture, u_blueNoiseTexture]
- **BlackTunnelMaterial** (scene): drivers=[clock], samplers=[u_animationPositionTexture, u_animationOrientTexture, u_blackTunnelTexture, u_matcapTexture, u_envTexture, u_armbTexture, u_norTexture]
- **BlackTunnelMaterial2** (scene): drivers=[clock], samplers=[u_animationPositionTexture, u_animationOrientTexture, u_blackTunnelTexture, u_matcapTexture, u_envTexture, u_armbTexture, u_norTexture]
- **BlackTunnelMaterial3** (scene): drivers=[clock], samplers=[u_animationPositionTexture, u_animationOrientTexture, u_blackTunnelTexture, u_matcapTexture, u_envTexture, u_armbTexture, u_norTexture]
- **ShaderMaterial6** (scene): drivers=[viewport, clock], samplers=[u_screenPaintTexture, u_texture, u_blueNoiseTexture]
- **WhiteTunnelMaterial** (scene): drivers=[clock], samplers=[u_animationPositionTexture, u_animationOrientTexture, u_matcapTexture, u_envTexture, u_armbTexture, u_norTexture]
- **WhiteTunnelMaterial2** (scene): drivers=[clock], samplers=[u_animationPositionTexture, u_animationOrientTexture, u_matcapTexture, u_envTexture, u_armbTexture, u_norTexture]
- **RawShaderMaterial** (post, fullscreen): drivers=[viewport], samplers=[none]

## Techniques & Online Research

### Ordered WebGL post-processing pipeline
- **Evidence**: 38 passes detected: RawShaderMaterial (distortion) → RawShaderMaterial (blur) → RawShaderMaterial (blur) → RawShaderMaterial (blur) → ShaderMaterial (scene) → RawShaderMaterial (post) → ShaderMaterial (post) → RawShaderMaterial (post)
- **Search query**: `three.js custom postprocessing EffectComposer multi pass bloom tone mapping SMAA`
- **References**:
  - [Building up a basic demo with Three.js - Game development | MDN](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/Building_up_a_basic_demo_with_Three.js): We use Math.sin, ending up with quite an interesting result. This scales the torus, repeating the process, as sin is a periodic function. We're wrapping the scale value in Math.abs, to pass the absolu...
  - [Building up a basic demo with Three.js - Game development | MDN](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/Building_up_a_basic_demo_with_Three.js): # Building up a basic demo with Three.js A typical 3D scene in a game — even the simplest one — contains standard items like shapes located in a coordinate system, a camera to view it, lights and mate...
  - [Three js - Glossary | MDN](https://developer.mozilla.org/en-US/docs/Glossary/Three_js): # Three js three.js is a JavaScript-based WebGL engine that can run GPU-powered games and other graphics-powered apps straight from the browser. The three.js library provides many features and APIs fo...

### DOM-to-WebGL quad synchronization
- **Evidence**: pass 32 places its quad from a DOM rectangle (u_domxy, u_domwh)
- **Search query**: `sync DOM elements with WebGL Three.js quads scroll shader Codrops`
- **References**:
  - [Building up a basic demo with Three.js - Game development | MDN](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/Building_up_a_basic_demo_with_Three.js): ## Renderer A renderer is a tool that displays scenes right in your browser. There are a few renderers: WebGL is the default, and others include WebGPU, Canvas, SVG, CSS, and DOM. They differ in how e...
  - [Building up a basic demo with Three.js - Game development | MDN](https://developer.mozilla.org/en-US/docs/Games/Techniques/3D_on_the_web/Building_up_a_basic_demo_with_Three.js): ## Summary Now you know the basics of Three.js; happy experimentation! You can continue reading the 3D Games on the Web documentation if you want to learn more. You could also try learning WebGL and W...
  - [Three js - Glossary | MDN](https://developer.mozilla.org/en-US/docs/Glossary/Three_js): # Three js three.js is a JavaScript-based WebGL engine that can run GPU-powered games and other graphics-powered apps straight from the browser. The three.js library provides many features and APIs fo...

### Virtual / damped scroll physics
- **Evidence**: mechanism=wheel, wheelRatio=127.18, moving=1225
- **Search query**: `Lenis smooth scroll React Three Fiber useScroll motion/react architecture`

## Scalable Synthesis Notes

- Use Lenis for smooth wheel damping paired with motion/react useScroll + useTransform instead of fixed-pixel absolute positioning.
- Preserve pass order (distortion → blur → blur → blur → scene → post) in modular R3F / Three.js render targets.
- Keep text/layout semantic in React/Next.js HTML for accessibility and responsiveness, and bind WebGL planes via ResizeObserver/getBoundingClientRect.
