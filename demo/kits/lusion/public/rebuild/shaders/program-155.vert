#version 300 es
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
attribute vec3 position;varying vec2 v_uv;uniform vec2 u_viewportResolution;uniform vec2 u_domXY;uniform vec2 u_domWH;void main(){v_uv=position.xy*0.5+0.5;v_uv.y=1.0-v_uv.y;v_uv=(v_uv*u_viewportResolution-u_domXY-u_domWH*0.5);v_uv=(v_uv+u_domWH*0.5)/u_domWH;gl_Position=vec4(position,1.0);}