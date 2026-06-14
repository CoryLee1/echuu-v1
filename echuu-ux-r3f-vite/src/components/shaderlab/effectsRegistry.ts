import type { ComponentType } from 'react';
import {
  DIAMOND_CONTROLS,
  DIAMOND_DEFAULTS,
  DiamondHalftoneRunner,
  FRAGMENT as DIAMOND_FRAGMENT,
  VERTEX as DIAMOND_VERTEX,
  type MaterialRunnerProps,
} from './effects/DiamondHalftoneRunner';
import {
  GLSL_PRELUDE,
  makePostEffect,
  type ParamValues,
  type PostEffectProps,
  type ShaderControl,
} from './effects/effectKit';
import { FRAGMENT as METABALL_FRAGMENT, METABALL_CONTROLS, METABALL_DEFAULTS, MetaballHalftoneEffect } from './effects/metaballHalftone';
import { FRAGMENT as INK_FRAGMENT, INK_CONTROLS, INK_DEFAULTS, InkErosionEffect } from './effects/inkErosion';
import { FRAGMENT as ASCII_FRAGMENT, ASCII_CONTROLS, ASCII_DEFAULTS, AsciiArtEffect } from './effects/asciiArt';
import { FRAGMENT as BLUEPRINT_FRAGMENT, BLUEPRINT_CONTROLS, BLUEPRINT_DEFAULTS, BlueprintEffect } from './effects/blueprint';
import { FRAGMENT as THERMAL_FRAGMENT, THERMAL_CONTROLS, THERMAL_DEFAULTS, ThermalEffect } from './effects/thermal';
import { FRAGMENT as GLOWING_FRAGMENT, GLOWING_ASCII_CONTROLS, GLOWING_ASCII_DEFAULTS, GlowingAsciiEffect } from './effects/glowingAscii';
import { FRAGMENT as SILHOUETTE_FRAGMENT, SILHOUETTE_CONTROLS, SILHOUETTE_DEFAULTS } from './effects/silhouette';
import { SilhouetteFill } from './effects/SilhouetteFill';
import {
  CHRONO_CONTROLS,
  CHRONO_DEFAULTS,
  CHRONO_FRAG,
  ChronoTrails,
  VELOCITY_CONTROLS,
  VELOCITY_DEFAULTS,
  VELOCITY_FRAG,
  VelocityTrails,
  type FeedbackProps,
} from './effects/feedbackTrails';

export interface ShaderEffectDef {
  id: string;
  label: string;
  description: string;
  /** Scene clear color while this effect renders (silhouette blends into it). */
  background: string;
  controls: ShaderControl[];
  defaults: ParamValues;
  disabled?: boolean;
  /** Add a Bloom pass after the effect (for emissive/HDR looks). */
  bloom?: boolean;
  /** Material-layer effect (no composer): renders the runner directly. */
  Runner?: ComponentType<MaterialRunnerProps>;
  /** Post effect: a component mounted inside <EffectComposer>. */
  PostComponent?: ComponentType<PostEffectProps>;
  /** Feedback effect: takes over rendering (ping-pong buffers), no composer. */
  FeedbackComponent?: ComponentType<FeedbackProps>;
  /** Shader source(s) for the "Copy GLSL" export. */
  glsl?: string;
}

const postGlsl = (fragment: string) => `${GLSL_PRELUDE}\n${fragment}`;

export const SHADER_EFFECTS: ShaderEffectDef[] = [
  {
    id: 'diamond',
    label: 'Diamond Halftone',
    description: 'Screenspace diamond-SDF grid sized by diffuse light. Breathes on a sine loop; mouse-X expands or dissolves the core.',
    background: '#f2f0ec',
    controls: DIAMOND_CONTROLS,
    defaults: DIAMOND_DEFAULTS,
    Runner: DiamondHalftoneRunner,
    glsl: `// VERTEX\n${DIAMOND_VERTEX}\n\n// FRAGMENT\n${DIAMOND_FRAGMENT}`,
  },
  {
    id: 'metaball',
    label: 'Liquid Metaball',
    description: '3×3 neighbour energy field fuses dots like mercury. Magenta particles on paper, with tactile grain. Mouse-Y melts or solidifies.',
    background: '#e5e5e5',
    controls: METABALL_CONTROLS,
    defaults: METABALL_DEFAULTS,
    PostComponent: makePostEffect(MetaballHalftoneEffect),
    glsl: postGlsl(METABALL_FRAGMENT),
  },
  {
    id: 'ink',
    label: 'Ink Erosion',
    description: 'One stage parameter drives clean silhouette → fluid domain-warp → vertical slit-scan glitch. Bitonal ink on cream. Mouse-X evolves it.',
    background: '#f2f0ec',
    controls: INK_CONTROLS,
    defaults: INK_DEFAULTS,
    PostComponent: makePostEffect(InkErosionEffect),
    glsl: postGlsl(INK_FRAGMENT),
  },
  {
    id: 'ascii',
    label: 'Terminal ASCII',
    description: 'Sobel-on-depth directional glyphs plus luminance density characters from a runtime atlas. CRT scanline + decryption flicker.',
    background: '#0d0d0d',
    controls: ASCII_CONTROLS,
    defaults: ASCII_DEFAULTS,
    PostComponent: makePostEffect(AsciiArtEffect),
    glsl: postGlsl(ASCII_FRAGMENT),
  },
  {
    id: 'blueprint',
    label: 'Vector Blueprint',
    description: 'Cobalt depth-edge line-art over a screen-aligned bicolor dot matrix. Mouse-X sweeps a crimson scanning band across the body.',
    background: '#f5f5f2',
    controls: BLUEPRINT_CONTROLS,
    defaults: BLUEPRINT_DEFAULTS,
    PostComponent: makePostEffect(BlueprintEffect),
    glsl: postGlsl(BLUEPRINT_FRAGMENT),
  },
  {
    id: 'thermal',
    label: 'Thermal Aura',
    description: 'Silhouette heat field, wide gaussian-ish diffusion and domain-warp vapor, remapped to a cold→hot neon chroma ramp. Move to agitate.',
    background: '#ececec',
    controls: THERMAL_CONTROLS,
    defaults: THERMAL_DEFAULTS,
    PostComponent: makePostEffect(ThermalEffect),
    glsl: postGlsl(THERMAL_FRAGMENT),
  },
  {
    id: 'silhouette',
    label: 'Silhouette Fill',
    description: 'Fills the VRM silhouette with an uploaded image or video (outside = the background image/colour). Toggle invert, add a rim glow.',
    background: '#101014',
    controls: SILHOUETTE_CONTROLS,
    defaults: SILHOUETTE_DEFAULTS,
    PostComponent: SilhouetteFill,
    glsl: postGlsl(SILHOUETTE_FRAGMENT),
  },
  {
    id: 'chronophoto',
    label: 'Chronophotography',
    description: 'Ping-pong feedback motion trails — horizontal slicing, topographic contours, or liquid bridge. Set Mode to switch styles.',
    background: '#f2f5f8',
    controls: CHRONO_CONTROLS,
    defaults: CHRONO_DEFAULTS,
    FeedbackComponent: ChronoTrails,
    glsl: `// BLEND (accumulate)\n${CHRONO_FRAG}`,
  },
  {
    id: 'glowing-ascii',
    label: 'Glowing ASCII Oil',
    description: 'Emissive over-exposed ASCII glyphs over a painterly drifting backdrop, lifted by a Bloom pass into a vintage projector glow.',
    background: '#0a0710',
    controls: GLOWING_ASCII_CONTROLS,
    defaults: GLOWING_ASCII_DEFAULTS,
    PostComponent: makePostEffect(GlowingAsciiEffect),
    bloom: true,
    glsl: postGlsl(GLOWING_FRAGMENT),
  },
  {
    id: 'velocity-blur',
    label: 'Skinned Velocity Blur',
    description: 'Screen-space motion accumulation into ice-blue light trails with a strobe flash of the sharp current frame. Approximates a per-bone velocity buffer.',
    background: '#000000',
    controls: VELOCITY_CONTROLS,
    defaults: VELOCITY_DEFAULTS,
    FeedbackComponent: VelocityTrails,
    glsl: `// DISPLAY (ice-blue trail)\n${VELOCITY_FRAG}`,
  },
];

export function getEffect(id: string): ShaderEffectDef | undefined {
  return SHADER_EFFECTS.find((effect) => effect.id === id);
}
