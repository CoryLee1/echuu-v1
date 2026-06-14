import { useFrame, useThree } from '@react-three/fiber';
import { wrapEffect } from '@react-three/postprocessing';
import { Effect } from 'postprocessing';
import { useMemo, useRef, type ComponentType, type Ref } from 'react';
import * as THREE from 'three';

/**
 * Shared building blocks for the shader-lab post-processing effects.
 *
 * Each effect is a `postprocessing` {@link Effect} subclass. We deliberately pass
 * NO reactive props through `wrapEffect` (so the effect is never reconstructed),
 * and instead push parameter / time / mouse values straight into the uniform
 * objects every frame via a ref — the repo rule is "uniforms via refs, never
 * setState in the frame loop".
 */

export type ParamValue = number | string | boolean;
export type ParamValues = Record<string, ParamValue>;

export type ShaderControl =
  | { key: string; label: string; type: 'slider'; min: number; max: number; step: number }
  | { key: string; label: string; type: 'color' }
  | { key: string; label: string; type: 'toggle' };

/** `density` -> `uDensity`. Keeps registry param keys and GLSL uniforms in sync. */
export function uniformName(key: string): string {
  return `u${key[0].toUpperCase()}${key.slice(1)}`;
}

/** Build the uniform Map a post effect declares, seeded from its control defaults. */
export function buildUniforms(
  controls: ShaderControl[],
  defaults: ParamValues,
): Map<string, THREE.Uniform> {
  const map = new Map<string, THREE.Uniform>();
  map.set('uTime', new THREE.Uniform(0));
  map.set('uTimeScale', new THREE.Uniform(1));
  map.set('uMouse', new THREE.Uniform(new THREE.Vector2(0.5, 0.5)));
  for (const control of controls) {
    const name = uniformName(control.key);
    if (control.type === 'color') {
      const color = new THREE.Color(String(defaults[control.key] ?? '#ffffff')).convertSRGBToLinear();
      map.set(name, new THREE.Uniform(new THREE.Vector3(color.r, color.g, color.b)));
    } else if (control.type === 'toggle') {
      map.set(name, new THREE.Uniform(defaults[control.key] ? 1 : 0));
    } else {
      map.set(name, new THREE.Uniform(Number(defaults[control.key] ?? 0)));
    }
  }
  return map;
}

/** Push the current param values into the live uniform objects. */
export function syncParamUniforms(
  uniforms: Map<string, THREE.Uniform>,
  controls: ShaderControl[],
  params: ParamValues,
  colorCache: Map<string, THREE.Color>,
): void {
  for (const control of controls) {
    const uniform = uniforms.get(uniformName(control.key));
    if (!uniform) continue;
    const value = params[control.key];
    if (control.type === 'color') {
      let color = colorCache.get(control.key);
      if (!color) {
        color = new THREE.Color();
        colorCache.set(control.key, color);
      }
      color.set(String(value ?? '#ffffff')).convertSRGBToLinear();
      (uniform.value as THREE.Vector3).set(color.r, color.g, color.b);
    } else if (control.type === 'toggle') {
      uniform.value = value ? 1 : 0;
    } else {
      uniform.value = Number(value ?? 0);
    }
  }
}

/** GLSL helpers prepended to every effect fragment shader. */
export const GLSL_PRELUDE = /* glsl */ `
uniform float uTime;
uniform float uTimeScale;
uniform vec2 uMouse;

float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// Silhouette test from the depth buffer (1.0 == cleared / empty).
float insideAt(vec2 uv) {
  return step(texture(depthBuffer, uv).r, 0.9995);
}
`;

export interface PostEffectProps {
  controls: ShaderControl[];
  params: ParamValues;
  reducedMotion: boolean;
}

/**
 * Wrap an {@link Effect} subclass into an R3F component that lives inside
 * `<EffectComposer>` and self-updates its uniforms each frame.
 */
export function makePostEffect(EffectImpl: new () => Effect): ComponentType<PostEffectProps> {
  const Wrapped = wrapEffect(EffectImpl) as unknown as ComponentType<{ ref?: Ref<Effect> }>;

  return function PostEffect({ controls, params, reducedMotion }: PostEffectProps) {
    const ref = useRef<Effect>(null);
    const paramsRef = useRef(params);
    paramsRef.current = params;
    const colorCache = useMemo(() => new Map<string, THREE.Color>(), []);
    const pointer = useThree((state) => state.pointer);

    useFrame((_, delta) => {
      const effect = ref.current;
      if (!effect) return;
      const uniforms = effect.uniforms as Map<string, THREE.Uniform>;
      const scale = reducedMotion ? 0 : 1;
      uniforms.get('uTimeScale')!.value = scale;
      uniforms.get('uTime')!.value += Math.min(delta, 1 / 24) * scale;
      (uniforms.get('uMouse')!.value as THREE.Vector2).set(
        pointer.x * 0.5 + 0.5,
        pointer.y * 0.5 + 0.5,
      );
      syncParamUniforms(uniforms, controls, paramsRef.current, colorCache);
    });

    // No reactive props -> wrapEffect never reconstructs the effect instance.
    return <Wrapped ref={ref} />;
  };
}
