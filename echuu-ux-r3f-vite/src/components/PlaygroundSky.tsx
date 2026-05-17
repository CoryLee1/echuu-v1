import { Canvas } from '@react-three/fiber';
import { Environment, Preload } from '@react-three/drei';
import { memo } from 'react';
import { publicUrl } from '../lib/publicUrl';

/** Same HDR sky as LoadingWorld / LoadingSky — real IBL + background (not 2D sky texture). */
export const PlaygroundSky = memo(function PlaygroundSky() {
  return (
    <Canvas
      className="playground-r3f-sky-canvas"
      style={{ display: 'block' }}
      camera={{ position: [0, 0, 1], fov: 55 }}
      dpr={[1, 1.5]}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
    >
      <Environment files={publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR')} background backgroundRotation={[0, 90, 0]} />
      <Preload all />
    </Canvas>
  );
});
