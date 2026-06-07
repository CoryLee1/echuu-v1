import { Environment, Splat } from '@react-three/drei';
import { useFrame, useLoader } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import type { RenderSettings, SceneAsset } from '../domain/types';

function seededRandom(seed: number) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function GaussianSplatRevealFx({ seedKey }: { seedKey: string }) {
  const groupRef = useRef<THREE.Group | null>(null);
  const pointMaterialRef = useRef<THREE.PointsMaterial | null>(null);
  const ringMaterialRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const ringRef = useRef<THREE.Mesh | null>(null);
  const startTimeRef = useRef<number | null>(null);

  const geometry = useMemo(() => {
    const pointCount = 280;
    const positions = new Float32Array(pointCount * 3);
    let seed = seedKey.split('').reduce((total, char) => total + char.charCodeAt(0), 17);
    for (let index = 0; index < pointCount; index += 1) {
      seed += 31;
      const angle = seededRandom(seed) * Math.PI * 2;
      const height = Math.pow(seededRandom(seed + 7), 1.7) * 2.65;
      const radialBase = 0.18 + height * 0.18;
      const radius = radialBase + seededRandom(seed + 13) * 0.95;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = height;
      positions[index * 3 + 2] = Math.sin(angle) * radius - 0.2;
    }
    const nextGeometry = new THREE.BufferGeometry();
    nextGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return nextGeometry;
  }, [seedKey]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ clock }) => {
    if (startTimeRef.current === null) startTimeRef.current = clock.elapsedTime;
    const elapsed = clock.elapsedTime - startTimeRef.current;
    const cycle = (elapsed % 3.2) / 3.2;
    const eased = 1 - Math.pow(1 - Math.min(1, cycle / 0.76), 3);
    const fade = cycle > 0.72 ? Math.max(0, 1 - (cycle - 0.72) / 0.28) : 1;
    if (groupRef.current) {
      groupRef.current.scale.set(0.72 + eased * 0.36, Math.max(0.02, eased), 0.72 + eased * 0.36);
      groupRef.current.position.y = 0.02;
    }
    if (pointMaterialRef.current) {
      pointMaterialRef.current.opacity = 0.1 + fade * 0.62;
      pointMaterialRef.current.size = 0.028 + eased * 0.018;
    }
    if (ringRef.current) {
      const ringScale = 0.45 + eased * 2.05;
      ringRef.current.scale.set(ringScale, ringScale, ringScale);
    }
    if (ringMaterialRef.current) {
      ringMaterialRef.current.opacity = fade * 0.44;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, -0.12]}>
      <points geometry={geometry}>
        <pointsMaterial
          ref={pointMaterialRef}
          color="#8bffea"
          transparent
          opacity={0.62}
          size={0.032}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.025, -0.12]}>
        <torusGeometry args={[0.36, 0.012, 8, 96]} />
        <meshBasicMaterial
          ref={ringMaterialRef}
          color="#b7fff3"
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

function PlyPointCloudPreview({ url }: { url: string }) {
  const sourceGeometry = useLoader(PLYLoader, url);
  const geometry = useMemo(() => {
    const nextGeometry = sourceGeometry.clone();
    nextGeometry.computeBoundingBox();
    const box = nextGeometry.boundingBox;
    if (!box) return nextGeometry;

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxAxis = Math.max(size.x, size.y, size.z, 0.001);
    const targetSize = 4.8;
    const scale = targetSize / maxAxis;
    nextGeometry.translate(-center.x, -box.min.y, -center.z);
    nextGeometry.scale(scale, scale, scale);
    return nextGeometry;
  }, [sourceGeometry]);
  const hasVertexColors = Boolean(geometry.getAttribute('color'));

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <points geometry={geometry} position={[0, 0, -1.6]} rotation={[0, Math.PI, 0]}>
      <pointsMaterial
        color={hasVertexColors ? undefined : '#dff7ff'}
        vertexColors={hasVertexColors}
        size={0.018}
        sizeAttenuation
        transparent
        opacity={0.82}
        depthWrite={false}
      />
    </points>
  );
}

export function SceneLighting({
  hdrUrl,
  settings,
  sceneAsset,
}: {
  hdrUrl: string;
  settings: RenderSettings;
  sceneAsset?: SceneAsset | null;
}) {
  const splatUrl = sceneAsset?.kind === 'gaussian-splat' && sceneAsset.format === 'splat'
    ? sceneAsset.url
    : undefined;
  const plyUrl = sceneAsset?.kind === 'gaussian-splat' && sceneAsset.format === 'ply'
    ? sceneAsset.url
    : undefined;
  const showSplatReveal = sceneAsset?.kind === 'gaussian-splat';

  return (
    <>
      {!settings.transparentBackground ? <color attach="background" args={['#071016']} /> : null}
      <Environment
        files={hdrUrl}
        background={!settings.transparentBackground}
        backgroundRotation={[0, Math.PI / 2, 0]}
        environmentIntensity={settings.envIntensity}
      />
      <ambientLight intensity={settings.ambient} />
      <directionalLight position={[2.4, 3.4, 3.2]} intensity={settings.key} />
      <directionalLight position={[-3.4, 2.2, -2.4]} intensity={settings.rim} color="#8bffea" />
      {showSplatReveal ? <GaussianSplatRevealFx seedKey={sceneAsset.id} /> : null}
      {splatUrl ? (
        <Splat
          src={splatUrl}
          position={[0, 0, -1.6]}
          scale={1}
          rotation={[0, Math.PI, 0]}
          alphaTest={0.02}
        />
      ) : null}
      {plyUrl ? (
        <Suspense fallback={null}>
          <PlyPointCloudPreview url={plyUrl} />
        </Suspense>
      ) : null}
    </>
  );
}
