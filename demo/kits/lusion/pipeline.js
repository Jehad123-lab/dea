// The render pipeline of one recorded frame of https://lusion.co, rebuilt by DEA.
// Verified: the order of the passes, the size and type of each render target, and which textures each pass read
// (recorded at the WebGL calls). Inferred: the wiring of samplers to targets below, and the scene hooks for passes
// that drew the site's own meshes with library materials.
import * as THREE from 'three';
import { createMaterial as ShaderMaterialMaterial } from './shaders/ShaderMaterial.js';
import { createMaterial as ShaderMaterial2Material } from './shaders/ShaderMaterial2.js';
import { createMaterial as ShaderMaterial3Material } from './shaders/ShaderMaterial3.js';
import { createMaterial as ShaderMaterial4Material } from './shaders/ShaderMaterial4.js';
import { createMaterial as ShaderMaterial5Material } from './shaders/ShaderMaterial5.js';
import { createMaterial as BlackTunnelMaterialMaterial } from './shaders/BlackTunnelMaterial.js';
import { createMaterial as BlackTunnelMaterial2Material } from './shaders/BlackTunnelMaterial2.js';
import { createMaterial as BlackTunnelMaterial3Material } from './shaders/BlackTunnelMaterial3.js';
import { createMaterial as ShaderMaterial6Material } from './shaders/ShaderMaterial6.js';
import { createMaterial as WhiteTunnelMaterialMaterial } from './shaders/WhiteTunnelMaterial.js';
import { createMaterial as WhiteTunnelMaterial2Material } from './shaders/WhiteTunnelMaterial2.js';
import { createMaterial as RawShaderMaterialMaterial } from './shaders/RawShaderMaterial.js';

export function createPipeline(renderer, hooks = {}) {
  const targets = {
    t7: new THREE.WebGLRenderTarget(360, 225, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t5: new THREE.WebGLRenderTarget(180, 112, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t6: new THREE.WebGLRenderTarget(180, 112, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t65: new THREE.WebGLRenderTarget(1440, 900, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t69: new THREE.WebGLRenderTarget(1440, 900, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t70: new THREE.WebGLRenderTarget(720, 450, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t71: new THREE.WebGLRenderTarget(720, 450, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t72: new THREE.WebGLRenderTarget(360, 225, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t73: new THREE.WebGLRenderTarget(360, 225, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t74: new THREE.WebGLRenderTarget(180, 113, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t75: new THREE.WebGLRenderTarget(180, 112, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t76: new THREE.WebGLRenderTarget(90, 56, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t77: new THREE.WebGLRenderTarget(90, 56, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t78: new THREE.WebGLRenderTarget(1440, 900, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t79: new THREE.WebGLRenderTarget(1440, 900, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t80: new THREE.WebGLRenderTarget(1440, 900, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
    t81: new THREE.WebGLRenderTarget(1440, 900, { type: THREE.UnsignedByteType, depthBuffer: false }), // RGBA8
  };
  const quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quadScene.add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const materials = {
    p30: ShaderMaterialMaterial(),
    p32: ShaderMaterial2Material(),
    p34: ShaderMaterial3Material(),
    p46: ShaderMaterial4Material(),
    p35: ShaderMaterial5Material(),
    p25: BlackTunnelMaterialMaterial(),
    p26: BlackTunnelMaterial2Material(),
    p28: BlackTunnelMaterial3Material(),
    p45: ShaderMaterial6Material(),
    p27: WhiteTunnelMaterialMaterial(),
    p29: WhiteTunnelMaterial2Material(),
    p21: RawShaderMaterialMaterial(),
  };
  const input = (material, wiring) => {
    for (const [sampler, id] of Object.entries(wiring)) if (material.uniforms[sampler] && targets[id]) material.uniforms[sampler].value = targets[id].texture;
  };
  const fullscreen = (material, wiring) => {
    input(material, wiring);
    quad.material = material;
    renderer.render(quadScene, quadCamera);
  };
  const passes = [
    { target: 't7', run: () => hooks.scene?.(renderer, { pass: 1, reads: ["t5","t8"] }) }, // pass 1: RawShaderMaterial → t7 (1 draw): draw your scene here
    { target: 't5', run: () => hooks.scene?.(renderer, { pass: 2, reads: ["t7"] }) }, // pass 2: RawShaderMaterial → t5 (1 draw): draw your scene here
    { target: 't6', run: () => hooks.scene?.(renderer, { pass: 3, reads: ["t5"] }) }, // pass 3: RawShaderMaterial → t6 (1 draw): draw your scene here
    { target: 't5', run: () => hooks.scene?.(renderer, { pass: 4, reads: ["t6"] }) }, // pass 4: RawShaderMaterial → t5 (1 draw): draw your scene here
    { target: 't65', run: () => hooks.scene?.(renderer, { pass: 5, reads: ["t67","t68"] }) }, // pass 5: ShaderMaterial, ShaderMaterial, ShaderMaterial… → t65 (37 draws): draw your scene here (uses materials.p35)
    { target: 't69', run: () => hooks.scene?.(renderer, { pass: 6, reads: ["t65"] }) }, // pass 6: RawShaderMaterial → t69 (1 draw): draw your scene here
    { target: 't65', run: () => hooks.scene?.(renderer, { pass: 7, reads: ["t68","t67","t69"] }) }, // pass 7: ShaderMaterial → t65 (1 draw): draw your scene here (uses materials.p34)
    { target: 't69', run: () => hooks.scene?.(renderer, { pass: 8, reads: ["t65"] }) }, // pass 8: RawShaderMaterial → t69 (1 draw): draw your scene here
    { target: 't70', run: () => hooks.scene?.(renderer, { pass: 9, reads: ["t69"] }) }, // pass 9: RawShaderMaterial → t70 (1 draw): draw your scene here
    { target: 't71', run: () => hooks.scene?.(renderer, { pass: 10, reads: ["t70"] }) }, // pass 10: RawShaderMaterial → t71 (1 draw): draw your scene here
    { target: 't72', run: () => hooks.scene?.(renderer, { pass: 11, reads: ["t71"] }) }, // pass 11: RawShaderMaterial → t72 (1 draw): draw your scene here
    { target: 't73', run: () => hooks.scene?.(renderer, { pass: 12, reads: ["t72"] }) }, // pass 12: RawShaderMaterial → t73 (1 draw): draw your scene here
    { target: 't74', run: () => hooks.scene?.(renderer, { pass: 13, reads: ["t73"] }) }, // pass 13: RawShaderMaterial → t74 (1 draw): draw your scene here
    { target: 't75', run: () => hooks.scene?.(renderer, { pass: 14, reads: ["t74"] }) }, // pass 14: RawShaderMaterial → t75 (1 draw): draw your scene here
    { target: 't76', run: () => hooks.scene?.(renderer, { pass: 15, reads: ["t75"] }) }, // pass 15: RawShaderMaterial → t76 (1 draw): draw your scene here
    { target: 't77', run: () => hooks.scene?.(renderer, { pass: 16, reads: ["t76"] }) }, // pass 16: RawShaderMaterial → t77 (1 draw): draw your scene here
    { target: 't65', run: () => hooks.scene?.(renderer, { pass: 17, reads: ["t68","t67","t71"] }) }, // pass 17: ShaderMaterial, ShaderMaterial → t65 (5 draws): draw your scene here (uses materials.p32)
    { target: 't69', run: () => hooks.scene?.(renderer, { pass: 18, reads: ["t65"] }) }, // pass 18: RawShaderMaterial → t69 (1 draw): draw your scene here
    { target: 't65', run: () => hooks.scene?.(renderer, { pass: 19, reads: ["t68","t67","t69"] }) }, // pass 19: ShaderMaterial → t65 (1 draw): draw your scene here (uses materials.p34)
    { target: 't69', run: () => hooks.scene?.(renderer, { pass: 20, reads: ["t65"] }) }, // pass 20: RawShaderMaterial → t69 (1 draw): draw your scene here
    { target: 't70', run: () => hooks.scene?.(renderer, { pass: 21, reads: ["t69"] }) }, // pass 21: RawShaderMaterial → t70 (1 draw): draw your scene here
    { target: 't71', run: () => hooks.scene?.(renderer, { pass: 22, reads: ["t70"] }) }, // pass 22: RawShaderMaterial → t71 (1 draw): draw your scene here
    { target: 't72', run: () => hooks.scene?.(renderer, { pass: 23, reads: ["t71"] }) }, // pass 23: RawShaderMaterial → t72 (1 draw): draw your scene here
    { target: 't73', run: () => hooks.scene?.(renderer, { pass: 24, reads: ["t72"] }) }, // pass 24: RawShaderMaterial → t73 (1 draw): draw your scene here
    { target: 't74', run: () => hooks.scene?.(renderer, { pass: 25, reads: ["t73"] }) }, // pass 25: RawShaderMaterial → t74 (1 draw): draw your scene here
    { target: 't75', run: () => hooks.scene?.(renderer, { pass: 26, reads: ["t74"] }) }, // pass 26: RawShaderMaterial → t75 (1 draw): draw your scene here
    { target: 't76', run: () => hooks.scene?.(renderer, { pass: 27, reads: ["t75"] }) }, // pass 27: RawShaderMaterial → t76 (1 draw): draw your scene here
    { target: 't77', run: () => hooks.scene?.(renderer, { pass: 28, reads: ["t76"] }) }, // pass 28: RawShaderMaterial → t77 (1 draw): draw your scene here
    { target: 't65', run: () => hooks.scene?.(renderer, { pass: 29, reads: ["t68","t67","t71"] }) }, // pass 29: ShaderMaterial, ShaderMaterial → t65 (7 draws): draw your scene here (uses materials.p32)
    { target: 't78', run: () => hooks.scene?.(renderer, { pass: 30, reads: ["t65"] }) }, // pass 30: RawShaderMaterial → t78 (1 draw): draw your scene here
    { target: 't65', run: () => hooks.scene?.(renderer, { pass: 31, reads: ["t78"] }) }, // pass 31: RawShaderMaterial, RawShaderMaterial → t65 (2 draws): draw your scene here
    { target: 't79', run: () => hooks.scene?.(renderer, { pass: 32, reads: ["t65"] }) }, // pass 32: RawShaderMaterial → t79 (1 draw): draw your scene here
    { target: 't78', run: () => hooks.scene?.(renderer, { pass: 33, reads: ["t79","t7","t67"] }) }, // pass 33: RawShaderMaterial → t78 (1 draw): draw your scene here
    { target: 't65', run: () => hooks.scene?.(renderer, { pass: 34, reads: ["t78"] }) }, // pass 34: RawShaderMaterial → t65 (1 draw): draw your scene here
    { target: 't79', run: () => hooks.scene?.(renderer, { pass: 35, reads: ["t65"] }) }, // pass 35: RawShaderMaterial → t79 (1 draw): draw your scene here
    { target: 't80', run: () => hooks.scene?.(renderer, { pass: 36, reads: ["t79"] }) }, // pass 36: RawShaderMaterial → t80 (1 draw): draw your scene here
    { target: 't81', run: () => hooks.scene?.(renderer, { pass: 37, reads: ["t80","t82","t83"] }) }, // pass 37: RawShaderMaterial → t81 (1 draw): draw your scene here
    { target: null, run: () => hooks.scene?.(renderer, { pass: 38, reads: ["t81","t79"] }) }, // pass 38: RawShaderMaterial → screen (1 draw): draw your scene here
  ];
  return {
    targets,
    materials,
    passes,
    render(time = performance.now() / 1000) {
      for (const m of Object.values(materials)) for (const [k, u] of Object.entries(m.uniforms)) if (/time/i.test(k) && typeof u.value === "number") u.value = time;
      for (const p of passes) {
        renderer.setRenderTarget(p.target ? targets[p.target] ?? null : null);
        p.run();
      }
      renderer.setRenderTarget(null);
    },
  };
}
