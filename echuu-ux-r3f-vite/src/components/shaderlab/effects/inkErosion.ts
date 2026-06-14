import { Effect, EffectAttribute } from 'postprocessing';
import { buildUniforms, GLSL_PRELUDE, type ParamValues, type ShaderControl } from './effectKit';

export const INK_CONTROLS: ShaderControl[] = [
  { key: 'stage', label: 'Erosion stage', type: 'slider', min: 0, max: 2, step: 0.01 },
  { key: 'mouseStage', label: 'Mouse drives stage', type: 'toggle' },
  { key: 'noiseFreq', label: 'Warp frequency', type: 'slider', min: 1, max: 14, step: 0.1 },
  { key: 'noiseAmp', label: 'Warp amount', type: 'slider', min: 0, max: 0.3, step: 0.005 },
  { key: 'glitchDensity', label: 'Slit density', type: 'slider', min: 20, max: 180, step: 1 },
  { key: 'inkColor', label: 'Ink', type: 'color' },
  { key: 'paperColor', label: 'Paper', type: 'color' },
];

export const INK_DEFAULTS: ParamValues = {
  stage: 0.6,
  mouseStage: true,
  noiseFreq: 6,
  noiseAmp: 0.12,
  glitchDensity: 80,
  inkColor: '#141414',
  paperColor: '#f2f0ec',
};

export const FRAGMENT = /* glsl */ `
uniform float uStage;
uniform float uMouseStage;
uniform float uNoiseFreq;
uniform float uNoiseAmp;
uniform float uGlitchDensity;
uniform vec3 uInkColor;
uniform vec3 uPaperColor;

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float stage = clamp(uStage + uMouseStage * (uMouse.x - 0.5) * 2.4, 0.0, 2.0);
  vec2 t = vec2(sin(uTime), cos(uTime));

  // Stage 1-2: organic fluid domain warp.
  float w1 = smoothstep(0.0, 1.0, stage);
  vec2 nz = vec2(
    vnoise(uv * uNoiseFreq + t),
    vnoise(uv * uNoiseFreq + 7.3 - t)
  );
  vec2 warped = uv + (nz - 0.5) * uNoiseAmp * w1;

  // Stage 2-3: vertical slit-scan quantization.
  if (stage > 1.0) {
    float s = stage - 1.0;
    float row = floor(uv.y * uGlitchDensity);
    float r = hash21(vec2(row, floor(uTime * 8.0)));
    warped.x += (r - 0.5) * 0.22 * s;
    warped.y += sin(uv.y * 130.0 + uTime * 10.0) * 0.012 * s;
  }

  float mask = insideAt(warped);
  // Edge ink-bleed micro noise.
  float edge = smoothstep(0.35, 0.65, mask);
  float grit = hash21(uv * resolution + uTime) * 2.0 - 1.0;
  float ink = step(0.5, mask + grit * 0.18 * edge);

  vec3 col = mix(uPaperColor, uInkColor, ink);
  outputColor = vec4(col, 1.0);
}
`;

export class InkErosionEffect extends Effect {
  constructor() {
    super('InkErosionEffect', GLSL_PRELUDE + FRAGMENT, {
      attributes: EffectAttribute.DEPTH,
      uniforms: buildUniforms(INK_CONTROLS, INK_DEFAULTS),
    });
  }
}
