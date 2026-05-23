import { Environment } from '@react-three/drei';
import * as THREE from 'three';
import type { RenderSettings } from '../domain/types';

export function SceneLighting({ hdrUrl, settings }: { hdrUrl: string; settings: RenderSettings }) {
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
    </>
  );
}
