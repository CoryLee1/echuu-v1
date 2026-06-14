import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import { Suspense, memo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import ShaderRunner from './ShaderRunner';
import { MediaContext, MediaLoader, SceneBackdrop, type Media } from './media';
import type { ShaderEffectDef } from './effectsRegistry';
import type { ParamValues } from './effects/effectKit';

export interface CameraState {
  distance: number;
  /** Vertical pan: camera and look-target share this height, so it actually reframes. */
  height: number;
  fov: number;
}

export const DEFAULT_CAMERA: CameraState = { distance: 6, height: -0.1, fov: 32 };

export interface StageMedia {
  background: Media | null;
  content: Media | null;
}

function CameraRig({ distance, height, fov }: CameraState) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  useEffect(() => {
    camera.position.set(0, height, distance);
    camera.fov = fov;
    camera.lookAt(0, height, 0); // horizontal look -> Height pans vertically
    camera.updateProjectionMatrix();
  }, [camera, distance, height, fov]);
  return null;
}

function StageLights() {
  return (
    <>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#ffffff', '#404048', 0.5]} />
      <directionalLight position={[3, 4, 5]} intensity={1.1} />
      <directionalLight position={[-4, 2, -3]} intensity={0.35} />
    </>
  );
}

/** Grabs one frame to a JPEG data URL ~0.6s after the scene is live (for gallery thumbnails). */
function SnapshotGrabber({ onSnapshot }: { onSnapshot: (dataUrl: string) => void }) {
  const gl = useThree((state) => state.gl);
  const frames = useRef(0);
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    frames.current += 1;
    if (frames.current === 36) {
      done.current = true;
      try {
        onSnapshot(gl.domElement.toDataURL('image/jpeg', 0.72));
      } catch {
        /* tainted / context lost — skip thumbnail */
      }
    }
  });
  return null;
}

export interface EffectStageProps {
  effect: ShaderEffectDef;
  params: ParamValues;
  quality: 'preview' | 'full';
  active: boolean;
  reducedMotion: boolean;
  camera?: CameraState;
  media?: StageMedia;
  onSnapshot?: (dataUrl: string) => void;
}

function StageContent({ effect, params, active, reducedMotion }: Pick<EffectStageProps, 'effect' | 'params' | 'active' | 'reducedMotion'>) {
  if (effect.Runner) {
    return <effect.Runner controls={effect.controls} params={params} reducedMotion={reducedMotion} active={active} />;
  }
  if (effect.FeedbackComponent) {
    return (
      <>
        <ShaderRunner active={active} />
        <effect.FeedbackComponent controls={effect.controls} params={params} reducedMotion={reducedMotion} active={active} />
      </>
    );
  }
  const passes: JSX.Element[] = [];
  if (effect.PostComponent) {
    passes.push(<effect.PostComponent key="main" controls={effect.controls} params={params} reducedMotion={reducedMotion} />);
  }
  if (effect.bloom) {
    passes.push(<Bloom key="bloom" intensity={1.2} luminanceThreshold={0.55} luminanceSmoothing={0.2} mipmapBlur />);
  }
  return (
    <>
      <ShaderRunner active={active} />
      {passes.length ? <EffectComposer enableNormalPass={false}>{passes}</EffectComposer> : null}
    </>
  );
}

/**
 * Single source of truth for rendering one effect on the running-Cory subject.
 * Used by the gallery (preview), the hidden thumbnail generator, and the detail
 * view (full) — so previews never drift from the editable view.
 */
function EffectStage({
  effect,
  params,
  quality,
  active,
  reducedMotion,
  camera = DEFAULT_CAMERA,
  media,
  onSnapshot,
}: EffectStageProps) {
  const preview = quality === 'preview';
  const contentTexRef = useRef<THREE.Texture | null>(null);

  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, camera.height, camera.distance], fov: camera.fov }}
      dpr={preview ? [1, 1] : [1, 2]}
      gl={{
        antialias: !preview,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: Boolean(onSnapshot),
      }}
    >
      <CameraRig {...camera} />
      <StageLights />
      <MediaContext.Provider value={{ contentTexRef }}>
        <Suspense fallback={null}>
          <SceneBackdrop media={media?.background ?? null} color={effect.background} />
          <MediaLoader media={media?.content ?? null} targetRef={contentTexRef} />
          <StageContent effect={effect} params={params} active={active} reducedMotion={reducedMotion} />
          {onSnapshot ? <SnapshotGrabber onSnapshot={onSnapshot} /> : null}
        </Suspense>
      </MediaContext.Provider>
    </Canvas>
  );
}

export default memo(EffectStage);
