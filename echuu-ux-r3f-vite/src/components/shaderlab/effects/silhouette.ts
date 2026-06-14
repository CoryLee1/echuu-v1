import { Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import { buildUniforms, GLSL_PRELUDE, type ParamValues, type ShaderControl } from './effectKit';

export const SILHOUETTE_CONTROLS: ShaderControl[] = [
  { key: 'opacity', label: 'Fill opacity', type: 'slider', min: 0, max: 1, step: 0.01 },
  { key: 'invert', label: 'Invert mask', type: 'toggle' },
  { key: 'edge', label: 'Edge glow', type: 'slider', min: 0, max: 1, step: 0.01 },
  { key: 'edgeColor', label: 'Edge color', type: 'color' },
];

export const SILHOUETTE_DEFAULTS: ParamValues = {
  opacity: 1,
  invert: false,
  edge: 0.25,
  edgeColor: '#8bffea',
};

/** 1×1 placeholder so the sampler is always validly bound when no media is uploaded. */
export const SILHOUETTE_PLACEHOLDER = new THREE.DataTexture(new Uint8Array([26, 26, 32, 255]), 1, 1);
SILHOUETTE_PLACEHOLDER.needsUpdate = true;

export const FRAGMENT = /* glsl */ `
uniform float uOpacity;
uniform float uInvert;
uniform float uEdge;
uniform vec3 uEdgeColor;
uniform sampler2D uContent;
uniform float uHasContent;
uniform vec2 uContentRes;

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float ins = insideAt(uv);
  ins = mix(ins, 1.0 - ins, uInvert);

  // Cover-fit the uploaded content to the screen.
  vec3 content = vec3(0.1, 0.1, 0.12);
  if (uHasContent > 0.5) {
    float contentAspect = uContentRes.x / max(uContentRes.y, 1.0);
    vec2 fitUv = uv;
    if (contentAspect > aspect) {
      fitUv.x = (uv.x - 0.5) * (aspect / contentAspect) + 0.5;
    } else {
      fitUv.y = (uv.y - 0.5) * (contentAspect / aspect) + 0.5;
    }
    content = texture(uContent, fitUv).rgb;
  }

  // Outside = the rendered scene (background image / colour).
  vec3 col = mix(inputColor.rgb, content, ins * uOpacity);

  // Rim from the silhouette gradient.
  if (uEdge > 0.001) {
    float e = 0.0;
    e += abs(insideAt(uv + vec2(texelSize.x, 0.0)) - ins);
    e += abs(insideAt(uv - vec2(texelSize.x, 0.0)) - ins);
    e += abs(insideAt(uv + vec2(0.0, texelSize.y)) - ins);
    e += abs(insideAt(uv - vec2(0.0, texelSize.y)) - ins);
    col = mix(col, uEdgeColor, clamp(e, 0.0, 1.0) * uEdge);
  }

  outputColor = vec4(col, 1.0);
}
`;

export class SilhouetteEffect extends Effect {
  constructor() {
    const uniforms = buildUniforms(SILHOUETTE_CONTROLS, SILHOUETTE_DEFAULTS);
    uniforms.set('uContent', new THREE.Uniform(SILHOUETTE_PLACEHOLDER));
    uniforms.set('uHasContent', new THREE.Uniform(0));
    uniforms.set('uContentRes', new THREE.Uniform(new THREE.Vector2(1, 1)));
    super('SilhouetteEffect', GLSL_PRELUDE + FRAGMENT, {
      attributes: EffectAttribute.DEPTH,
      uniforms,
    });
  }
}
