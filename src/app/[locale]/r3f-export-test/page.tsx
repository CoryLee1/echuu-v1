'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bounds, Center, Environment, Html, OrbitControls, TransformControls, useAnimations, useGLTF, useProgress } from '@react-three/drei';
import * as THREE from 'three';
import { EffectComposer, Outline, Select, Selection } from '@react-three/postprocessing';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { remapAnimationToVrm } from '@/lib/animation/rig-mapper';

const GLB_URL = '/r3f_export/characters/scene3.glb';
const VRM_URL = '/r3f_export/characters/Armature.vrm?v=vrm-plugin';
const HDR_URL = '/HDR_IntoTheClouds.hdr';
const LOCK_VRM_HIPS_Y = true;
const DISABLE_VRM_POSITION_TRACKS = true;

type ModelStats = {
  meshCount: number;
  visibleMeshCount: number;
  animationCount: number;
  playableAnimationCount: number;
  selectedClipName: string | null;
  vrmLoaded: boolean;
  selectedClipRotationTracks: number;
  selectedClipTranslationTracks: number;
  selectedClipWeightTracks: number;
};

type ClipOption = {
  index: number;
  name: string;
  duration: number;
};

type GizmoMode = 'translate' | 'rotate' | 'scale';
type SelectedModelKind = 'glb' | 'vrm' | null;

type InspectorSnapshot = {
  selectedModel: SelectedModelKind;
  worldPosition: [number, number, number];
  worldRotationDeg: [number, number, number];
  worldScale: [number, number, number];
  hierarchyLines: string[];
};

type WorldTransformDraft = {
  position: [number, number, number];
  rotationDeg: [number, number, number];
  scale: [number, number, number];
};

const GLB_TO_VRM_EXPRESSION_MAP: Record<string, string[]> = {
  Fcl_ALL_Joy: ['happy', 'joy'],
  Fcl_ALL_Angry: ['angry'],
  Fcl_ALL_Sorrow: ['sad', 'sorrow'],
  Fcl_ALL_Surprised: ['surprised'],
  Fcl_ALL_Fun: ['relaxed', 'fun'],
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function GuidanceAndVrmPair({
  onStats,
  selectedClipIndex,
  onClipsChange,
  vrmYOffsetAdjust,
  expressionValues,
  onAutoExpressionValues,
  gizmoMode,
  onInspectorChange,
  selectedModel,
  onSelectedModelChange,
  applyTransformNonce,
  worldTransformDraft,
}: {
  onStats: React.Dispatch<React.SetStateAction<ModelStats>>;
  selectedClipIndex: number | null;
  onClipsChange: (clips: ClipOption[]) => void;
  vrmYOffsetAdjust: number;
  expressionValues: Record<string, number>;
  onAutoExpressionValues?: (values: Record<string, number>) => void;
  gizmoMode: GizmoMode;
  onInspectorChange: (next: InspectorSnapshot) => void;
  selectedModel: SelectedModelKind;
  onSelectedModelChange: (kind: SelectedModelKind) => void;
  applyTransformNonce: number;
  worldTransformDraft: WorldTransformDraft;
}) {
  const { scene: glbScene, animations } = useGLTF(GLB_URL);
  const glbMixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentGlbActionRef = useRef<THREE.AnimationAction | null>(null);
  const vrmResult: any = useGLTF(
    VRM_URL,
    undefined,
    undefined,
    (loader: any) => loader.register((parser: any) => new VRMLoaderPlugin(parser) as any)
  );
  const vrm = vrmResult?.userData?.vrm;
  const vrmMixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentVrmActionRef = useRef<THREE.AnimationAction | null>(null);
  const [retargetedClipName, setRetargetedClipName] = useState<string | null>(null);
  const [vrmYOffset, setVrmYOffset] = useState(0);
  const [autoExpressionValues, setAutoExpressionValues] = useState<Record<string, number>>({});
  const { camera, gl } = useThree();
  const glbContainerRef = useRef<THREE.Group | null>(null);
  const vrmContainerRef = useRef<THREE.Group | null>(null);
  const selectedObjectRef = useRef<THREE.Object3D | null>(null);
  const selectedHierarchyRef = useRef<string[]>([]);
  const raycasterRef = useRef(new THREE.Raycaster());
  const pointerRef = useRef(new THREE.Vector2());
  const inspectorTickRef = useRef(0);
  const _worldPos = useRef(new THREE.Vector3());
  const _worldQuat = useRef(new THREE.Quaternion());
  const _worldEuler = useRef(new THREE.Euler());
  const _worldScale = useRef(new THREE.Vector3());
  const _parentInv = useRef(new THREE.Matrix4());
  const _worldMat = useRef(new THREE.Matrix4());
  const _worldQuatFromDraft = useRef(new THREE.Quaternion());

  const buildHierarchyLines = (root: THREE.Object3D): string[] => {
    const lines: string[] = [];
    const walk = (node: THREE.Object3D, depth: number) => {
      const indent = '  '.repeat(depth);
      const label = node.name || '(unnamed)';
      lines.push(`${indent}${label} <${node.type}>`);
      for (const child of node.children) walk(child, depth + 1);
    };
    walk(root, 0);
    return lines;
  };

  const selectObject = (kind: SelectedModelKind) => {
    onSelectedModelChange(kind);
    const obj = kind === 'glb' ? glbContainerRef.current : kind === 'vrm' ? vrmContainerRef.current : null;
    selectedObjectRef.current = obj;
    selectedHierarchyRef.current = obj ? buildHierarchyLines(obj) : [];
  };

  useFrame((_, delta) => {
    glbMixerRef.current?.update(delta);
    vrmMixerRef.current?.update(delta);
    vrm?.update?.(delta);

    inspectorTickRef.current += delta;
    if (inspectorTickRef.current < 0.1) return;
    inspectorTickRef.current = 0;

    const selected = selectedObjectRef.current;
    if (!selected) {
      onInspectorChange({
        selectedModel: null,
        worldPosition: [0, 0, 0],
        worldRotationDeg: [0, 0, 0],
        worldScale: [1, 1, 1],
        hierarchyLines: [],
      });
      return;
    }

    selected.getWorldPosition(_worldPos.current);
    selected.getWorldQuaternion(_worldQuat.current);
    _worldEuler.current.setFromQuaternion(_worldQuat.current, 'XYZ');
    selected.getWorldScale(_worldScale.current);

    onInspectorChange({
      selectedModel,
      worldPosition: [
        Number(_worldPos.current.x.toFixed(3)),
        Number(_worldPos.current.y.toFixed(3)),
        Number(_worldPos.current.z.toFixed(3)),
      ],
      worldRotationDeg: [
        Number(THREE.MathUtils.radToDeg(_worldEuler.current.x).toFixed(2)),
        Number(THREE.MathUtils.radToDeg(_worldEuler.current.y).toFixed(2)),
        Number(THREE.MathUtils.radToDeg(_worldEuler.current.z).toFixed(2)),
      ],
      worldScale: [
        Number(_worldScale.current.x.toFixed(3)),
        Number(_worldScale.current.y.toFixed(3)),
        Number(_worldScale.current.z.toFixed(3)),
      ],
      hierarchyLines: selectedHierarchyRef.current,
    });
  });

  useEffect(() => {
    if (!vrm) return;
    VRMUtils.rotateVRM0(vrm);
    vrm.scene.updateMatrixWorld(true);
  }, [vrm]);

  useEffect(() => {
    if (selectedModel === 'vrm' && !vrm) {
      selectObject('glb');
    }
  }, [selectedModel, vrm]);

  useEffect(() => {
    selectObject(selectedModel);
  }, [selectedModel]);

  useEffect(() => {
    if (applyTransformNonce === 0) return;
    const obj = selectedObjectRef.current;
    if (!obj) return;

    const pos = new THREE.Vector3(...worldTransformDraft.position);
    const rot = new THREE.Euler(
      THREE.MathUtils.degToRad(worldTransformDraft.rotationDeg[0]),
      THREE.MathUtils.degToRad(worldTransformDraft.rotationDeg[1]),
      THREE.MathUtils.degToRad(worldTransformDraft.rotationDeg[2]),
      'XYZ'
    );
    const scale = new THREE.Vector3(...worldTransformDraft.scale);

    _worldQuatFromDraft.current.setFromEuler(rot);
    _worldMat.current.compose(pos, _worldQuatFromDraft.current, scale);

    if (obj.parent) {
      _parentInv.current.copy(obj.parent.matrixWorld).invert();
      _worldMat.current.premultiply(_parentInv.current);
    }

    _worldMat.current.decompose(obj.position, obj.quaternion, obj.scale);
    obj.updateMatrix();
    obj.updateMatrixWorld(true);
  }, [applyTransformNonce, worldTransformDraft]);

  useEffect(() => {
    // 用模型包围盒底部对齐，修正“GLB 脚底原点 vs VRM 胯原点”导致的下沉/上浮。
    if (!vrm?.scene || !glbScene) return;
    glbScene.updateMatrixWorld(true);
    vrm.scene.updateMatrixWorld(true);
    const glbBox = new THREE.Box3().setFromObject(glbScene);
    const vrmBox = new THREE.Box3().setFromObject(vrm.scene);
    if (!Number.isFinite(glbBox.min.y) || !Number.isFinite(vrmBox.min.y)) return;
    setVrmYOffset(glbBox.min.y - vrmBox.min.y);
  }, [glbScene, vrm]);

  useEffect(() => {
    const canvas = gl.domElement;
    const onPointerDown = (ev: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerRef.current.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerRef.current.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycasterRef.current.setFromCamera(pointerRef.current, camera);
      const targets: THREE.Object3D[] = [glbScene];
      if (vrm?.scene) targets.push(vrm.scene);
      const hits = raycasterRef.current.intersectObjects(targets, true);
      if (!hits.length) return;
      const hit = hits[0].object;
      if (vrm?.scene && (hit === vrm.scene || vrm.scene.children.includes(hit) || vrm.scene.getObjectById(hit.id))) {
        selectObject('vrm');
        return;
      }
      selectObject('glb');
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    return () => canvas.removeEventListener('pointerdown', onPointerDown);
  }, [camera, gl, glbScene, vrm]);

  useEffect(() => {
    // 将 GLB 的静态 blendshape 初始值迁移到 VRM expression（当前 clip 无 weights 轨道时也可生效）。
    const maxByName = new Map<string, number>();
    glbScene.traverse((obj: any) => {
      if (!obj?.isMesh || !obj.morphTargetDictionary || !obj.morphTargetInfluences) return;
      const dict = obj.morphTargetDictionary as Record<string, number>;
      const influences = obj.morphTargetInfluences as number[];
      for (const [name, idx] of Object.entries(dict)) {
        const value = clamp01(Number(influences[idx] ?? 0));
        if (value <= 1e-4) continue;
        const prev = maxByName.get(name) ?? 0;
        if (value > prev) maxByName.set(name, value);
      }
    });

    const mappedAutoValues: Record<string, number> = {};
    for (const [srcName, targets] of Object.entries(GLB_TO_VRM_EXPRESSION_MAP)) {
      const value = maxByName.get(srcName);
      if (value == null || value <= 1e-4) continue;
      for (const target of targets) {
        mappedAutoValues[target] = Math.max(mappedAutoValues[target] ?? 0, value);
      }
    }
    setAutoExpressionValues(mappedAutoValues);
    if (typeof onAutoExpressionValues === 'function') {
      onAutoExpressionValues(mappedAutoValues);
    }
  }, [glbScene, onAutoExpressionValues]);

  useEffect(() => {
    if (!vrm?.expressionManager) return;
    const finalValues: Record<string, number> = {
      ...autoExpressionValues,
      ...expressionValues,
    };
    for (const [name, value] of Object.entries(finalValues)) {
      try {
        vrm.expressionManager.setValue(name, clamp01(value));
      } catch {
        // ignore unsupported expression keys
      }
    }
  }, [autoExpressionValues, expressionValues, vrm]);

  useEffect(() => {
    onClipsChange(
      animations.map((clip, index) => ({
        index,
        name: clip.name,
        duration: clip.duration,
      }))
    );
  }, [animations, onClipsChange]);

  useEffect(() => {
    let meshCount = 0;
    let visibleMeshCount = 0;
    glbScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshCount += 1;
        if (obj.visible) visibleMeshCount += 1;
      }
    });
    onStats((prev) => ({
      ...prev,
      meshCount,
      visibleMeshCount,
      animationCount: animations.length,
      playableAnimationCount: animations.filter((clip) => clip.duration > 0.001).length,
      selectedClipName:
        animations[selectedClipIndex ?? -1]?.name ??
        animations.find((clip) => clip.duration > 0.001)?.name ??
        animations[0]?.name ??
        null,
      vrmLoaded: Boolean(vrm?.scene),
    }));
  }, [animations, onStats, glbScene, selectedClipIndex, vrm]);

  useEffect(() => {
    // 左侧 GLB：按 index 播放当前 clip。
    const requestedClip =
      selectedClipIndex != null && selectedClipIndex >= 0 && selectedClipIndex < animations.length
        ? animations[selectedClipIndex]
        : null;
    const playableClip = animations.find((clip) => clip.duration > 0.001);
    const fallbackClip = animations[0];
    const chosenClip = requestedClip ?? playableClip ?? fallbackClip;
    if (!chosenClip) return;

    const chosenRotTracks = chosenClip.tracks.filter((t) => t.name.endsWith('.quaternion')).length;
    const chosenPosTracks = chosenClip.tracks.filter((t) => t.name.endsWith('.position')).length;
    const chosenWeightTracks = chosenClip.tracks.filter((t) => t.name.includes('morphTargetInfluences')).length;
    onStats((prev) => ({
      ...prev,
      selectedClipName: chosenClip.name,
      selectedClipRotationTracks: chosenRotTracks,
      selectedClipTranslationTracks: chosenPosTracks,
      selectedClipWeightTracks: chosenWeightTracks,
    }));

    if (!glbMixerRef.current) {
      glbMixerRef.current = new THREE.AnimationMixer(glbScene);
    }
    const glbMixer = glbMixerRef.current;
    glbMixer.stopAllAction();
    const chosenAction = glbMixer.clipAction(chosenClip);

    chosenAction.reset().fadeIn(0.2).play();
    currentGlbActionRef.current = chosenAction;

    return () => {
      chosenAction.fadeOut(0.15);
      chosenAction.stop();
    };
  }, [animations, glbScene, selectedClipIndex]);

  useEffect(() => {
    // 右侧 VRM：把当前 clip 重定向后播放。
    if (!vrm) return;
    const requestedClip =
      selectedClipIndex != null && selectedClipIndex >= 0 && selectedClipIndex < animations.length
        ? animations[selectedClipIndex]
        : null;
    const playableClip = animations.find((clip) => clip.duration > 0.001);
    const fallbackClip = animations[0];
    const chosenClip = requestedClip ?? playableClip ?? fallbackClip;
    if (!chosenClip) return;

    if (!vrmMixerRef.current) {
      vrmMixerRef.current = new THREE.AnimationMixer(vrm.scene);
    }
    const vrmMixer = vrmMixerRef.current;

    let vrmClip: THREE.AnimationClip | null = null;
    try {
      const sourceForRetarget = glbScene.clone(true) as any;
      sourceForRetarget.animations = [chosenClip];
      vrmClip = remapAnimationToVrm(vrm, sourceForRetarget);
    } catch (error) {
      console.error('[r3f-export-test] retarget failed:', error);
    }

    if (!vrmClip) {
      setRetargetedClipName('retarget failed');
      currentVrmActionRef.current?.stop();
      return;
    }

    if (DISABLE_VRM_POSITION_TRACKS) {
      vrmClip.tracks = vrmClip.tracks.filter((track) => !(track instanceof THREE.VectorKeyframeTrack));
    } else if (LOCK_VRM_HIPS_Y) {
      const hipsNodeName = vrm.humanoid?.getNormalizedBoneNode?.('hips')?.name;
      if (hipsNodeName) {
        vrmClip.tracks = vrmClip.tracks.map((track) => {
          if (!(track instanceof THREE.VectorKeyframeTrack)) return track;
          if (track.name !== `${hipsNodeName}.position`) return track;
          const locked = new Float32Array(track.values);
          const baseY = locked[1] ?? 0;
          for (let i = 1; i < locked.length; i += 3) {
            locked[i] = baseY;
          }
          return new THREE.VectorKeyframeTrack(track.name, track.times, locked);
        });
      }
    }

    currentVrmActionRef.current?.stop();
    const action = vrmMixer.clipAction(vrmClip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = false;
    action.reset().fadeIn(0.2).play();
    currentVrmActionRef.current = action;
    setRetargetedClipName(chosenClip.name);

    return () => {
      action.fadeOut(0.15);
      action.stop();
    };
  }, [animations, glbScene, selectedClipIndex, vrm]);

  return (
    <>
      <group position={[-1.2, 0, 0]}>
        <group
          ref={(el) => {
            glbContainerRef.current = el;
            if (!selectedObjectRef.current && el) {
              selectedObjectRef.current = el;
              selectedHierarchyRef.current = buildHierarchyLines(el);
            }
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            selectObject('glb');
          }}
        >
          <Select enabled={selectedModel === 'glb'}>
            <primitive object={glbScene} />
          </Select>
          <Html position={[0, 2.1, 0]} center>
            <div className="rounded bg-black/45 px-2 py-0.5 text-[10px] text-cyan-100">scene3.glb.GLB</div>
          </Html>
        </group>
      </group>
      {vrm ? (
        <group position={[1.2, vrmYOffset + vrmYOffsetAdjust, 0]}>
          <group
            ref={(el) => {
              vrmContainerRef.current = el;
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              selectObject('vrm');
            }}
          >
            <Select enabled={selectedModel === 'vrm'}>
              <primitive object={vrm.scene} />
            </Select>
            <Html position={[0, 2.1, 0]} center>
              <div className="rounded bg-black/45 px-2 py-0.5 text-[10px] text-violet-100">Armature.vrm.VRM</div>
            </Html>
          </group>
        </group>
      ) : null}
      {selectedObjectRef.current ? (
        <TransformControls mode={gizmoMode} object={selectedObjectRef.current} />
      ) : null}
      {retargetedClipName ? (
        <group position={[0, 2.2, 0]}>
          {/* 用空对象占位，避免新增 3D 文本依赖；状态显示仍在左上角面板 */}
          <object3D />
        </group>
      ) : null}
    </>
  );
}

useGLTF.preload(GLB_URL);

export default function R3FExportTestPage() {
  const { progress, active, item } = useProgress();
  const [clips, setClips] = useState<ClipOption[]>([]);
  const [selectedClipIndex, setSelectedClipIndex] = useState<number | null>(null);
  const [vrmYOffsetAdjust, setVrmYOffsetAdjust] = useState(1.3);
  const [expressionValues, setExpressionValues] = useState<Record<string, number>>({
    happy: 0.54,
    joy: 0.59,
    aa: 0.4,
    angry: 0,
    sad: 0,
    relaxed: 0,
    surprised: 0,
    ih: 0,
    ee: 0,
    oh: 0,
    ou: 0,
    blink: 0,
    blinkLeft: 0,
    blinkRight: 0,
  });
  const [autoExpressionValues, setAutoExpressionValues] = useState<Record<string, number>>({});
  const [stats, setStats] = useState<ModelStats>({
    meshCount: 0,
    visibleMeshCount: 0,
    animationCount: 0,
    playableAnimationCount: 0,
    selectedClipName: null,
    vrmLoaded: false,
    selectedClipRotationTracks: 0,
    selectedClipTranslationTracks: 0,
    selectedClipWeightTracks: 0,
  });
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>('translate');
  const [selectedModel, setSelectedModel] = useState<SelectedModelKind>('glb');
  const [applyTransformNonce, setApplyTransformNonce] = useState(0);
  const [inspector, setInspector] = useState<InspectorSnapshot>({
    selectedModel: 'glb',
    worldPosition: [0, 0, 0],
    worldRotationDeg: [0, 0, 0],
    worldScale: [1, 1, 1],
    hierarchyLines: [],
  });
  const [worldTransformDraft, setWorldTransformDraft] = useState<WorldTransformDraft>({
    position: [0, 0, 0],
    rotationDeg: [0, 0, 0],
    scale: [1, 1, 1],
  });

  useEffect(() => {
    if (clips.length === 0) return;
    if (selectedClipIndex != null && selectedClipIndex >= 0 && selectedClipIndex < clips.length) return;
    const firstPlayable = clips.find((clip) => clip.duration > 0.001);
    setSelectedClipIndex(firstPlayable?.index ?? clips[0].index);
  }, [clips, selectedClipIndex]);

  const expressionPanelKeys = Array.from(
    new Set([
      ...Object.keys(autoExpressionValues),
      'happy',
      'angry',
      'sad',
      'relaxed',
      'surprised',
      'aa',
      'ih',
      'ee',
      'oh',
      'ou',
      'blink',
      'blinkLeft',
      'blinkRight',
    ])
  );

  useEffect(() => {
    setWorldTransformDraft({
      position: inspector.worldPosition,
      rotationDeg: inspector.worldRotationDeg,
      scale: inspector.worldScale,
    });
  }, [inspector.selectedModel, inspector.worldPosition, inspector.worldRotationDeg, inspector.worldScale]);

  return (
    <div className="h-screen w-full bg-black">
      <Canvas camera={{ position: [0, 1.4, 4.5], fov: 45 }} dpr={[1, 1.75]}>
        <color attach="background" args={['#0a0a0a']} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[3, 5, 4]} intensity={1.4} />
        <Selection>
          <Suspense fallback={null}>
            <Environment files={HDR_URL} background />
            <Bounds fit clip observe margin={1.2}>
              <GuidanceAndVrmPair
                onStats={setStats}
                selectedClipIndex={selectedClipIndex}
                onClipsChange={setClips}
                vrmYOffsetAdjust={vrmYOffsetAdjust}
                expressionValues={expressionValues}
                onAutoExpressionValues={setAutoExpressionValues}
                gizmoMode={gizmoMode}
                onInspectorChange={setInspector}
                selectedModel={selectedModel}
                onSelectedModelChange={setSelectedModel}
                applyTransformNonce={applyTransformNonce}
                worldTransformDraft={worldTransformDraft}
              />
            </Bounds>
          </Suspense>
          <EffectComposer autoClear={false}>
            <Outline
              visibleEdgeColor="#22d3ee"
              hiddenEdgeColor="#0ea5e9"
              edgeStrength={8}
              width={800}
              blur={false}
            />
          </EffectComposer>
        </Selection>
        <OrbitControls makeDefault enableDamping />
      </Canvas>

      <div className="pointer-events-none fixed left-4 top-4 z-10 rounded-md border border-white/15 bg-black/40 px-3 py-2 text-xs text-white/90">
        <div>R3F Export Test</div>
        <div className="text-white/70">GLB: {GLB_URL}</div>
        <div className="text-white/70">VRM: /r3f_export/characters/Armature.vrm</div>
        <div className="text-white/70">HDR: {HDR_URL}</div>
        <div className="mt-1 text-cyan-200">
          load: {active ? `${progress.toFixed(0)}%` : 'done'}
        </div>
        <div className="text-cyan-200">meshes: {stats.visibleMeshCount}/{stats.meshCount}</div>
        <div className="text-cyan-200">animations: {stats.animationCount} (playable: {stats.playableAnimationCount})</div>
        <div className={stats.playableAnimationCount > 0 ? 'text-emerald-200' : 'text-amber-200'}>
          clip: {stats.selectedClipName ?? 'none'}
        </div>
        <div className={stats.vrmLoaded ? 'text-emerald-200' : 'text-rose-200'}>
          vrm: {stats.vrmLoaded ? 'loaded' : 'not-loaded'}
        </div>
        <div className="text-white/70">
          tracks r/t/w: {stats.selectedClipRotationTracks}/{stats.selectedClipTranslationTracks}/{stats.selectedClipWeightTracks}
        </div>
        <div className="text-white/70">retarget: {stats.selectedClipName ? 'on' : 'off'}</div>
        <div className="pointer-events-auto mt-1">
          <select
            className="max-w-[280px] rounded border border-white/30 bg-black/60 px-1 py-0.5 text-xs text-white"
            value={selectedClipIndex != null ? String(selectedClipIndex) : ''}
            onChange={(e) => setSelectedClipIndex(Number(e.target.value))}
          >
            {clips.map((clip) => (
              <option key={`${clip.index}-${clip.name}`} value={String(clip.index)}>
                #{clip.index} {clip.name} ({clip.duration.toFixed(3)}s)
              </option>
            ))}
          </select>
        </div>
        {stats.playableAnimationCount === 0 ? (
          <div className="max-w-[420px] text-amber-100">no playable skeletal clip (duration=0)</div>
        ) : null}
        {item ? <div className="max-w-[420px] truncate text-white/60">item: {item}</div> : null}
      </div>

      <div className="pointer-events-auto fixed right-4 top-4 z-10 w-[320px] rounded-md border border-white/15 bg-black/45 px-3 py-3 text-xs text-white/90">
        <div className="mb-2 font-medium">VRM Tuning Panel</div>
        <div className="mb-2 text-white/70">Y Offset: {vrmYOffsetAdjust.toFixed(3)}</div>
        <input
          className="w-full"
          type="range"
          min={-1.5}
          max={1.5}
          step={0.005}
          value={vrmYOffsetAdjust}
          onChange={(e) => setVrmYOffsetAdjust(Number(e.target.value))}
        />
        <div className="mt-3 mb-1 text-white/70">Blendshape / Expression</div>
        <div className="max-h-[52vh] space-y-2 overflow-auto pr-1">
          {expressionPanelKeys.map((key) => {
            const value = expressionValues[key] ?? autoExpressionValues[key] ?? 0;
            return (
              <div key={key}>
                <div className="flex items-center justify-between">
                  <span>{key}</span>
                  <span className="text-white/70">{value.toFixed(3)}</span>
                </div>
                <input
                  className="w-full"
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={value}
                  onChange={(e) =>
                    setExpressionValues((prev) => ({
                      ...prev,
                      [key]: Number(e.target.value),
                    }))
                  }
                />
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            className="rounded border border-white/20 bg-white/10 px-2 py-1 hover:bg-white/20"
            onClick={() => {
              setVrmYOffsetAdjust(0);
              setExpressionValues({});
            }}
          >
            Reset
          </button>
        </div>
      </div>

      <div className="pointer-events-auto fixed right-4 bottom-4 z-10 w-[360px] rounded-md border border-white/15 bg-black/45 px-3 py-3 text-xs text-white/90">
        <div className="mb-2 font-medium">Model Inspector</div>
        <div className="mb-2 text-white/70">Selected: {inspector.selectedModel ?? 'none'}</div>
        <div className="mb-2 flex gap-2">
          <button
            className="rounded border border-white/20 bg-white/10 px-2 py-1 hover:bg-white/20"
            onClick={() => setSelectedModel('glb')}
          >
            Select GLB
          </button>
          <button
            className="rounded border border-white/20 bg-white/10 px-2 py-1 hover:bg-white/20"
            onClick={() => setSelectedModel('vrm')}
          >
            Select VRM
          </button>
        </div>
        <div className="mb-2 flex gap-2">
          <button
            className="rounded border border-white/20 bg-white/10 px-2 py-1 hover:bg-white/20"
            onClick={() => setGizmoMode('translate')}
          >
            Move
          </button>
          <button
            className="rounded border border-white/20 bg-white/10 px-2 py-1 hover:bg-white/20"
            onClick={() => setGizmoMode('rotate')}
          >
            Rotate
          </button>
          <button
            className="rounded border border-white/20 bg-white/10 px-2 py-1 hover:bg-white/20"
            onClick={() => setGizmoMode('scale')}
          >
            Scale
          </button>
        </div>
        <div className="text-white/70">World Pos: {inspector.worldPosition.join(', ')}</div>
        <div className="text-white/70">World Rot(deg): {inspector.worldRotationDeg.join(', ')}</div>
        <div className="text-white/70">World Scale: {inspector.worldScale.join(', ')}</div>
        <div className="mt-2 grid grid-cols-3 gap-1 text-white/90">
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.01" value={worldTransformDraft.position[0]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, position:[Number(e.target.value), p.position[1], p.position[2]] }))} />
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.01" value={worldTransformDraft.position[1]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, position:[p.position[0], Number(e.target.value), p.position[2]] }))} />
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.01" value={worldTransformDraft.position[2]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, position:[p.position[0], p.position[1], Number(e.target.value)] }))} />
        </div>
        <div className="mt-1 grid grid-cols-3 gap-1 text-white/90">
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.1" value={worldTransformDraft.rotationDeg[0]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, rotationDeg:[Number(e.target.value), p.rotationDeg[1], p.rotationDeg[2]] }))} />
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.1" value={worldTransformDraft.rotationDeg[1]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, rotationDeg:[p.rotationDeg[0], Number(e.target.value), p.rotationDeg[2]] }))} />
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.1" value={worldTransformDraft.rotationDeg[2]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, rotationDeg:[p.rotationDeg[0], p.rotationDeg[1], Number(e.target.value)] }))} />
        </div>
        <div className="mt-1 grid grid-cols-3 gap-1 text-white/90">
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.01" value={worldTransformDraft.scale[0]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, scale:[Number(e.target.value), p.scale[1], p.scale[2]] }))} />
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.01" value={worldTransformDraft.scale[1]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, scale:[p.scale[0], Number(e.target.value), p.scale[2]] }))} />
          <input className="rounded bg-black/35 px-1 py-0.5" type="number" step="0.01" value={worldTransformDraft.scale[2]} onChange={(e)=>setWorldTransformDraft((p)=>({ ...p, scale:[p.scale[0], p.scale[1], Number(e.target.value)] }))} />
        </div>
        <div className="mt-2">
          <button
            className="rounded border border-white/20 bg-white/10 px-2 py-1 hover:bg-white/20"
            onClick={() => setApplyTransformNonce((n) => n + 1)}
          >
            Apply World Transform
          </button>
        </div>
        <div className="mt-2 text-white/70">Hierarchy</div>
        <pre className="mt-1 max-h-[220px] overflow-auto rounded border border-white/10 bg-black/35 p-2 text-[10px] leading-4 text-white/80">
{inspector.hierarchyLines.join('\n') || '(empty)'}
        </pre>
      </div>
    </div>
  );
}
