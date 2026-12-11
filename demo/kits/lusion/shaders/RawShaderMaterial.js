// RawShaderMaterial: a shader program from the site, rebuilt by DEA.
// Verified: the GLSL below is exactly what the site compiled (three.js chunks already expanded), so it runs as a
// RawShaderMaterial with no changes. Inferred: uniform starting values marked "guess" and the geometry.
import * as THREE from 'three';

export const vertexShader = /* glsl */ `#version 300 es
#define SHADER_TYPE RawShaderMaterial
#define SHADER_NAME 
precision highp float;
			precision highp int;
			#define IS_WEBGL2 true
		
				precision mediump sampler2DArray;
				#define attribute in
				#define varying out
				#define texture2D texture
			#define GLSLIFY 1
attribute vec3 position;varying vec2 v_uv;uniform vec2 u_viewportResolution;uniform vec2 u_domXY;uniform vec2 u_domWH;void main(){v_uv=position.xy*0.5+0.5;v_uv.y=1.0-v_uv.y;v_uv=(v_uv*u_viewportResolution-u_domXY-u_domWH*0.5);v_uv=(v_uv+u_domWH*0.5)/u_domWH;gl_Position=vec4(position,1.0);}`;

export const fragmentShader = /* glsl */ `#version 300 es
#define SHADER_TYPE RawShaderMaterial
#define SHADER_NAME 
precision highp float;
			precision highp int;
			#define IS_WEBGL2 true
		
				#define varying in
				out highp vec4 pc_fragColor;
				#define gl_FragColor pc_fragColor
				#define gl_FragDepthEXT gl_FragDepth
				#define texture2D texture
				#define textureCube texture
				#define texture2DProj textureProj
				#define texture2DLodEXT textureLod
				#define texture2DProjLodEXT textureProjLod
				#define textureCubeLodEXT textureLod
				#define texture2DGradEXT textureGrad
				#define texture2DProjGradEXT textureProjGrad
				#define textureCubeGradEXT textureGrad
			#define GLSLIFY 1
uniform vec3 u_bgColor;uniform vec2 u_aspect;uniform vec2 u_domWH;uniform float u_globalRadius;varying vec2 v_uv;float linearStep(float edge0,float edge1,float x){return clamp((x-edge0)/(edge1-edge0),0.0,1.0);}float sdRoundedBox(in vec2 p,in vec2 b,in float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.0)+length(max(q,0.0))-r;}float getRoundedCornerMask(vec2 uv,vec2 size,float radius,float ratio){vec2 halfSize=size*0.5;float maxDist=length(halfSize);float minSize=min(halfSize.x,halfSize.y);float maxSize=max(halfSize.x,halfSize.y);float t=ratio*maxDist;radius=mix(minSize*linearStep(0.,minSize,t),radius,linearStep(maxSize,maxDist,t));halfSize=min(halfSize,vec2(t));float d=sdRoundedBox((uv-.5)*size,halfSize,radius);return smoothstep(0.,0.-fwidth(d),d);}void main(){float mask=1.-getRoundedCornerMask(v_uv,u_domWH,u_globalRadius,1.0);gl_FragColor.rgb=u_bgColor;gl_FragColor.a=mask;}`;

/** Textures this program samples, with the wrap and filter the site used. */
export const textures = {

};

export function createMaterial(overrides = {}) {
  const loader = new THREE.TextureLoader();
  const tex = (t) => {
    const x = loader.load(t.file);
    x.wrapS = x.wrapT = THREE[t.wrap];
    x.minFilter = THREE[t.minFilter];
    x.magFilter = THREE[t.magFilter];
    return x;
  };
  return new THREE.RawShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    uniforms: {
      u_viewportResolution: { value: new THREE.Vector2(1440, 900) }, // vec2: ✔ last value seen on the site (live trace), set by hoisted.CUO_IjfL.js:4186:2229 (assigns .value); uploaded by hoisted.CUO_IjfL.js:3531:9579 (SingleUniform.setValueV2f [as setValue])
      u_domXY: { value: new THREE.Vector2(72, -401.2187) }, // vec2: ✔ last value seen on the site (live trace), set by hoisted.CUO_IjfL.js:3531:9579 (SingleUniform.setValueV2f [as setValue])
      u_domWH: { value: new THREE.Vector2(1296, 651.2188) }, // vec2: ✔ last value seen on the site (live trace), set by hoisted.CUO_IjfL.js:3531:9579 (SingleUniform.setValueV2f [as setValue])
      u_bgColor: { value: new THREE.Vector3(0.9412, 0.9451, 0.9804) }, // vec3: ✔ last value seen on the site (live trace), set by hoisted.CUO_IjfL.js:4186:2324 (assigns .value); uploaded by hoisted.CUO_IjfL.js:3531:9926 (SingleUniform.setValueV3f [as setValue])
      u_aspect: { value: new THREE.Vector2(0, 0) }, // vec2: not seen: a guess
      u_globalRadius: { value: 20 }, // float: ✔ last value seen on the site (live trace), set by hoisted.CUO_IjfL.js:4186:12405 (assigns .value); uploaded by hoisted.CUO_IjfL.js:3531:9458 (SingleUniform.setValueV1f [as setValue])
      ...overrides,
    },
  });
}

/** What moves each uniform on the site. Apply every frame with update(material, state). */
export const drivers = {
  u_viewportResolution: {"kind":"viewport","of":"size"}, // ≈ inferred from the live trace (values against clock, scroll, pointer)
  u_aspect: {"kind":"viewport","of":"aspect"}, // ≈ inferred from the live trace (values against clock, scroll, pointer)
};

/** state: { time (s), scrollY (px), pointer: { x, y } (px), width, height } */
export function update(material, state) {
  for (const [k, d] of Object.entries(drivers)) {
    const u = material.uniforms[k];
    if (!u) continue;
    if (d.kind === 'viewport' && d.of === 'size' && u.value && u.value.isVector2) {
      u.value.set(state.width, state.height);
      continue;
    }
    const v =
      d.kind === 'clock'
        ? state.time * d.perSecond
        : d.kind === 'scroll'
          ? d.scale * state.scrollY + d.offset
          : d.kind === 'pointer'
            ? d.scale * (d.axis === 'x' ? state.pointer.x : state.pointer.y) + d.offset
            : d.kind === 'viewport'
              ? d.of === 'width' ? state.width : d.of === 'height' ? state.height : state.width / state.height
              : null;
    if (v == null) continue;
    if (typeof u.value === 'number') u.value = v;
    else if (u.value && 'x' in u.value) u.value.x = v;
  }
}

export const meta = { name: 'RawShaderMaterial', fullscreen: true, points: false };
