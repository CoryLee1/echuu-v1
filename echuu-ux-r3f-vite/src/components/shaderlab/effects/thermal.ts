import { Effect, EffectAttribute } from 'postprocessing';
import { buildUniforms, GLSL_PRELUDE, type ParamValues, type ShaderControl } from './effectKit';

export const THERMAL_CONTROLS: ShaderControl[] = [
  { key: 'blur', label: 'Aura blur', type: 'slider', min: 0.005, max: 0.07, step: 0.001 },
  { key: 'gain', label: 'Heat gain', type: 'slider', min: 0.6, max: 2.6, step: 0.01 },
  { key: 'noiseFreq', label: 'Vapor frequency', type: 'slider', min: 1, max: 8, step: 0.1 },
  { key: 'noiseAmp', label: 'Vapor amount', type: 'slider', min: 0, max: 0.08, step: 0.002 },
  { key: 'coldColor', label: 'Cold', type: 'color' },
  { key: 'midColor', label: 'Mid', type: 'color' },
  { key: 'hotColor', label: 'Hot', type: 'color' },
  { key: 'bgColor', label: 'Background', type: 'color' },
];

export const THERMAL_DEFAULTS: ParamValues = {
  blur: 0.03,
  gain: 1.5,
  noiseFreq: 4,
  noiseAmp: 0.03,
  coldColor: '#002bff',
  midColor: '#73c0ff',
  hotColor: '#a100ff',
  bgColor: '#ececec',
};

export const FRAGMENT = /* glsl */ `
uniform float uBlur;
uniform float uGain;
uniform float uNoiseFreq;
uniform float uNoiseAmp;
uniform vec3 uColdColor;
uniform vec3 uMidColor;
uniform vec3 uHotColor;
uniform vec3 uBgColor;

vec3 thermalRamp(float h) {
  vec3 col = mix(uBgColor, uColdColor, smoothstep(0.0, 0.28, h));
  col = mix(col, uMidColor, smoothstep(0.28, 0.58, h));
  col = mix(col, uHotColor, smoothstep(0.58, 1.0, h));
  return col;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 t = vec2(sin(uTime), cos(uTime));
  // Mouse velocity is approximated by distance from center -> extra turbulence.
  float agitate = 1.0 + length(uMouse - 0.5) * 1.5;
  vec2 warp = uv + (vec2(
    vnoise(uv * uNoiseFreq + t),
    vnoise(uv * uNoiseFreq + 5.0 - t)
  ) - 0.5) * uNoiseAmp * agitate;

  // Wide-radius diffusion of the silhouette heat field (two rings).
  float heat = insideAt(warp);
  float total = 1.0;
  for (int i = 0; i < 20; i++) {
    float a = float(i) * 0.31416;
    float ring = (i < 10) ? 0.55 : 1.0;
    float r = uBlur * ring * agitate;
    vec2 o = vec2(cos(a), sin(a)) * r;
    float w = 1.0 - float(i) / 24.0;
    heat += insideAt(warp + o) * w;
    total += w;
  }
  heat /= total;
  heat = pow(clamp(heat * uGain, 0.0, 1.0), 0.8);

  outputColor = vec4(thermalRamp(heat), 1.0);
}
`;

export class ThermalEffect extends Effect {
  constructor() {
    super('ThermalEffect', GLSL_PRELUDE + FRAGMENT, {
      attributes: EffectAttribute.DEPTH,
      uniforms: buildUniforms(THERMAL_CONTROLS, THERMAL_DEFAULTS),
    });
  }
}
