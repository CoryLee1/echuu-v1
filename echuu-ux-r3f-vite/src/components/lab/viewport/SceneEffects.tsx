import {
  ASCII,
  BrightnessContrast,
  ColorDepth,
  DotScreen,
  EffectComposer,
  HueSaturation,
  Noise,
  Outline,
  Pixelation,
} from '@react-three/postprocessing';
import { BlendFunction, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import type { RenderSettings } from '../domain/types';

function getAvatarEffectColor(settings: RenderSettings) {
  if (settings.avatarEffectMode === 'bitmap') return '#1599f5';
  return settings.avatarEffectColor || '#3d0bc4';
}

export function SceneEffects({ settings }: { settings: RenderSettings }) {
  const mode = settings.avatarEffectMode;
  if (mode === 'none') return null;

  const strength = THREE.MathUtils.clamp(settings.avatarEffectStrength, 0, 1);
  const granularity = Math.round(settings.avatarEffectGranularity);
  const effectColor = new THREE.Color(getAvatarEffectColor(settings)).getHex();

  if (mode === 'outline') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <Outline
          visibleEdgeColor={effectColor}
          hiddenEdgeColor={0x0b0718}
          edgeStrength={2 + strength * 8}
          pulseSpeed={0}
          width={600}
          blur={strength > 0.45}
          kernelSize={KernelSize.SMALL}
          xRay={false}
        />
      </EffectComposer>
    );
  }

  if (mode === 'bitmap') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <Pixelation granularity={Math.max(4, granularity)} />
        <ColorDepth bits={Math.max(2, Math.round(3 + strength * 4))} />
        <DotScreen angle={0.42} scale={0.18 + strength * 0.42} opacity={0.18 + strength * 0.28} />
        <BrightnessContrast brightness={0.02} contrast={0.18 + strength * 0.36} />
      </EffectComposer>
    );
  }

  if (mode === 'ascii') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <ASCII
          characters=" .,:;i1tfLCG08@"
          font="12px monospace"
          fontSize={26}
          cellSize={Math.max(7, 19 - granularity * 0.42)}
          color={settings.avatarEffectColor}
          invert={false}
        />
        <BrightnessContrast brightness={0.06} contrast={0.22 + strength * 0.45} />
      </EffectComposer>
    );
  }

  if (mode === 'poster') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <HueSaturation hue={0.05} saturation={0.25 + strength * 0.55} />
        <BrightnessContrast brightness={0.03} contrast={0.32 + strength * 0.42} />
        <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.14 + strength * 0.32} premultiply />
      </EffectComposer>
    );
  }

  if (mode === 'sprint') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <DotScreen angle={1.1} scale={0.24 + strength * 0.56} opacity={0.35 + strength * 0.4} />
        <ColorDepth bits={Math.max(2, Math.round(2 + strength * 3))} />
        <Noise blendFunction={BlendFunction.MULTIPLY} opacity={0.18 + strength * 0.26} premultiply />
        <BrightnessContrast brightness={0.04} contrast={0.4 + strength * 0.48} />
      </EffectComposer>
    );
  }

  return null;
}
