import { useFBO } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { ParamValues, ShaderControl } from './effectKit';

export interface FeedbackProps {
  controls: ShaderControl[];
  params: ParamValues;
  reducedMotion: boolean;
  active: boolean;
}

export const CHRONO_CONTROLS: ShaderControl[] = [
  { key: 'mode', label: 'Mode (slice/contour/liquid)', type: 'slider', min: 0, max: 2, step: 1 },
  { key: 'decay', label: 'Trail persistence', type: 'slider', min: 0.8, max: 0.985, step: 0.001 },
  { key: 'contour', label: 'Contour count', type: 'slider', min: 4, max: 24, step: 1 },
  { key: 'inkColor', label: 'Ink', type: 'color' },
  { key: 'paperColor', label: 'Paper', type: 'color' },
];

export const CHRONO_DEFAULTS: ParamValues = {
  mode: 1,
  decay: 0.94,
  contour: 12,
  inkColor: '#0d0d0d',
  paperColor: '#f2f5f8',
};

export const VELOCITY_CONTROLS: ShaderControl[] = [
  { key: 'decay', label: 'Trail length', type: 'slider', min: 0.7, max: 0.96, step: 0.005 },
  { key: 'flash', label: 'Strobe flash', type: 'slider', min: 0, max: 2, step: 0.02 },
  { key: 'coldColor', label: 'Trail cold', type: 'color' },
  { key: 'hotColor', label: 'Trail hot', type: 'color' },
];

export const VELOCITY_DEFAULTS: ParamValues = {
  decay: 0.88,
  flash: 1.0,
  coldColor: '#001144',
  hotColor: '#bce5ff',
};

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}

const FS_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Accumulate the white silhouette into a decaying history buffer.
const BLEND_FRAG = /* glsl */ `
uniform sampler2D tCurrent;
uniform sampler2D tHistory;
uniform float uDecay;
uniform vec2 uDrift;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tCurrent, vUv).rgb;
  float cur = max(max(c.r, c.g), c.b);
  float hist = texture2D(tHistory, vUv - uDrift).r * uDecay;
  gl_FragColor = vec4(vec3(max(cur, hist)), 1.0);
}
`;

export const CHRONO_FRAG = /* glsl */ `
uniform sampler2D tTrail;
uniform float uMode;
uniform float uContour;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform vec2 uResolution;
varying vec2 vUv;
void main() {
  float a = texture2D(tTrail, vUv).r;
  float shape;
  if (uMode < 0.5) {
    // Horizontal slicing into bars.
    float rows = 70.0;
    float band = fract(vUv.y * rows);
    shape = step(0.14, a) * step(band, 0.72);
  } else if (uMode < 1.5) {
    // Topographic contour isolines.
    float bands = a * uContour;
    shape = step(0.5, fract(bands)) * step(0.06, a);
  } else {
    // Liquid bridge: horizontal blur + hard threshold.
    float blurred = 0.0;
    for (int i = -3; i <= 3; i++) {
      blurred += texture2D(tTrail, vUv + vec2(float(i) * 3.0 / uResolution.x, 0.0)).r;
    }
    blurred /= 7.0;
    shape = smoothstep(0.4, 0.5, blurred);
  }
  gl_FragColor = vec4(mix(uPaper, uInk, shape), 1.0);
}
`;

export const VELOCITY_FRAG = /* glsl */ `
uniform sampler2D tTrail;
uniform sampler2D tCurrent;
uniform vec3 uCold;
uniform vec3 uHot;
uniform float uFlash;
uniform vec2 uResolution;
varying vec2 vUv;
void main() {
  float trail = texture2D(tTrail, vUv).r;
  float g = 0.0;
  for (int i = -3; i <= 3; i++) {
    g += texture2D(tTrail, vUv + vec2(float(i) * 2.5 / uResolution.x, 0.0)).r;
    g += texture2D(tTrail, vUv + vec2(0.0, float(i) * 2.5 / uResolution.y)).r;
  }
  g /= 14.0;
  float e = max(trail, g * 0.85);
  vec3 ice = mix(uCold, uHot, pow(e, 0.5)) * e;
  vec3 c = texture2D(tCurrent, vUv).rgb;
  float cur = max(max(c.r, c.g), c.b);
  gl_FragColor = vec4(ice + vec3(cur) * uFlash, 1.0);
}
`;

/**
 * Ping-pong silhouette feedback. Takes over rendering (useFrame priority 1):
 * renders the avatar as a white silhouette into a buffer, accumulates it into a
 * decaying history target, then stylizes the history to screen.
 *
 * NOTE: the `velocity` variant approximates the spec's per-bone velocity buffer
 * with screen-space motion accumulation — visually similar (ice-blue trails that
 * grow with motion) without a dual bone-matrix pass.
 */
function FeedbackTrails({ variant, params, reducedMotion }: FeedbackProps & { variant: 'chrono' | 'velocity' }) {
  const { gl, scene, camera, size } = useThree();
  const current = useFBO(size.width, size.height);
  const histA = useFBO(size.width, size.height);
  const histB = useFBO(size.width, size.height);
  const read = useRef(histA);
  const write = useRef(histB);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useEffect(() => {
    read.current = histA;
    write.current = histB;
  }, [histA, histB]);

  const sil = useMemo(() => new THREE.MeshBasicMaterial({ color: 0xffffff }), []);
  const blendMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FS_VERT,
        fragmentShader: BLEND_FRAG,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          tCurrent: { value: null },
          tHistory: { value: null },
          uDecay: { value: 0.9 },
          uDrift: { value: new THREE.Vector2() },
        },
      }),
    [],
  );
  const dispMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FS_VERT,
        fragmentShader: variant === 'velocity' ? VELOCITY_FRAG : CHRONO_FRAG,
        depthTest: false,
        depthWrite: false,
        uniforms:
          variant === 'velocity'
            ? {
                tTrail: { value: null },
                tCurrent: { value: null },
                uCold: { value: new THREE.Vector3(0, 0.06, 0.27) },
                uHot: { value: new THREE.Vector3(0.74, 0.9, 1.0) },
                uFlash: { value: 1 },
                uResolution: { value: new THREE.Vector2(1, 1) },
              }
            : {
                tTrail: { value: null },
                uMode: { value: 1 },
                uContour: { value: 12 },
                uInk: { value: new THREE.Vector3(0.05, 0.05, 0.05) },
                uPaper: { value: new THREE.Vector3(0.95, 0.96, 0.97) },
                uResolution: { value: new THREE.Vector2(1, 1) },
              },
      }),
    [variant],
  );
  const blendQuad = useMemo(() => new FullScreenQuad(blendMat), [blendMat]);
  const dispQuad = useMemo(() => new FullScreenQuad(dispMat), [dispMat]);

  useEffect(
    () => () => {
      sil.dispose();
      blendMat.dispose();
      dispMat.dispose();
      blendQuad.dispose();
      dispQuad.dispose();
    },
    [sil, blendMat, dispMat, blendQuad, dispQuad],
  );

  useFrame(() => {
    const p = paramsRef.current;

    // 1. Render avatar as a white silhouette on black into `current`.
    const prevBg = scene.background;
    const prevOverride = scene.overrideMaterial;
    scene.background = null;
    scene.overrideMaterial = sil;
    gl.setRenderTarget(current);
    gl.setClearColor(0x000000, 1);
    gl.clear();
    gl.render(scene, camera);
    scene.overrideMaterial = prevOverride;
    scene.background = prevBg;

    // 2. Accumulate into history (read -> write).
    blendMat.uniforms.tCurrent.value = current.texture;
    blendMat.uniforms.tHistory.value = read.current.texture;
    blendMat.uniforms.uDecay.value = reducedMotion ? 0 : Number(p.decay ?? 0.9);
    gl.setRenderTarget(write.current);
    blendQuad.render(gl);

    // 3. Stylize history to screen.
    const u = dispMat.uniforms;
    u.tTrail.value = write.current.texture;
    (u.uResolution.value as THREE.Vector2).set(size.width, size.height);
    if (variant === 'velocity') {
      u.tCurrent.value = current.texture;
      u.uFlash.value = Number(p.flash ?? 1);
      (u.uCold.value as THREE.Vector3).fromArray(hexRgb(String(p.coldColor)));
      (u.uHot.value as THREE.Vector3).fromArray(hexRgb(String(p.hotColor)));
    } else {
      u.uMode.value = Number(p.mode ?? 1);
      u.uContour.value = Number(p.contour ?? 12);
      (u.uInk.value as THREE.Vector3).fromArray(hexRgb(String(p.inkColor)));
      (u.uPaper.value as THREE.Vector3).fromArray(hexRgb(String(p.paperColor)));
    }
    gl.setRenderTarget(null);
    dispQuad.render(gl);

    // 4. Swap ping-pong targets.
    const tmp = read.current;
    read.current = write.current;
    write.current = tmp;
  }, 1);

  return null;
}

export function ChronoTrails(props: FeedbackProps) {
  return <FeedbackTrails {...props} variant="chrono" />;
}

export function VelocityTrails(props: FeedbackProps) {
  return <FeedbackTrails {...props} variant="velocity" />;
}
