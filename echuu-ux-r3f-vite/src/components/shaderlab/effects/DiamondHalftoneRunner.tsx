import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import ShaderRunner from '../ShaderRunner';
import type { ParamValues, ShaderControl } from './effectKit';

export const DIAMOND_CONTROLS: ShaderControl[] = [
  { key: 'density', label: 'Grid density', type: 'slider', min: 16, max: 140, step: 1 },
  { key: 'offset', label: 'Core size', type: 'slider', min: -0.3, max: 0.6, step: 0.01 },
  { key: 'mouseReact', label: 'Mouse react', type: 'slider', min: 0, max: 0.8, step: 0.01 },
  { key: 'coreColor', label: 'Diamond color', type: 'color' },
  { key: 'bgColor', label: 'Cell color', type: 'color' },
];

export const DIAMOND_DEFAULTS: ParamValues = {
  density: 70,
  offset: 0.05,
  mouseReact: 0.35,
  coreColor: '#141414',
  bgColor: '#f2f0ec',
};

/** Raw sRGB components from a hex string (written straight to the sRGB framebuffer). */
function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

export const VERTEX = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vNormalV;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  vNormalV = normalize(transformedNormal);
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
}
`;

export const FRAGMENT = /* glsl */ `
uniform vec2 uResolution;
uniform float uDensity;
uniform float uOffset;
uniform float uMouseReact;
uniform vec3 uCoreColor;
uniform vec3 uBgColor;
uniform vec3 uLightDir;
uniform float uTime;
uniform float uTimeScale;
uniform vec2 uMouse;
varying vec3 vNormalV;

void main() {
  float diff = clamp(dot(normalize(vNormalV), normalize(uLightDir)) * 0.5 + 0.5, 0.0, 1.0);
  float breathe = sin(uTime * uTimeScale) * 0.14;
  float intensity = clamp(diff + uOffset + breathe + (uMouse.x - 0.5) * uMouseReact, 0.0, 1.0);

  float aspect = uResolution.x / uResolution.y;
  vec2 screenUv = gl_FragCoord.xy / uResolution;
  vec2 st = fract(screenUv * uDensity * vec2(aspect, 1.0));
  float diamond = abs(st.x - 0.5) + abs(st.y - 0.5);
  float size = mix(0.0, 0.62, smoothstep(0.0, 1.0, intensity));
  float mask = 1.0 - smoothstep(size - 0.05, size + 0.02, diamond);

  vec3 col = mix(uBgColor, uCoreColor, mask);
  gl_FragColor = vec4(col, 1.0);
}
`;

export interface MaterialRunnerProps {
  controls: ShaderControl[];
  params: ParamValues;
  reducedMotion: boolean;
  active: boolean;
}

export function DiamondHalftoneRunner({ params, reducedMotion, active }: MaterialRunnerProps) {
  const size = useThree((state) => state.size);
  const pointer = useThree((state) => state.pointer);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: THREE.DoubleSide,
        uniforms: {
          uResolution: { value: new THREE.Vector2(1, 1) },
          uDensity: { value: 70 },
          uOffset: { value: 0.05 },
          uMouseReact: { value: 0.35 },
          uCoreColor: { value: new THREE.Vector3(0.08, 0.08, 0.08) },
          uBgColor: { value: new THREE.Vector3(0.95, 0.94, 0.92) },
          uLightDir: { value: new THREE.Vector3(0.4, 0.6, 0.7) },
          uTime: { value: 0 },
          uTimeScale: { value: 1 },
          uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        },
      }),
    [],
  );

  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    const u = material.uniforms;
    const scale = reducedMotion ? 0 : 1;
    u.uTimeScale.value = scale;
    u.uTime.value += Math.min(delta, 1 / 24) * scale;
    (u.uResolution.value as THREE.Vector2).set(size.width, size.height);
    (u.uMouse.value as THREE.Vector2).set(pointer.x * 0.5 + 0.5, pointer.y * 0.5 + 0.5);

    const p = paramsRef.current;
    u.uDensity.value = Number(p.density);
    u.uOffset.value = Number(p.offset);
    u.uMouseReact.value = Number(p.mouseReact);
    (u.uCoreColor.value as THREE.Vector3).fromArray(hexRgb(String(p.coreColor)));
    (u.uBgColor.value as THREE.Vector3).fromArray(hexRgb(String(p.bgColor)));
  });

  return <ShaderRunner active={active} overrideMaterial={material} />;
}
