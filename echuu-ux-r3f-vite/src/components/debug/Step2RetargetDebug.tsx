import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { DEFAULT_CHARACTER_MODELS } from '../../data/characterModels';
import { VROID_ANIMATIONS, VROID_POSES } from '../../data/vroidAnimations';
import { publicUrl } from '../../lib/publicUrl';
import {
  bakeMotionForVrm,
  allPresets,
  loadMotion,
  pickBodyMotionClipIndex,
  remapAnimationToVrm,
  type LoadedMotion,
  type MotionFormat,
  type RetargetOptions,
  type RootMotionMode,
  type RotationRetargetMode,
} from '../../lib/retarget';
import type { RetargetReport } from '../../lib/retarget/types';
import { computeAvatarNormalization } from '../lab/viewport/avatarNormalization';

type MotionSource = {
  id: string;
  label: string;
  url: string;
  format: MotionFormat;
};

const VROID_DISPLAY_NAMES: Record<string, string> = {
  DAMAGED00: 'Damaged 0',
  DAMAGED01: 'Damaged 1',
  Hub_laugh01: 'Laughing',
  REFLESH00: 'Tired',
  SLIDE00: 'Sliding',
  WIN00: 'Victory',
  emote_hey: 'Hey!',
  UMATOBI00: 'Vaulting Horse',
};

function vroidDisplayName(name: string) {
  const displayName = VROID_DISPLAY_NAMES[name];
  return displayName ? `${displayName} (${name})` : name;
}

const VROID_MOTION_SOURCES: MotionSource[] = [
  ...VROID_ANIMATIONS.map((item) => ({
    id: `vroid-animation-${item.id}`,
    label: `VRoid 动作: ${vroidDisplayName(item.name)}`,
    url: item.url,
    format: 'vrma' as const,
  })),
  ...VROID_POSES.map((item) => ({
    id: `vroid-pose-${item.id}`,
    label: `VRoid 姿势: ${vroidDisplayName(item.name)}`,
    url: item.url,
    format: 'vrma' as const,
  })),
];

// Motion sources are data-driven — NOT hardcoded to "FBX → VRM". Each source
// declares its own format and the right pipeline is picked from it (FBX/BVH/GLTF
// go through the retarget kernel; VRMA binds directly via createVRMAnimationClip).
const MOTION_SOURCES: MotionSource[] = [
  {
    id: 'step2pure-fbx',
    label: 'step2pure.fbx（FBX/J_Bip 已验证工作流）',
    url: publicUrl('assets/animation/step2pure.fbx'),
    format: 'fbx',
  },
  {
    id: 'step2-fbx',
    label: 'step2.fbx（FBX 重定向）',
    url: publicUrl('assets/animation/step2.fbx'),
    format: 'fbx',
  },
  {
    id: 'step22-fbx',
    label: 'step22.fbx（FBX 重定向）',
    url: publicUrl('assets/animation/step22.fbx'),
    format: 'fbx',
  },
  {
    id: 'guidancestep2-glb',
    label: 'guidancestep2.glb（Blender GLB 对照）',
    url: publicUrl('assets/animation/guidancestep2.glb'),
    format: 'gltf',
  },
  {
    id: 'guidance2-vrma',
    label: 'guidance2.vrma（VRMA 直绑）',
    url: publicUrl('assets/animation/guidance2.vrma'),
    format: 'vrma',
  },
  ...VROID_MOTION_SOURCES,
];

const AUTO_CLIP = -1;
const AUTO_PROFILE = 'auto';
const AUTO_ROTATION = 'auto';
const AUTO_ROOT_MOTION = 'auto';

type ClipInfo = {
  index: number;
  name: string;
  duration: number;
  tracks: number;
  hasBody: boolean;
};

/** Enumerate every clip in a loaded file so the user can pick the take to map. */
function describeClips(clips: THREE.AnimationClip[]): ClipInfo[] {
  return clips.map((clip, index) => ({
    index,
    name: clip.name || `clip ${index}`,
    duration: clip.duration,
    tracks: clip.tracks.length,
    hasBody: clip.tracks.some((track) => track.name.endsWith('.quaternion')),
  }));
}

type MotionMeta = {
  clipIndex: number;
  clipName: string;
  duration: number;
  clipCount: number;
};

type LocalTransformSnapshot = {
  object: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
};

function captureLocalTransforms(root: THREE.Object3D): LocalTransformSnapshot[] {
  const snapshots: LocalTransformSnapshot[] = [];
  root.traverse((object) => {
    snapshots.push({
      object,
      position: object.position.clone(),
      quaternion: object.quaternion.clone(),
      scale: object.scale.clone(),
    });
  });
  return snapshots;
}

function restoreLocalTransforms(snapshots: LocalTransformSnapshot[] | null) {
  if (!snapshots) return;
  for (const snapshot of snapshots) {
    snapshot.object.position.copy(snapshot.position);
    snapshot.object.quaternion.copy(snapshot.quaternion);
    snapshot.object.scale.copy(snapshot.scale);
    snapshot.object.updateMatrix();
  }
  snapshots[0]?.object.updateWorldMatrix(true, true);
}

type PanelProps = {
  clockTime: number;
  playing: boolean;
  clipChoice: number;
  onMeta: (meta: MotionMeta) => void;
};

function SceneLights() {
  return (
    <>
      <ambientLight intensity={1.15} />
      <directionalLight position={[2.5, 4, 3]} intensity={1.35} />
      <directionalLight position={[-2, 2.5, 2]} intensity={0.45} color="#cfe9ff" />
    </>
  );
}

function hideCameras(root: THREE.Object3D) {
  root.traverse((child) => {
    if ((child as THREE.Camera).isCamera) child.visible = false;
  });
}

/** Resolve the clip index to actually use: explicit choice, else auto body-pick. */
function resolveClipIndex(clips: THREE.AnimationClip[], choice: number): number {
  if (choice >= 0 && choice < clips.length) return choice;
  return pickBodyMotionClipIndex(clips) ?? 0;
}

/** Raw source-skeleton preview. Only meaningful for skeleton-based motion (FBX/BVH/GLTF). */
function FbxRawPanel({ url, clockTime, playing, clipChoice, onMeta }: PanelProps & { url: string }) {
  const fbx = useLoader(FBXLoader, url);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const rootRef = useRef<THREE.Group>(null);

  // IMPORTANT: useLoader caches by URL, so this `fbx` is the SAME instance the
  // retarget panel reads as its rest pose. Animate a clone here so this panel's
  // mixer never mutates the shared source (otherwise rest-offset retarget reads
  // a posed frame as "rest" and the whole mapping collapses to identity).
  const model = useMemo(() => cloneSkeleton(fbx), [fbx]);

  const { clip, clipIndex } = useMemo(() => {
    const clips = fbx.animations ?? [];
    const index = resolveClipIndex(clips, clipChoice);
    return { clip: clips[index], clipIndex: index };
  }, [fbx, clipChoice]);

  useEffect(() => {
    hideCameras(model);
    onMeta({
      clipIndex,
      clipName: clip?.name ?? 'none',
      duration: clip?.duration ?? 0,
      clipCount: fbx.animations?.length ?? 0,
    });
  }, [clip, clipIndex, fbx, model, onMeta]);

  useEffect(() => {
    if (!clip) return undefined;
    mixerRef.current = new THREE.AnimationMixer(model);
    const action = mixerRef.current.clipAction(clip);
    action.play();
    action.paused = true;
    actionRef.current = action;
    return () => {
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [clip, model]);

  useFrame((_, delta) => {
    const action = actionRef.current;
    const mixer = mixerRef.current;
    if (!action || !mixer) return;
    if (playing) {
      action.time = Math.min(action.time + delta, action.getClip().duration);
    } else {
      action.time = clockTime;
    }
    mixer.update(0);
  });

  useEffect(() => {
    const action = actionRef.current;
    if (!action || playing) return;
    action.time = clockTime;
    mixerRef.current?.update(0);
  }, [clockTime, playing]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // Blender FBX export is often in centimeters (~100x). Normalize to ~1.6m so
    // the source actually fits the camera instead of filling the viewport.
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = size.y > 1e-3 ? 1.6 / size.y : 1;
    model.scale.setScalar(scale);
    const scaled = new THREE.Box3().setFromObject(model);
    const center = scaled.getCenter(new THREE.Vector3());
    root.position.set(-center.x, -scaled.min.y, -center.z);
  }, [model]);

  return (
    <group ref={rootRef}>
      <primitive object={model} />
    </group>
  );
}

function useVrm(vrmUrl: string): VRM {
  const gltf = useLoader(GLTFLoader, vrmUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  return (gltf as { userData: { vrm: VRM } }).userData.vrm;
}

/**
 * Generic motion → VRM panel. The pipeline is chosen from the source format, not
 * hardcoded: FBX/BVH/GLTF run the retarget kernel, VRMA binds directly. The motion
 * is loaded async via `loadMotion`, then baked onto the chosen VRM. It also reports
 * the full clip list up so the parent can offer a per-take picker.
 */
function MotionTargetPanel({
  clockTime,
  playing,
  clipChoice,
  onMeta,
  onReport,
  onClips,
  vrmUrl,
  source,
  retargetOptions,
}: PanelProps & {
  onReport: (report: RetargetReport) => void;
  onClips: (clips: ClipInfo[]) => void;
  vrmUrl: string;
  source: MotionSource;
  retargetOptions: Omit<RetargetOptions, 'clipIndex'>;
}) {
  const vrm = useVrm(vrmUrl);
  const [motion, setMotion] = useState<LoadedMotion | null>(null);
  const [vrmReady, setVrmReady] = useState(false);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const restPoseRef = useRef<LocalTransformSnapshot[] | null>(null);
  const offsetRef = useRef<[number, number, number]>([0, 0, 0]);

  useEffect(() => {
    let alive = true;
    setMotion(null);
    loadMotion(source.url, source.format)
      .then((loaded) => {
        if (alive) setMotion(loaded);
      })
      .catch((error) => console.error(`[step2] motion load failed (${source.id})`, error));
    return () => {
      alive = false;
    };
  }, [source.url, source.format, source.id]);

  useEffect(() => {
    setVrmReady(false);
    VRMUtils.removeUnnecessaryVertices(vrm.scene);
    VRMUtils.removeUnnecessaryJoints(vrm.scene);
    offsetRef.current = computeAvatarNormalization(vrm).offset;
    vrm.update(0);
    restPoseRef.current = captureLocalTransforms(vrm.scene);
    setVrmReady(true);
    return () => {
      restoreLocalTransforms(restPoseRef.current);
    };
  }, [vrm]);

  // Report the full clip list (skeleton sources only — VRMA is always one clip).
  useEffect(() => {
    if (!motion) {
      onClips([]);
      return;
    }
    if (motion.source) {
      onClips(describeClips(motion.source.animations ?? []));
    } else {
      onClips([
        { index: 0, name: motion.clip.name, duration: motion.clip.duration, tracks: 0, hasBody: true },
      ]);
    }
  }, [motion, onClips]);

  const baked = useMemo(() => {
    if (!motion || !vrmReady) return null;
    restoreLocalTransforms(restPoseRef.current);
    vrm.update(0);
    // FBX/BVH/GLTF → retarget kernel via the source skeleton (honoring the picked
    // clip); VRMA → direct bind (always a single clip, so the picker is a no-op).
    if (motion.source) {
      const clipIndex = resolveClipIndex(motion.source.animations ?? [], clipChoice);
      return remapAnimationToVrm(vrm as never, motion.source, { ...retargetOptions, clipIndex });
    }
    return bakeMotionForVrm(motion, vrm as never);
  }, [motion, vrm, vrmReady, clipChoice, retargetOptions]);

  useEffect(() => {
    if (!baked?.clip) return;
    onMeta({
      clipIndex: motion?.source ? resolveClipIndex(motion.source.animations ?? [], clipChoice) : 0,
      clipName: baked.report?.clipName ?? motion?.clip.name ?? source.id,
      duration: baked.clip.duration,
      clipCount: motion?.source?.animations?.length ?? 1,
    });
    if (baked.report) onReport(baked.report);
  }, [baked, motion, clipChoice, onMeta, onReport, source.id]);

  useEffect(() => {
    if (!baked?.clip) return undefined;
    const clip = baked.clip;
    restoreLocalTransforms(restPoseRef.current);
    vrm.update(0);
    const mixer = new THREE.AnimationMixer(vrm.scene);
    mixerRef.current = mixer;
    const action = mixer.clipAction(clip);
    action.reset();
    action.loop = THREE.LoopOnce;
    action.clampWhenFinished = true;
    action.play();
    action.paused = true;
    actionRef.current = action;
    return () => {
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheAction(clip, vrm.scene);
      mixer.uncacheClip(clip);
      mixer.uncacheRoot(vrm.scene);
      restoreLocalTransforms(restPoseRef.current);
      vrm.update(0);
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [baked, vrm]);

  useFrame((_, delta) => {
    const action = actionRef.current;
    const mixer = mixerRef.current;
    if (!action || !mixer) return;
    if (playing) {
      action.time = Math.min(action.time + delta, action.getClip().duration);
    } else {
      action.time = clockTime;
    }
    mixer.update(0);
    vrm.update(delta);
  });

  useEffect(() => {
    const action = actionRef.current;
    if (!action || playing) return;
    action.time = clockTime;
    mixerRef.current?.update(0);
    vrm.update(0);
  }, [clockTime, playing, vrm]);

  return (
    <group position={offsetRef.current}>
      <primitive object={vrm.scene} />
    </group>
  );
}

function PreviewCanvas({ children }: { children: ReactNode }) {
  return (
    <Canvas camera={{ position: [0, 1.15, 2.65], fov: 36, near: 0.01, far: 100 }} gl={{ antialias: true }}>
      <color attach="background" args={['#dfeaf4']} />
      <SceneLights />
      <Suspense fallback={null}>{children}</Suspense>
      <OrbitControls target={[0, 1, 0]} minDistance={1.2} maxDistance={6} />
    </Canvas>
  );
}

export default function Step2RetargetDebug() {
  const [playing, setPlaying] = useState(true);
  const [clockTime, setClockTime] = useState(0);
  const [duration, setDuration] = useState(2.5);
  const [meta, setMeta] = useState<MotionMeta | null>(null);
  const [report, setReport] = useState<RetargetReport | null>(null);
  const [vrmUrl, setVrmUrl] = useState(DEFAULT_CHARACTER_MODELS[0]?.url ?? '');
  const [motionId, setMotionId] = useState(MOTION_SOURCES[0].id);
  const [clipChoice, setClipChoice] = useState(AUTO_CLIP);
  const [clips, setClips] = useState<ClipInfo[]>([]);
  const [presetChoice, setPresetChoice] = useState(AUTO_PROFILE);
  const [rotationChoice, setRotationChoice] = useState<typeof AUTO_ROTATION | RotationRetargetMode>(
    AUTO_ROTATION,
  );
  const [rootMotionChoice, setRootMotionChoice] = useState<typeof AUTO_ROOT_MOTION | RootMotionMode>(
    AUTO_ROOT_MOTION,
  );

  const source = MOTION_SOURCES.find((item) => item.id === motionId) ?? MOTION_SOURCES[0];
  const canPreviewSource = source.format === 'fbx';
  const usesRetargetKernel = source.format !== 'vrma';
  const retargetOptions = useMemo<Omit<RetargetOptions, 'clipIndex'>>(
    () => ({
      ...(presetChoice !== AUTO_PROFILE ? { presetId: presetChoice } : {}),
      ...(rotationChoice !== AUTO_ROTATION ? { rotationMode: rotationChoice } : {}),
      ...(rootMotionChoice !== AUTO_ROOT_MOTION ? { rootMotionMode: rootMotionChoice } : {}),
    }),
    [presetChoice, rootMotionChoice, rotationChoice],
  );
  // Display-only approximation of the auto pick (longest body clip). The real
  // selection still runs through pickBodyMotionClipIndex on the actual clips.
  const autoIndex = useMemo<number | undefined>(() => {
    const body = clips.filter((info) => info.hasBody && info.duration > 0);
    const pool = body.length ? body : clips;
    if (!pool.length) return undefined;
    return pool.reduce((best, info) => (info.duration > best.duration ? info : best)).index;
  }, [clips]);

  useEffect(() => {
    setClockTime(0);
  }, [clipChoice, motionId, presetChoice, rootMotionChoice, rotationChoice, vrmUrl]);

  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setClockTime((value) => {
        const cap = Math.max(duration, 0.001);
        const next = value + dt;
        return next >= cap ? cap : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [duration, playing]);

  const progress = duration > 0 ? clockTime / duration : 0;

  return (
    <div className="step2-retarget-debug">
      <header className="step2-retarget-debug__header">
        <div>
          <h1>动作源 ↔ VRM 对比</h1>
          <p>左：源动画（仅骨骼源可预览）· 右：按源格式映射到 VRM（FBX 走重定向，VRMA 走直绑）</p>
        </div>
        <label className="step2-retarget-debug__select">
          动作源
          <select
            value={motionId}
            onChange={(event) => {
              setMotionId(event.target.value);
              setClipChoice(AUTO_CLIP);
              setClips([]);
              setClockTime(0);
              setPlaying(true);
            }}
          >
            {MOTION_SOURCES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="step2-retarget-debug__select">
          Clip / 动作
          <select
            value={clipChoice}
            disabled={!usesRetargetKernel || clips.length <= 1}
            onChange={(event) => {
              setClipChoice(Number(event.target.value));
              setClockTime(0);
              setPlaying(true);
            }}
          >
            <option value={AUTO_CLIP}>
              自动（最长身体动作{typeof autoIndex === 'number' ? ` · #${autoIndex}` : ''}）
            </option>
            {clips.map((info) => (
              <option key={info.index} value={info.index}>
                {`#${info.index} ${info.name} · ${info.duration.toFixed(2)}s · ${info.tracks} tracks${
                  info.hasBody ? '' : ' · 无身体'
                }`}
              </option>
            ))}
          </select>
        </label>
        <label className="step2-retarget-debug__select">
          Rig preset
          <select value={presetChoice} onChange={(event) => setPresetChoice(event.target.value)}>
            <option value={AUTO_PROFILE}>Auto detect</option>
            {allPresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.displayName}
              </option>
            ))}
          </select>
        </label>
        <label className="step2-retarget-debug__select">
          Rotation
          <select
            value={rotationChoice}
            onChange={(event) =>
              setRotationChoice(event.target.value as typeof AUTO_ROTATION | RotationRetargetMode)
            }
          >
            <option value={AUTO_ROTATION}>Auto / preset</option>
            <option value="rest-offset">Rest delta</option>
            <option value="local-copy">Local copy</option>
          </select>
        </label>
        <label className="step2-retarget-debug__select">
          Hips
          <select
            value={rootMotionChoice}
            onChange={(event) =>
              setRootMotionChoice(event.target.value as typeof AUTO_ROOT_MOTION | RootMotionMode)
            }
          >
            <option value={AUTO_ROOT_MOTION}>Auto / preset</option>
            <option value="inPlace">In place（去水平位移，保留上下弹跳）</option>
            <option value="preserveRootMotion">Preserve root motion（delta）</option>
            <option value="projectToGround">Project to ground（保留水平，垂直贴地）</option>
          </select>
        </label>
        <label className="step2-retarget-debug__select">
          VRM 模型
          <select value={vrmUrl} onChange={(event) => setVrmUrl(event.target.value)}>
            {DEFAULT_CHARACTER_MODELS.map((model) => (
              <option key={model.id} value={model.url}>
                {model.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="step2-retarget-debug__grid">
        <section className="step2-retarget-debug__panel">
          <h2>{canPreviewSource ? '源骨骼动画' : '源动画'}</h2>
          <div className="step2-retarget-debug__canvas">
            {canPreviewSource ? (
              <PreviewCanvas>
                <FbxRawPanel
                  key={source.id}
                  url={source.url}
                  clockTime={clockTime}
                  playing={playing}
                  clipChoice={clipChoice}
                  onMeta={(next) => {
                    setMeta(next);
                    setDuration(next.duration);
                  }}
                />
              </PreviewCanvas>
            ) : (
              <div className="step2-retarget-debug__empty">
                {source.format === 'vrma'
                  ? 'VRMA 以人形骨骼名描述动作，没有可单独预览的源骨架。'
                  : '该源格式暂不在左侧预览原始骨架，请看右侧 retarget 结果。'}
                <br />
                {source.format === 'vrma' ? (
                  <>
                    右侧即为 <code>createVRMAnimationClip</code> 直绑结果。
                  </>
                ) : (
                  <>右侧仍会通过通用 retarget kernel 烘焙到 VRM。</>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="step2-retarget-debug__panel">
          <h2>VRM {usesRetargetKernel ? 'retarget' : 'VRMA 直绑'}</h2>
          <div className="step2-retarget-debug__canvas">
            <PreviewCanvas>
              <MotionTargetPanel
                key={`${vrmUrl}|${source.id}`}
                vrmUrl={vrmUrl}
                source={source}
                retargetOptions={retargetOptions}
                clockTime={clockTime}
                playing={playing}
                clipChoice={clipChoice}
                onMeta={(next) => setDuration(next.duration)}
                onReport={setReport}
                onClips={setClips}
              />
            </PreviewCanvas>
          </div>
        </section>
      </div>

      <footer className="step2-retarget-debug__controls">
        <button type="button" onClick={() => setPlaying((value) => !value)}>
          {playing ? '暂停' : '播放'}
        </button>
        <button
          type="button"
          onClick={() => {
            setClockTime(0);
            setPlaying(true);
          }}
        >
          重播
        </button>
        <button
          type="button"
          onClick={() => {
            setClockTime(duration);
            setPlaying(false);
          }}
        >
          跳到结束帧
        </button>
        <input
          type="range"
          min={0}
          max={1000}
          value={Math.round(progress * 1000)}
          onChange={(event) => {
            const next = (Number(event.target.value) / 1000) * duration;
            setClockTime(next);
            setPlaying(false);
          }}
        />
        <span>
          {clockTime.toFixed(2)}s / {duration.toFixed(2)}s
        </span>
      </footer>

      <aside className="step2-retarget-debug__meta">
        <div>
          <strong>Clip 列表（{clips.length}）</strong>
          <pre>
            {clips.length
              ? clips
                  .map(
                    (info) =>
                      `#${info.index} ${info.name} — ${info.duration.toFixed(2)}s, ${info.tracks} tracks${
                        info.hasBody ? '' : '  [无身体骨骼]'
                      }`,
                  )
                  .join('\n')
              : 'loading…'}
          </pre>
        </div>
        <div>
          <strong>Retarget report</strong>
          <pre>{report ? JSON.stringify(report, null, 2) : 'loading…'}</pre>
        </div>
        <div>
          <strong>当前 meta</strong>
          <pre>{meta ? JSON.stringify(meta, null, 2) : 'loading…'}</pre>
        </div>
      </aside>
    </div>
  );
}
