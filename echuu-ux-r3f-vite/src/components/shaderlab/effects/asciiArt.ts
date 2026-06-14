import { Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import { buildUniforms, GLSL_PRELUDE, type ParamValues, type ShaderControl } from './effectKit';
import { createGlyphAtlas } from './glyphAtlas';

export const ASCII_CONTROLS: ShaderControl[] = [
  { key: 'columns', label: 'Columns', type: 'slider', min: 40, max: 160, step: 1 },
  { key: 'glitch', label: 'Glitch', type: 'slider', min: 0, max: 1, step: 0.01 },
  { key: 'inkColor', label: 'Glyph color', type: 'color' },
  { key: 'bgColor', label: 'Background', type: 'color' },
];

export const ASCII_DEFAULTS: ParamValues = {
  columns: 96,
  glitch: 0.2,
  inkColor: '#cfe9d8',
  bgColor: '#0d0d0d',
};

export const FRAGMENT = /* glsl */ `
uniform float uColumns;
uniform float uGlitch;
uniform vec3 uInkColor;
uniform vec3 uBgColor;
uniform sampler2D uAtlas;
uniform float uGlyphCols;
uniform float uDensityCount;
uniform float uDirBase;

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  vec2 gridSize = vec2(uColumns, max(floor(uColumns / aspect), 1.0));
  vec2 cell = floor(uv * gridSize);
  vec2 cellUv = fract(uv * gridSize);
  vec2 center = (cell + 0.5) / gridSize;

  if (insideAt(center) < 0.5) {
    outputColor = vec4(uBgColor, 1.0);
    return;
  }

  vec2 px = 1.0 / gridSize;
  float dl = texture(depthBuffer, center - vec2(px.x, 0.0)).r;
  float dr = texture(depthBuffer, center + vec2(px.x, 0.0)).r;
  float dd = texture(depthBuffer, center - vec2(0.0, px.y)).r;
  float du = texture(depthBuffer, center + vec2(0.0, px.y)).r;
  float gx = dr - dl;
  float gy = du - dd;
  float edge = length(vec2(gx, gy)) * 60.0;

  float brightness = lum(texture(inputBuffer, center).rgb);
  float idx;
  if (edge > 0.4) {
    float ang = atan(gy, gx);
    float a = mod(ang + 3.14159265, 3.14159265) / 3.14159265; // 0..1
    idx = uDirBase + min(floor(a * 4.0), 3.0);
  } else {
    idx = floor(brightness * (uDensityCount - 1.0) + 0.5);
  }

  // Decryption flicker on fast cells.
  float flick = step(1.0 - uGlitch * 0.5, hash21(cell + floor(uTime * 12.0)));
  idx = mix(idx, floor(hash21(cell + uTime) * (uDensityCount - 1.0)), flick);

  vec2 atlasUv = vec2((idx + cellUv.x) / uGlyphCols, 1.0 - cellUv.y);
  float glyph = texture(uAtlas, atlasUv).r;

  vec3 col = mix(uBgColor, uInkColor, glyph);
  col *= 0.88 + 0.12 * sin(uv.y * gridSize.y * 3.14159265 - uTime * 4.0); // CRT scan
  outputColor = vec4(col, 1.0);
}
`;

export class AsciiArtEffect extends Effect {
  constructor() {
    const uniforms = buildUniforms(ASCII_CONTROLS, ASCII_DEFAULTS);
    const atlas = createGlyphAtlas();
    uniforms.set('uAtlas', new THREE.Uniform(atlas.texture));
    uniforms.set('uGlyphCols', new THREE.Uniform(atlas.glyphCount));
    uniforms.set('uDensityCount', new THREE.Uniform(atlas.densityCount));
    uniforms.set('uDirBase', new THREE.Uniform(atlas.dirBase));
    super('AsciiArtEffect', GLSL_PRELUDE + FRAGMENT, {
      attributes: EffectAttribute.DEPTH,
      uniforms,
    });
  }
}
