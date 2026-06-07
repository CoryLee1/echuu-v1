import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { LANDING_HERO_FIGMA_1146 } from '../data/landingHeroAssets';
import {
  getOrbitalIntroProgress,
  LANDING_ORBITAL_ELLIPSES,
  LANDING_ORBITAL_TILT_RAD,
} from '../lib/landing-orbital-config';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

const LANDING_ORBITAL_RING_PATH =
  'M451.773 10C572.14 10 681.601 32.9576 761.344 70.5146C840.305 107.704 893.547 161.056 893.547 223.355C893.547 285.655 840.305 339.007 761.344 376.196C681.601 413.753 572.14 436.711 451.773 436.711C331.407 436.711 221.945 413.753 142.202 376.196C63.2409 339.007 10 285.655 10 223.355C10 161.056 63.2409 107.704 142.202 70.5146C221.945 32.9575 331.407 10 451.773 10Z';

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

float sdEllipse(vec2 p, vec2 r) {
  p /= max(r, vec2(0.0001));
  float k = length(p);
  return (k - 1.0) * min(r.x, r.y);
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

float ellipseFill(float d, float fillAmt) {
  return fillAmt * (1.0 - smoothstep(-0.002, 0.022, d));
}

void main() {
  vec2 p = vec2((vUv.x - 0.5) * uAspect * 2.0, (vUv.y - 0.5) * -2.0);

  float d0 = sdEllipseOriented(p, uCenter0, uRadii0, uTilt);
  float d1 = sdEllipseOriented(p, uCenter1, uRadii1, uTilt);
  float d2 = sdEllipseOriented(p, uCenter2, uRadii2, uTilt);

  float blendK = mix(0.06, 0.14, uIntro);
  float dUnion = smin(d0, smin(d1, d2, blendK), blendK);

  // DOM SVG layers own hover fill for all three ellipses. The shader only adds
  // a shared soft union tint so stroke/fill weight stays consistent.
  float unionGlow = exp(-abs(dUnion) * 32.0) * 0.08 * uIntro;

  vec3 mint = vec3(0.48, 0.98, 0.86);
  vec3 col = mint * unionGlow;

  float alpha = clamp(unionGlow * 0.18, 0.0, 0.18);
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
  return new THREE.Vector2((x - 0.5) * 2 * aspect, -(y - 0.5) * 2);
}

function toAspectRadii(rx: number, ry: number, aspect: number): THREE.Vector2 {
  return new THREE.Vector2(rx * 2 * aspect, ry * 2);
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
  const { size, viewport } = useThree();
  const aspect = size.width / Math.max(size.height, 1);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const timeRef = useRef(0);

  const uniforms = useMemo<OrbitalUniforms>(
    () => ({
      uTime: { value: 0 },
      uIntro: { value: reducedMotion ? 1 : 0 },
      uHover: { value: new THREE.Vector3(0, 0, 0) },
      uAspect: { value: aspect },
      // Negate to match CSS rotate(-47deg) in screen space (y-down).
      uTilt: { value: -LANDING_ORBITAL_TILT_RAD },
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
    <mesh scale={[viewport.width, viewport.height, 1]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={ORBITAL_VERTEX}
        fragmentShader={ORBITAL_FRAGMENT}
        transparent
        depthWrite={false}
        blending={THREE.NormalBlending}
      />
    </mesh>
  );
});

type LandingOrbitalFieldProps = {
  onCenterAction?: () => void;
  onLeftAction?: () => void;
  onRightAction?: () => void;
  showCharacter?: boolean;
  characterSrc?: string;
  playIconSrc?: string;
  ellipseLeftSrc?: string;
  ellipseRightSrc?: string;
  ellipseCenterFillSrc?: string;
  ellipseCenterRingSrc?: string;
};

export const LandingOrbitalField = memo(function LandingOrbitalField({
  onCenterAction,
  onLeftAction,
  onRightAction,
  showCharacter = true,
  characterSrc = LANDING_HERO_FIGMA_1146.characterFigure,
  ellipseLeftSrc = LANDING_HERO_FIGMA_1146.ellipseLeft,
  ellipseRightSrc = LANDING_HERO_FIGMA_1146.ellipseLeft,
  ellipseCenterFillSrc = LANDING_HERO_FIGMA_1146.ellipseCenterB,
  ellipseCenterRingSrc = LANDING_HERO_FIGMA_1146.ellipseLeft,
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
      <div
        className={`hero-orbit hero-orbit-left landing-orbital-side landing-orbital-side--left${hoverIndex === 0 ? ' is-hovered' : ''}`}
        aria-hidden
      >
        <div className="hero-orbit__tilt hero-orbit__tilt--left">
          <img className="hero-orbit__fill" src={ellipseCenterFillSrc} alt="" />
          <img className="hero-orbit__ring" src={ellipseCenterRingSrc || ellipseLeftSrc} alt="" />
          <span className="landing-orbital-chip landing-orbital-chip--left">About</span>
        </div>
      </div>

      <div
        className={`hero-orbit hero-orbit-right landing-orbital-side landing-orbital-side--right${hoverIndex === 2 ? ' is-hovered' : ''}`}
        aria-hidden
      >
        <div className="hero-orbit__tilt hero-orbit__tilt--right">
          <img className="hero-orbit__fill" src={ellipseCenterFillSrc} alt="" />
          <img className="hero-orbit__ring" src={ellipseCenterRingSrc || ellipseRightSrc} alt="" />
          <span className="landing-orbital-chip landing-orbital-chip--right">Playground</span>
        </div>
      </div>

      <Canvas
        className="landing-orbital-field__canvas"
        orthographic
        camera={{ position: [0, 0, 1], zoom: 1, near: 0.1, far: 10 }}
        dpr={[1, 1.5]}
        frameloop="always"
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        style={{ pointerEvents: 'none' }}
      >
        <OrbitalPlane introRef={introRef} hoverRef={hoverRef} reducedMotion={reducedMotion} />
      </Canvas>

      <div className="hero-middle-oval-stack">
        <div
          className={`hero-middle-oval-stack__tilt${hoverIndex === 1 ? ' is-hovered' : ''}`}
          onMouseEnter={() => setHover(1)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(1)}
          onBlur={() => setHover(null)}
          onClick={onCenterAction}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onCenterAction?.();
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Create Streamer"
        >
          <img
            className="hero-middle-oval-stack__fill"
            src={ellipseCenterFillSrc}
            alt=""
            aria-hidden
          />
          {showCharacter && characterSrc ? (
            <img className="hero-vrm-silhouette" src={characterSrc} alt="" />
          ) : null}
          <img
            className="hero-middle-oval-stack__ring"
            src={ellipseCenterRingSrc}
            alt=""
            aria-hidden
          />
          <svg
            className="landing-orbital-draw-ring"
            viewBox="0 0 903.547 446.711"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="landing-orbital-draw-gradient"
                x1="504.393"
                y1="426.711"
                x2="241.935"
                y2="232.851"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="white" />
                <stop offset="0.533654" stopColor="#A1FFB4" />
                <stop offset="1" stopColor="#8BFFEA" />
              </linearGradient>
            </defs>
            <path
              d={LANDING_ORBITAL_RING_PATH}
              pathLength={1}
              stroke="url(#landing-orbital-draw-gradient)"
              strokeWidth={20}
            />
          </svg>
          <span className="landing-orbital-chip landing-orbital-chip--center">Create Streamer</span>
        </div>
      </div>

      <div className="landing-orbital-hit-zones">
        <button
          type="button"
          className="landing-orbital-hit-zone landing-orbital-hit-zone--left"
          aria-label="About"
          onMouseEnter={() => setHover(0)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(0)}
          onBlur={() => setHover(null)}
          onClick={onLeftAction}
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
          aria-label="Playground"
          onMouseEnter={() => setHover(2)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(2)}
          onBlur={() => setHover(null)}
          onClick={onRightAction}
        />
      </div>
    </div>
  );
});
