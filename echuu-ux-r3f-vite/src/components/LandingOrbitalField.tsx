import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import {
  getOrbitalIntroProgress,
  LANDING_ORBITAL_ELLIPSES,
  LANDING_ORBITAL_TILT_RAD,
} from '../lib/landing-orbital-config';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

const ORBITAL_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ORBITAL_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uIntro;
uniform vec3 uHover;
uniform float uAspect;
uniform float uTilt;
uniform vec2 uCenter0;
uniform vec2 uCenter1;
uniform vec2 uCenter2;
uniform vec2 uRadii0;
uniform vec2 uRadii1;
uniform vec2 uRadii2;

varying vec2 vUv;

float sdEllipse(vec2 p, vec2 ab) {
  p = abs(p);
  if (p.y > p.x) {
    p = p.yx;
    ab = ab.yx;
  }
  float l = ab.y * ab.y - ab.x * ab.x;
  float m = ab.x * p.x / l;
  float n = ab.y * p.y / l;
  float m2 = m * m;
  float n2 = n * n;
  float c = (m2 + n2 - 1.0) / 3.0;
  float c3 = c * c * c;
  float q = c3 + m2 * n2 * 2.0;
  float d = c3 + m2 * n2;
  float g = m + m * n2;
  float co;
  if (d < 0.0) {
    float h = acos(q / c3) / 3.0;
    float s = cos(h);
    float t = sin(h) * sqrt(3.0);
    float rx = sqrt(-c * (s + t + 2.0) + m2);
    float ry = sqrt(-c * (s - t + 2.0) + m2);
    co = (ry + sign(ab.y - ab.x) * rx + abs(g) / (rx * ry) - m) / 2.0;
  } else {
    float h = 2.0 * m * n * sqrt(d);
    float s = sign(q + h + 0.5) * pow(abs(q + h), 1.0 / 3.0);
    float u = sign(q - h + 0.5) * pow(abs(q - h), 1.0 / 3.0);
    float rx = -s - u - c * 4.0 + 2.0 * m2;
    float ry = (s - u) * sqrt(3.0);
    float rm = sqrt(rx * rx + ry * ry);
    co = (ry / sqrt(rm - rx) * (2.0 * m / rm) - m) / 2.0;
  }
  vec2 r = ab * vec2(co, sqrt(max(0.0, 1.0 - co * co)));
  return length(r - p) * sign(p.y - r.y);
}

float sdEllipseOriented(vec2 p, vec2 center, vec2 radii, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  vec2 q = p - center;
  q = mat2(c, s, -s, c) * q;
  return sdEllipse(q, radii);
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float ellipseOutline(float d, float width) {
  return 1.0 - smoothstep(width, width + 0.0035, abs(d));
}

float ellipseFill(float d, float fillAmt) {
  return fillAmt * (1.0 - smoothstep(-0.001, 0.012, d));
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);

  float d0 = sdEllipseOriented(p, uCenter0, uRadii0, uTilt);
  float d1 = sdEllipseOriented(p, uCenter1, uRadii1, uTilt);
  float d2 = sdEllipseOriented(p, uCenter2, uRadii2, uTilt);

  float blendK = mix(0.04, 0.11, uIntro);
  float dUnion = smin(d0, smin(d1, d2, blendK), blendK);

  float pulse = 0.92 + 0.08 * sin(uTime * 1.6);
  float outlineUnion = ellipseOutline(dUnion, 0.0065) * pulse;
  float outline0 = ellipseOutline(d0, 0.0065);
  float outline1 = ellipseOutline(d1, 0.0065);
  float outline2 = ellipseOutline(d2, 0.0065);
  float outline = max(outlineUnion, max(outline0, max(outline1, outline2)));

  float fill0 = ellipseFill(d0, uHover.x);
  float fill1 = ellipseFill(d1, uHover.y);
  float fill2 = ellipseFill(d2, uHover.z);
  float fill = max(fill0, max(fill1, fill2));

  vec3 mint = vec3(0.545, 1.0, 0.918);
  vec3 white = vec3(0.965, 1.0, 0.992);
  vec3 glowMint = vec3(0.42, 0.98, 0.86);

  vec3 col = white * outline;
  col = mix(col, glowMint, outline * 0.35);
  col = mix(col, mint, fill * 0.72);

  float alpha = clamp(outline * 0.92 + fill * 0.52, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}
`;

type OrbitalUniforms = {
  uTime: { value: number };
  uIntro: { value: number };
  uHover: { value: THREE.Vector3 };
  uAspect: { value: number };
  uTilt: { value: number };
  uCenter0: { value: THREE.Vector2 };
  uCenter1: { value: THREE.Vector2 };
  uCenter2: { value: THREE.Vector2 };
  uRadii0: { value: THREE.Vector2 };
  uRadii1: { value: THREE.Vector2 };
  uRadii2: { value: THREE.Vector2 };
};

function toAspectCenter(x: number, y: number, aspect: number): THREE.Vector2 {
  return new THREE.Vector2((x - 0.5) * aspect, -(y - 0.5));
}

function toAspectRadii(rx: number, ry: number, aspect: number): THREE.Vector2 {
  return new THREE.Vector2(rx * aspect, ry);
}

function lerpCenter(
  from: readonly [number, number],
  to: readonly [number, number],
  t: number,
  aspect: number,
): THREE.Vector2 {
  const x = from[0] + (to[0] - from[0]) * t;
  const y = from[1] + (to[1] - from[1]) * t;
  return toAspectCenter(x, y, aspect);
}

const OrbitalPlane = memo(function OrbitalPlane({
  introRef,
  hoverRef,
  reducedMotion,
}: {
  introRef: MutableRefObject<number>;
  hoverRef: MutableRefObject<[number, number, number]>;
  reducedMotion: boolean;
}) {
  const { size } = useThree();
  const aspect = size.width / Math.max(size.height, 1);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const timeRef = useRef(0);

  const uniforms = useMemo<OrbitalUniforms>(
    () => ({
      uTime: { value: 0 },
      uIntro: { value: reducedMotion ? 1 : 0 },
      uHover: { value: new THREE.Vector3(0, 0, 0) },
      uAspect: { value: aspect },
      uTilt: { value: LANDING_ORBITAL_TILT_RAD },
      uCenter0: { value: new THREE.Vector2() },
      uCenter1: { value: new THREE.Vector2() },
      uCenter2: { value: new THREE.Vector2() },
      uRadii0: { value: new THREE.Vector2() },
      uRadii1: { value: new THREE.Vector2() },
      uRadii2: { value: new THREE.Vector2() },
    }),
    [aspect, reducedMotion],
  );

  useFrame((_, delta) => {
    const mat = materialRef.current;
    if (!mat) return;

    timeRef.current += delta;
    const intro = introRef.current;
    const [left, center, right] = LANDING_ORBITAL_ELLIPSES;
    const hover = hoverRef.current;

    mat.uniforms.uTime.value = timeRef.current;
    mat.uniforms.uIntro.value = intro;
    mat.uniforms.uAspect.value = aspect;
    mat.uniforms.uHover.value.set(hover[0], hover[1], hover[2]);

    mat.uniforms.uCenter0.value.copy(
      lerpCenter(left.enterFrom, left.center, intro, aspect),
    );
    mat.uniforms.uCenter1.value.copy(
      lerpCenter(center.enterFrom, center.center, intro, aspect),
    );
    mat.uniforms.uCenter2.value.copy(
      lerpCenter(right.enterFrom, right.center, intro, aspect),
    );

    mat.uniforms.uRadii0.value.copy(toAspectRadii(left.radii[0], left.radii[1], aspect));
    mat.uniforms.uRadii1.value.copy(toAspectRadii(center.radii[0], center.radii[1], aspect));
    mat.uniforms.uRadii2.value.copy(toAspectRadii(right.radii[0], right.radii[1], aspect));
  });

  return (
    <mesh>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={ORBITAL_VERTEX}
        fragmentShader={ORBITAL_FRAGMENT}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
});

type LandingOrbitalFieldProps = {
  onCenterAction?: () => void;
  showCharacter?: boolean;
  characterSrc?: string;
  playIconSrc?: string;
};

export const LandingOrbitalField = memo(function LandingOrbitalField({
  onCenterAction,
  showCharacter = true,
  characterSrc,
  playIconSrc,
}: LandingOrbitalFieldProps) {
  const reducedMotion = usePrefersReducedMotion();
  const introRef = useRef(reducedMotion ? 1 : 0);
  const hoverRef = useRef<[number, number, number]>([0, 0, 0]);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const startedAtRef = useRef(typeof performance !== 'undefined' ? performance.now() : 0);

  useEffect(() => {
    if (reducedMotion) {
      introRef.current = 1;
      return;
    }
    let frameId = 0;
    const tick = (now: number) => {
      introRef.current = getOrbitalIntroProgress(now - startedAtRef.current, false);
      if (introRef.current < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [reducedMotion]);

  useEffect(() => {
    const next: [number, number, number] = [0, 0, 0];
    if (hoverIndex === 0) next[0] = 1;
    if (hoverIndex === 1) next[1] = 1;
    if (hoverIndex === 2) next[2] = 1;
    hoverRef.current = next;
  }, [hoverIndex]);

  const setHover = (index: number | null) => {
    setHoverIndex(index);
  };

  return (
    <div className="landing-orbital-field" aria-hidden={false}>
      <Canvas
        className="landing-orbital-field__canvas"
        orthographic
        camera={{ position: [0, 0, 1], zoom: 1, near: 0.1, far: 10 }}
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        style={{ pointerEvents: 'none' }}
      >
        <OrbitalPlane introRef={introRef} hoverRef={hoverRef} reducedMotion={reducedMotion} />
      </Canvas>

      <div className="landing-orbital-hit-zones">
        <button
          type="button"
          className="landing-orbital-hit-zone landing-orbital-hit-zone--left"
          aria-label="Left orbit"
          onMouseEnter={() => setHover(0)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(0)}
          onBlur={() => setHover(null)}
        />
        <button
          type="button"
          className="landing-orbital-hit-zone landing-orbital-hit-zone--center"
          aria-label="Create streamer"
          onMouseEnter={() => setHover(1)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(1)}
          onBlur={() => setHover(null)}
          onClick={onCenterAction}
        />
        <button
          type="button"
          className="landing-orbital-hit-zone landing-orbital-hit-zone--right"
          aria-label="Right orbit"
          onMouseEnter={() => setHover(2)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(2)}
          onBlur={() => setHover(null)}
        />
      </div>

      <div
        className={`landing-orbital-center-stack${hoverIndex === 1 ? ' is-hovered' : ''}`}
      >
        {showCharacter && characterSrc ? (
          <img className="landing-orbital-center-stack__character" src={characterSrc} alt="" />
        ) : null}
        {playIconSrc ? (
          <button
            type="button"
            className="landing-orbital-center-stack__play hero-play"
            onClick={onCenterAction}
            aria-label="Create Streamer"
          >
            <img src={playIconSrc} alt="" />
          </button>
        ) : null}
      </div>
    </div>
  );
});
