import { Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import { buildUniforms, GLSL_PRELUDE, type ParamValues, type ShaderControl } from './effectKit';
import { createGlyphAtlas } from './glyphAtlas';

export const GLOWING_ASCII_CONTROLS: ShaderControl[] = [
  { key: 'columns', label: 'Columns', type: 'slider', min: 40, max: 150, step: 1 },
  { key: 'glow', label: 'Glow boost', type: 'slider', min: 0, max: 2.5, step: 0.02 },
  { key: 'warmColor', label: 'Glyph glow', type: 'color' },
  { key: 'backTop', label: 'Backdrop top', type: 'color' },
  { key: 'backBottom', label: 'Backdrop bottom', type: 'color' },
];

export const GLOWING_ASCII_DEFAULTS: ParamValues = {
  columns: 92,
  glow: 1.2,
  warmColor: '#ffd9a8',
  backTop: '#241a2e',
  backBottom: '#0a0710',
};

export const FRAGMENT = /* glsl */ `
uniform float uColumns;
uniform float uGlow;
uniform vec3 uWarmColor;
uniform vec3 uBackTop;
uniform vec3 uBackBottom;
uniform sampler2D uAtlas;
uniform float uGlyphCols;
uniform float uDensityCount;

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  // Painterly, softly drifting backdrop (low-frequency = inherently blurred).
  vec3 backdrop = mix(uBackBottom, uBackTop, smoothstep(0.0, 1.0, uv.y));
  float paint = vnoise(uv * 3.0 + vec2(uTime * 0.02, 0.0)) * 0.16 + vnoise(uv * 8.0) * 0.06;
  backdrop *= 0.82 + paint;

  if (insideAt(uv) < 0.5) {
    outputColor = vec4(backdrop, 1.0);
    return;
  }

  vec2 gs = vec2(uColumns, max(floor(uColumns / aspect), 1.0));
  vec2 cell = floor(uv * gs);
  vec2 cellUv = fract(uv * gs);
  vec2 center = (cell + 0.5) / gs;

  float brightness = lum(texture(inputBuffer, center).rgb);
  float idx = floor(brightness * (uDensityCount - 1.0) + 0.5);
  vec2 atlasUv = vec2((idx + cellUv.x) / uGlyphCols, 1.0 - cellUv.y);
  float glyph = texture(uAtlas, atlasUv).r;

  // Projector shimmer; HDR over-exposure feeds the Bloom pass.
  float shimmer = 0.7 + 0.3 * (sin(uTime * 6.0 + cell.x * 0.7 + cell.y * 1.3) * 0.5 + 0.5);
  vec3 glow = uWarmColor * (1.0 + uGlow) * shimmer;
  outputColor = vec4(mix(backdrop, glow, glyph), 1.0);
}
`;

export class GlowingAsciiEffect extends Effect {
  constructor() {
    const uniforms = buildUniforms(GLOWING_ASCII_CONTROLS, GLOWING_ASCII_DEFAULTS);
    const atlas = createGlyphAtlas();
    uniforms.set('uAtlas', new THREE.Uniform(atlas.texture));
    uniforms.set('uGlyphCols', new THREE.Uniform(atlas.glyphCount));
    uniforms.set('uDensityCount', new THREE.Uniform(atlas.densityCount));
    super('GlowingAsciiEffect', GLSL_PRELUDE + FRAGMENT, {
      attributes: EffectAttribute.DEPTH,
      uniforms,
    });
  }
}
