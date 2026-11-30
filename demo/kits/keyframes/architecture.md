# Architecture & Technique Breakdown: https://threejs.org/examples/webgl_animation_keyframes.html

- **Stack**: three.js 187
- **DOM-to-WebGL sync**: no
- **Scroll**: unknown · static 0, moving 0, fixed 0

## Ordered Render & Post-Processing Chain

2. **scene** → `screen` (79 draws): SkyShader, outline, alpha_0, interiors, alpha, normal, normal, Material_5511, glass_transp, glass_transp, alpha_glass, alpha_glass, Material_5518, Material_5518

## Shaders by Owner / Pass

_No custom shader modules extracted._

## Techniques & Online Research

_No advanced techniques flagged._

## Scalable Synthesis Notes

- Preserve pass order (scene) in modular R3F / Three.js render targets.
