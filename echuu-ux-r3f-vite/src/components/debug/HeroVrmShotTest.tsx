import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { OrbitControls, Preload } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Suspense, memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { applyLayerEffect } from '@/components/lab/viewport/layerEffectMaterial';
import type { SceneEffectMode } from '@/components/lab/domain/sceneLayer';
import { computeAvatarNormalization, ensureCanonicalVrmFacing } from '@/components/lab/viewport/avatarNormalization';
import { LANDING_FRONT_TUCK_FLIP_MODEL, LANDING_FRONT_TUCK_FLIP_MOTION } from '@/data/landingHeroMotion';
import { bakeMotionForVrm, loadMotion, type LoadedMotion } from '@/lib/retarget/motionLoader';

type ShotRenderMode = 'normal' | 'silhouette-black' | 'silhouette-white';

type ShotControls = {
  freezeProgress: number;
  cameraX: number;
  cameraY: number;
  cameraZ: number;
  fov: number;
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
  rotationX: number;
  rotationY: number;
  rotationZ: number;
  positionX: number;
  positionY: number;
  positionZ: number;
  scale: number;
  targetExtent: number;
  targetCenterY: number;
  mode: ShotRenderMode;
  bg: string;
};

const DEFAULT_CONTROLS: ShotControls = {
  freezeProgress: 0.42,
  cameraX: 3,
  cameraY: 0.65,
  cameraZ: 6,
  fov: 18,
  lookAtX: 0,
  lookAtY: 1,
  lookAtZ: 0,
  rotationX: -0.2,
  rotationY: 90,
  rotationZ: -2.3,
  positionX: -0.04,
  positionY: 0.06,
  positionZ: 0,
  scale: 1.05,
  targetExtent: 1.25,
  targetCenterY: 0.78,
  mode: 'silhouette-white',
  bg: '#f4f4f0',
};

function initShotVrm(vrm: VRM) {
  if (vrm.scene.userData.__heroShotInit) return;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  ensureCanonicalVrmFacing(vrm);
  vrm.scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  vrm.scene.userData.__heroShotInit = true;
}

function resetShotVrm(vrm: VRM) {
  vrm.humanoid?.resetNormalizedPose?.();
  vrm.humanoid?.update();
  vrm.update(0);
  vrm.scene.updateMatrixWorld(true);
}

function ShotCamera({ controls }: { controls: ShotControls }) {
  const { camera } = useThree();

  useLayoutEffect(() => {
    const perspective = camera as THREE.PerspectiveCamera;
    perspective.fov = controls.fov;
    perspective.near = 0.01;
    perspective.far = 100;
    perspective.position.set(controls.cameraX, controls.cameraY, controls.cameraZ);
    perspective.lookAt(controls.lookAtX, controls.lookAtY, controls.lookAtZ);
    perspective.updateProjectionMatrix();
  }, [
    camera,
    controls.cameraX,
    controls.cameraY,
    controls.cameraZ,
    controls.fov,
    controls.lookAtX,
    controls.lookAtY,
    controls.lookAtZ,
  ]);

  return null;
}

function modeToEffect(mode: ShotRenderMode): { effect: SceneEffectMode | null; color: string } {
  if (mode === 'silhouette-black') return { effect: 'silhouette-black', color: '#171717' };
  if (mode === 'silhouette-white') return { effect: 'silhouette-white', color: '#ffffff' };
  return { effect: null, color: '#ffffff' };
}

const HeroShotModel = memo(function HeroShotModel({ controls }: { controls: ShotControls }) {
  const modelUrl = `${LANDING_FRONT_TUCK_FLIP_MODEL.url}?heroShotTest`;
  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const [motion, setMotion] = useState<LoadedMotion | null>(null);
  const [fit, setFit] = useState<{ offset: [number, number, number]; scale: number }>({
    offset: [0, 0, 0],
    scale: 1,
  });
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  useLayoutEffect(() => {
    initShotVrm(vrm);
    resetShotVrm(vrm);
    const restOffset = computeAvatarNormalization(vrm).offset;
    setFit({ offset: restOffset, scale: 1 });
  }, [vrm]);

  useEffect(() => {
    const { effect, color } = modeToEffect(controls.mode);
    if (!effect) return undefined;
    return applyLayerEffect(vrm.scene, effect, color);
  }, [controls.mode, vrm]);

  useEffect(() => {
    let cancelled = false;
    loadMotion(LANDING_FRONT_TUCK_FLIP_MOTION.url)
      .then((loaded) => {
        if (!cancelled) setMotion(loaded);
      })
      .catch((error) => {
        console.warn('[hero-vrm-shot-test] motion load failed', error);
        if (!cancelled) setMotion(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!motion) return undefined;

    const previousMixer = mixerRef.current;
    previousMixer?.stopAllAction();
    previousMixer?.uncacheRoot(vrm.scene);
    resetShotVrm(vrm);

    const baked = bakeMotionForVrm(motion, vrm as never, { includeLookAt: false });
    const clip = baked.clip;
    if (!clip) return undefined;

    const mixer = new THREE.AnimationMixer(vrm.scene);
    const action = mixer.clipAction(clip);
    action.loop = THREE.LoopOnce;
    action.clampWhenFinished = true;
    action.enabled = true;
    action.reset().play();
    action.time = THREE.MathUtils.clamp(
      clip.duration * controls.freezeProgress,
      0,
      Math.max(clip.duration - 0.001, 0),
    );
    action.paused = true;
    mixer.update(0);
    vrm.update(0);
    vrm.scene.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(vrm.scene);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const extent = Math.max(size.x, size.y, size.z, 0.001);
    const fitScale = controls.targetExtent / extent;
    setFit({
      offset: [
        controls.positionX - center.x * fitScale,
        controls.positionY + controls.targetCenterY - center.y * fitScale,
        controls.positionZ - center.z * fitScale,
      ],
      scale: controls.scale * fitScale,
    });
    mixerRef.current = mixer;

    return () => {
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheAction(clip, vrm.scene);
      mixer.uncacheClip(clip);
      mixer.uncacheRoot(vrm.scene);
      if (mixerRef.current === mixer) mixerRef.current = null;
    };
  }, [
    controls.freezeProgress,
    controls.positionX,
    controls.positionY,
    controls.positionZ,
    controls.scale,
    controls.targetCenterY,
    controls.targetExtent,
    motion,
    vrm,
  ]);

  useFrame((_, delta) => {
    vrm.update(Math.min(delta, 1 / 24));
  });

  return (
    <>
      <ShotCamera controls={controls} />
      <ambientLight intensity={1.35} />
      <directionalLight position={[0, 2.5, 3]} intensity={1.25} />
      <directionalLight position={[-2, 2.5, 2]} intensity={0.45} color="#cfe9ff" />
      <group
        position={fit.offset}
        rotation={[
          THREE.MathUtils.degToRad(controls.rotationX),
          THREE.MathUtils.degToRad(controls.rotationY),
          THREE.MathUtils.degToRad(controls.rotationZ),
        ]}
        scale={fit.scale}
      >
        <primitive object={vrm.scene} />
      </group>
    </>
  );
});

function ScreenshotButton() {
  const handleClick = useCallback(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.hero-shot-test__stage canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'hero-vrm-shot.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, []);

  return (
    <button type="button" onClick={handleClick}>
      保存 PNG
    </button>
  );
}

export default function HeroVrmShotTest() {
  const [controls, setControls] = useState<ShotControls>(DEFAULT_CONTROLS);
  const [hidePanel, setHidePanel] = useState(false);

  const update = useCallback(<K extends keyof ShotControls>(key: K, value: ShotControls[K]) => {
    setControls((prev) => ({ ...prev, [key]: value }));
  }, []);

  return (
    <main className="hero-shot-test" style={{ background: controls.bg }}>
      <section className="hero-shot-test__stage" aria-label="Hero VRM shot test">
        <Canvas
          dpr={[1, 2]}
          gl={{
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: true,
            powerPreference: 'high-performance',
          }}
          camera={{
            fov: controls.fov,
            position: [controls.cameraX, controls.cameraY, controls.cameraZ],
            near: 0.01,
            far: 100,
          }}
          onCreated={({ gl }) => {
            gl.setClearColor(new THREE.Color(controls.bg), 1);
          }}
        >
          <color attach="background" args={[controls.bg]} />
          <Suspense fallback={null}>
            <HeroShotModel controls={controls} />
          </Suspense>
          <OrbitControls
            makeDefault
            enableDamping
            target={[controls.lookAtX, controls.lookAtY, controls.lookAtZ]}
            minDistance={0.8}
            maxDistance={8}
          />
          <Preload all />
        </Canvas>
      </section>

      <div className={`hero-shot-test__panel${hidePanel ? ' is-hidden' : ''}`}>
        <div className="hero-shot-test__panel-head">
          <div>
            <h1>Hero VRM Shot Test</h1>
            <p>同源：naked.vrm + emote_front_tuck_flip。调好角度后隐藏面板拍图。</p>
          </div>
          <button type="button" onClick={() => setHidePanel((value) => !value)}>
            {hidePanel ? '显示面板' : '隐藏面板'}
          </button>
        </div>

        {!hidePanel ? (
          <>
            <div className="hero-shot-test__actions">
              <ScreenshotButton />
              <button type="button" onClick={() => setControls(DEFAULT_CONTROLS)}>
                回到首页默认角度
              </button>
            </div>

            <label>
              渲染模式
              <select value={controls.mode} onChange={(event) => update('mode', event.target.value as ShotRenderMode)}>
                <option value="silhouette-black">黑色剪影</option>
                <option value="silhouette-white">白色剪影</option>
                <option value="normal">正常材质</option>
              </select>
            </label>

            <label>
              背景色
              <input type="color" value={controls.bg} onChange={(event) => update('bg', event.target.value)} />
            </label>

            <ControlSlider label="冻结帧" value={controls.freezeProgress} min={0} max={1} step={0.005} onChange={(v) => update('freezeProgress', v)} />
            <ControlSlider label="FOV" value={controls.fov} min={8} max={55} step={0.5} onChange={(v) => update('fov', v)} />
            <ControlSlider label="Camera X" value={controls.cameraX} min={-3} max={3} step={0.01} onChange={(v) => update('cameraX', v)} />
            <ControlSlider label="Camera Y" value={controls.cameraY} min={0} max={3} step={0.01} onChange={(v) => update('cameraY', v)} />
            <ControlSlider label="Camera Z" value={controls.cameraZ} min={1} max={7} step={0.01} onChange={(v) => update('cameraZ', v)} />
            <ControlSlider label="LookAt Y" value={controls.lookAtY} min={0} max={2.5} step={0.01} onChange={(v) => update('lookAtY', v)} />
            <ControlSlider label="旋转 X" value={controls.rotationX} min={-90} max={90} step={0.2} onChange={(v) => update('rotationX', v)} />
            <ControlSlider label="旋转 Y" value={controls.rotationY} min={-180} max={180} step={0.2} onChange={(v) => update('rotationY', v)} />
            <ControlSlider label="旋转 Z" value={controls.rotationZ} min={-90} max={90} step={0.2} onChange={(v) => update('rotationZ', v)} />
            <ControlSlider label="画面 X" value={controls.positionX} min={-1.5} max={1.5} step={0.01} onChange={(v) => update('positionX', v)} />
            <ControlSlider label="画面 Y" value={controls.positionY} min={-1.5} max={1.5} step={0.01} onChange={(v) => update('positionY', v)} />
            <ControlSlider label="缩放" value={controls.scale} min={0.2} max={2.5} step={0.01} onChange={(v) => update('scale', v)} />
            <ControlSlider label="构图高度" value={controls.targetExtent} min={0.5} max={3} step={0.01} onChange={(v) => update('targetExtent', v)} />
            <ControlSlider label="中心 Y" value={controls.targetCenterY} min={0} max={2} step={0.01} onChange={(v) => update('targetCenterY', v)} />
          </>
        ) : null}
      </div>
    </main>
  );
}

function ControlSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="hero-shot-test__slider">
      <span>
        {label}
        <b>{value.toFixed(step < 0.01 ? 3 : 2)}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
