import { Effect, EffectAttribute } from 'postprocessing';
import { buildUniforms, GLSL_PRELUDE, type ParamValues, type ShaderControl } from './effectKit';

export const METABALL_CONTROLS: ShaderControl[] = [
  { key: 'density', label: 'Grid density', type: 'slider', min: 24, max: 140, step: 1 },
  { key: 'blend', label: 'Viscosity', type: 'slider', min: 0, max: 1, step: 0.01 },
  { key: 'threshold', label: 'Threshold', type: 'slider', min: 0.2, max: 1.6, step: 0.01 },
  { key: 'grain', label: 'Paper grain', type: 'slider', min: 0, max: 0.3, step: 0.005 },
  { key: 'frontColor', label: 'Particle color', type: 'color' },
  { key: 'bgColor', label: 'Canvas color', type: 'color' },
];

export const METABALL_DEFAULTS: ParamValues = {
  density: 70,
  blend: 0.45,
  threshold: 0.7,
  grain: 0.08,
  frontColor: '#ff0055',
  bgColor: '#e5e5e5',
};

export const FRAGMENT = /* glsl */ `
uniform float uDensity;
uniform float uBlend;
uniform float uThreshold;
uniform float uGrain;
uniform vec3 uFrontColor;
uniform vec3 uBgColor;

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float cells = uDensity;
  vec2 scale = vec2(aspect, 1.0);
  vec2 grid = uv * cells * scale;
  vec2 cell = floor(grid);
  vec2 drift = vec2(sin(uTime * 0.6), cos(uTime * 0.5)) * 0.18;

  float energy = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 nc = cell + vec2(float(x), float(y)) + 0.5 + drift;
      vec2 sampleUv = nc / (cells * scale);
      float ins = insideAt(sampleUv);
      float brightness = ins * (0.45 + 0.55 * lum(texture(inputBuffer, sampleUv).rgb));
      float radius = brightness * (0.6 + uBlend);
      float d = length(grid - nc);
      energy += pow(max(0.0, 1.0 - d / max(radius, 0.001)), 2.0);
    }
  }

  float thr = uThreshold + (uMouse.y - 0.5) * 0.35;
  float soft = 0.02 + uBlend * 0.12;
  float mask = smoothstep(thr - soft, thr + soft, energy);

  float grain = (hash21(uv * resolution + uTime) * 2.0 - 1.0) * uGrain;
  vec3 col = mix(uBgColor, uFrontColor, mask) + grain;
  outputColor = vec4(col, 1.0);
}
`;

export class MetaballHalftoneEffect extends Effect {
  constructor() {
    super('MetaballHalftoneEffect', GLSL_PRELUDE + FRAGMENT, {
      attributes: EffectAttribute.DEPTH,
      uniforms: buildUniforms(METABALL_CONTROLS, METABALL_DEFAULTS),
    });
  }
}
