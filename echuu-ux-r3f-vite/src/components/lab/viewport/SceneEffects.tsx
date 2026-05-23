import {
  ASCII,
  BrightnessContrast,
  ColorDepth,
  DotScreen,
  EffectComposer,
  HueSaturation,
  LUT,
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

export function SceneEffects({
  settings,
  lutTexture,
  curveLutTexture,
}: {
  settings: RenderSettings;
  lutTexture?: THREE.Data3DTexture | null;
  curveLutTexture?: THREE.Data3DTexture | null;
}) {
  const postEnabled = settings.postProcessingEnabled !== false;
  const avatarFxEnabled = postEnabled && settings.ppAvatarFxEnabled !== false;
  const colorAdjustEnabled = postEnabled && settings.ppColorAdjustEnabled !== false;
  const curveLutEnabled = postEnabled && settings.ppCurveLutEnabled !== false;
  const importedLutEnabled = postEnabled && settings.ppImportedLutEnabled !== false;
  const mode = avatarFxEnabled ? settings.avatarEffectMode : 'none';

  const strength = THREE.MathUtils.clamp(settings.avatarEffectStrength, 0, 1);
  const granularity = Math.round(settings.avatarEffectGranularity);
  const effectColor = new THREE.Color(getAvatarEffectColor(settings)).getHex();
  const hasLut = importedLutEnabled && settings.lutEnabled && Boolean(lutTexture);
  const hasCurveLut = curveLutEnabled && settings.curveEnabled && Boolean(curveLutTexture);
  const hasColorAdjust = colorAdjustEnabled && (Math.abs(settings.ppHue) > 0.0001
    || Math.abs(settings.ppSaturation) > 0.0001
    || Math.abs(settings.ppBrightness) > 0.0001
    || Math.abs(settings.ppContrast) > 0.0001);

  const shouldRenderComposer = mode !== 'none' || hasLut || hasCurveLut || hasColorAdjust;
  if (!shouldRenderComposer) return null;

  const effects: JSX.Element[] = [];
  if (mode === 'outline') {
    effects.push(
      <Outline
        key="outline"
        visibleEdgeColor={effectColor}
        hiddenEdgeColor={0x0b0718}
        edgeStrength={2 + strength * 8}
        pulseSpeed={0}
        width={600}
        blur={strength > 0.45}
        kernelSize={KernelSize.SMALL}
        xRay={false}
      />
    );
  }
  if (mode === 'bitmap') {
    effects.push(<Pixelation key="bitmap-pixelation" granularity={Math.max(4, granularity)} />);
    effects.push(<ColorDepth key="bitmap-color-depth" bits={Math.max(2, Math.round(3 + strength * 4))} />);
    effects.push(<DotScreen key="bitmap-dot" angle={0.42} scale={0.18 + strength * 0.42} opacity={0.18 + strength * 0.28} />);
    effects.push(<BrightnessContrast key="bitmap-bc" brightness={0.02} contrast={0.18 + strength * 0.36} />);
  }
  if (mode === 'ascii') {
    effects.push(
      <ASCII
        key="ascii-main"
        characters=" .,:;i1tfLCG08@"
        font="12px monospace"
        fontSize={26}
        cellSize={Math.max(7, 19 - granularity * 0.42)}
        color={settings.avatarEffectColor}
        invert={false}
      />
    );
    effects.push(<BrightnessContrast key="ascii-bc" brightness={0.06} contrast={0.22 + strength * 0.45} />);
  }
  if (mode === 'poster') {
    effects.push(<HueSaturation key="poster-hs" hue={0.05} saturation={0.25 + strength * 0.55} />);
    effects.push(<BrightnessContrast key="poster-bc" brightness={0.03} contrast={0.32 + strength * 0.42} />);
    effects.push(<Noise key="poster-noise" blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.14 + strength * 0.32} premultiply />);
  }
  if (mode === 'sprint') {
    effects.push(<DotScreen key="sprint-dot" angle={1.1} scale={0.24 + strength * 0.56} opacity={0.35 + strength * 0.4} />);
    effects.push(<ColorDepth key="sprint-color-depth" bits={Math.max(2, Math.round(2 + strength * 3))} />);
    effects.push(<Noise key="sprint-noise" blendFunction={BlendFunction.MULTIPLY} opacity={0.18 + strength * 0.26} premultiply />);
    effects.push(<BrightnessContrast key="sprint-bc" brightness={0.04} contrast={0.4 + strength * 0.48} />);
  }
  if (hasColorAdjust) {
    effects.push(<HueSaturation key="pp-hs" hue={settings.ppHue} saturation={settings.ppSaturation} />);
    effects.push(<BrightnessContrast key="pp-bc" brightness={settings.ppBrightness} contrast={settings.ppContrast} />);
  }
  if (hasCurveLut && curveLutTexture) {
    effects.push(<LUT key="pp-curve-lut" lut={curveLutTexture} tetrahedralInterpolation={settings.lutTetrahedral} />);
  }
  if (hasLut && lutTexture) {
    effects.push(<LUT key="pp-lut" lut={lutTexture} tetrahedralInterpolation={settings.lutTetrahedral} />);
  }

  return (
    <EffectComposer multisampling={0} autoClear={false}>
      {effects}
    </EffectComposer>
  );
}
