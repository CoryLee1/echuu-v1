import { Suspense, useCallback, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { ControlsPanel } from './ControlsPanel';
import EffectStage, { DEFAULT_CAMERA, type CameraState, type StageMedia } from './EffectStage';
import { EffectTile } from './EffectTile';
import { SHADER_EFFECTS, getEffect } from './effectsRegistry';
import type { ParamValue, ParamValues } from './effects/effectKit';

const STORAGE_KEY = 'echuu_shaderlab';

function buildInitialParams(): Record<string, ParamValues> {
  const map: Record<string, ParamValues> = {};
  for (const effect of SHADER_EFFECTS) {
    map[effect.id] = { ...effect.defaults };
  }
  return map;
}

function loadSaved(): { params?: Record<string, ParamValues>; camera?: CameraState } | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    return null;
  }
}

function effectKind(id: string): string {
  const effect = getEffect(id);
  if (effect?.Runner) return 'material';
  if (effect?.FeedbackComponent) return 'feedback';
  return 'post';
}

const PREVIEWABLE = SHADER_EFFECTS.filter((effect) => !effect.disabled);

/**
 * Shader Filter Lab — `#shader-lab`.
 * Gallery of effect tiles (static thumbnails, hover to preview live); click a
 * tile to open an editable detail view with camera controls + export/save.
 * At most one WebGL context is alive at a time.
 */
export default function ShaderLab() {
  const reducedMotion = usePrefersReducedMotion();
  const saved = useRef(loadSaved()).current;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [liveId, setLiveId] = useState<string | null>(null);
  const [snapshots, setSnapshots] = useState<Record<string, string>>({});
  const [camera, setCamera] = useState<CameraState>(saved?.camera ?? DEFAULT_CAMERA);
  const [media, setMedia] = useState<StageMedia>({ background: null, content: null });
  const [notice, setNotice] = useState('');
  const [paramsById, setParamsById] = useState<Record<string, ParamValues>>(() => {
    const base = buildInitialParams();
    if (saved?.params) {
      for (const id of Object.keys(base)) {
        if (saved.params[id]) base[id] = { ...base[id], ...saved.params[id] };
      }
    }
    return base;
  });

  const activeEffect = activeId ? getEffect(activeId) : undefined;

  const flash = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 1600);
  }, []);

  const handleSnapshot = useCallback((id: string, dataUrl: string) => {
    setSnapshots((prev) => (prev[id] ? prev : { ...prev, [id]: dataUrl }));
  }, []);

  const handleChange = useCallback(
    (key: string, value: ParamValue) => {
      if (!activeId) return;
      setParamsById((prev) => ({ ...prev, [activeId]: { ...prev[activeId], [key]: value } }));
    },
    [activeId],
  );

  const handleReset = useCallback(() => {
    if (!activeId) return;
    const effect = getEffect(activeId);
    if (!effect) return;
    setParamsById((prev) => ({ ...prev, [activeId]: { ...effect.defaults } }));
  }, [activeId]);

  const handleCameraChange = useCallback((key: keyof CameraState, value: number) => {
    setCamera((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handlePickMedia = useCallback((slot: 'background' | 'content', file: File) => {
    const url = URL.createObjectURL(file);
    const kind: 'image' | 'video' = file.type.startsWith('video') ? 'video' : 'image';
    setMedia((prev) => {
      if (prev[slot]) URL.revokeObjectURL(prev[slot]!.url);
      return { ...prev, [slot]: { url, kind } };
    });
  }, []);

  const handleClearMedia = useCallback((slot: 'background' | 'content') => {
    setMedia((prev) => {
      if (prev[slot]) URL.revokeObjectURL(prev[slot]!.url);
      return { ...prev, [slot]: null };
    });
  }, []);

  const handleSave = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ params: paramsById, camera }));
      flash('Saved to localStorage');
    } catch {
      flash('Save failed');
    }
  }, [paramsById, camera, flash]);

  const handleExport = useCallback(() => {
    if (!activeEffect) return;
    const payload = {
      id: activeEffect.id,
      label: activeEffect.label,
      type: effectKind(activeEffect.id),
      background: activeEffect.background,
      bloom: Boolean(activeEffect.bloom),
      params: paramsById[activeEffect.id],
      camera,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `shaderlab-${activeEffect.id}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    flash('Preset exported');
  }, [activeEffect, paramsById, camera, flash]);

  const handleCopyGlsl = useCallback(() => {
    if (!activeEffect?.glsl) return;
    navigator.clipboard?.writeText(activeEffect.glsl).then(
      () => flash('GLSL copied'),
      () => flash('Copy failed'),
    );
  }, [activeEffect, flash]);

  if (activeEffect) {
    return (
      <div className="shaderlab shaderlab--detail">
        <div className="shaderlab-detail__stage">
          <button type="button" className="shaderlab-back" onClick={() => setActiveId(null)}>
            [ ← gallery ]
          </button>
          {notice ? <div className="shaderlab-notice">{notice}</div> : null}
          <Suspense fallback={<div className="shaderlab-detail__loading">Loading runner…</div>}>
            <EffectStage
              effect={activeEffect}
              params={paramsById[activeEffect.id]}
              quality="full"
              active
              reducedMotion={reducedMotion}
              camera={camera}
              media={media}
            />
          </Suspense>
        </div>
        <ControlsPanel
          effect={activeEffect}
          params={paramsById[activeEffect.id]}
          camera={camera}
          media={media}
          onChange={handleChange}
          onCameraChange={handleCameraChange}
          onPickMedia={handlePickMedia}
          onClearMedia={handleClearMedia}
          onReset={handleReset}
          onSave={handleSave}
          onExport={handleExport}
          onCopyGlsl={handleCopyGlsl}
        />
      </div>
    );
  }

  // While no tile is hovered, the generator renders the next un-captured effect.
  const genTarget = liveId === null ? PREVIEWABLE.find((effect) => !snapshots[effect.id]) : undefined;

  return (
    <div className="shaderlab shaderlab--gallery">
      <header className="shaderlab-header">
        <h1>SHADER_FILTER_LAB</h1>
        <p>Creative-coding filters on the running VRM. Hover a tile to preview it live · click to tune it.</p>
      </header>
      <div className="shaderlab-grid" onPointerLeave={() => setLiveId(null)}>
        {SHADER_EFFECTS.map((effect) => (
          <EffectTile
            key={effect.id}
            effect={effect}
            params={paramsById[effect.id]}
            reducedMotion={reducedMotion}
            live={effect.id === liveId}
            snapshot={snapshots[effect.id]}
            onActivate={setLiveId}
            onSelect={setActiveId}
            onSnapshot={handleSnapshot}
          />
        ))}
      </div>
      {genTarget ? (
        <div className="shaderlab-thumbgen" aria-hidden="true">
          <Suspense fallback={null}>
            <EffectStage
              key={genTarget.id}
              effect={genTarget}
              params={paramsById[genTarget.id]}
              quality="preview"
              active
              reducedMotion={reducedMotion}
              camera={camera}
              onSnapshot={(url) => handleSnapshot(genTarget.id, url)}
            />
          </Suspense>
        </div>
      ) : null}
    </div>
  );
}
