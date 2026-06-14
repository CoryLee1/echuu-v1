import { Effect, EffectAttribute } from 'postprocessing';
import { buildUniforms, GLSL_PRELUDE, type ParamValues, type ShaderControl } from './effectKit';

export const BLUEPRINT_CONTROLS: ShaderControl[] = [
  { key: 'dotDensity', label: 'Dot density', type: 'slider', min: 40, max: 180, step: 1 },
  { key: 'lineColor', label: 'Line color', type: 'color' },
  { key: 'hotColor', label: 'Scan color', type: 'color' },
  { key: 'paperColor', label: 'Paper', type: 'color' },
];

export const BLUEPRINT_DEFAULTS: ParamValues = {
  dotDensity: 110,
  lineColor: '#1b75bc',
  hotColor: '#d12424',
  paperColor: '#f5f5f2',
};

export const FRAGMENT = /* glsl */ `
uniform float uDotDensity;
uniform vec3 uLineColor;
uniform vec3 uHotColor;
uniform vec3 uPaperColor;

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float ins = insideAt(uv);

  // Constant-width vector outline via depth differences (Laplacian-ish).
  vec2 px = texelSize;
  float c = texture(depthBuffer, uv).r;
  float e = 0.0;
  e += abs(texture(depthBuffer, uv + vec2(px.x, 0.0)).r - c);
  e += abs(texture(depthBuffer, uv - vec2(px.x, 0.0)).r - c);
  e += abs(texture(depthBuffer, uv + vec2(0.0, px.y)).r - c);
  e += abs(texture(depthBuffer, uv - vec2(0.0, px.y)).r - c);
  float line = smoothstep(0.0008, 0.0045, e);

  // Screen-aligned dot matrix stencil.
  vec2 grid = uv * uDotDensity * vec2(aspect, 1.0);
  vec2 st = fract(grid) - 0.5;
  float dot = 1.0 - smoothstep(0.16, 0.22, length(st));

  // Bicolor: crimson where depth matches the mouse-driven scan band, pulsing.
  float band = mix(0.984, 0.999, uMouse.x) + sin(uTime) * 0.002;
  float crim = smoothstep(0.004, 0.0, abs(depth - band));
  vec3 dotCol = mix(uLineColor, uHotColor, crim);

  vec3 col = uPaperColor;
  col -= hash21(uv * resolution) * 0.04; // risograph grain
  col = mix(col, dotCol, dot * ins);
  col = mix(col, uLineColor, line * ins);
  outputColor = vec4(col, 1.0);
}
`;

export class BlueprintEffect extends Effect {
  constructor() {
    super('BlueprintEffect', GLSL_PRELUDE + FRAGMENT, {
      attributes: EffectAttribute.DEPTH,
      uniforms: buildUniforms(BLUEPRINT_CONTROLS, BLUEPRINT_DEFAULTS),
    });
  }
}
