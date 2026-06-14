import { Suspense } from 'react';
import EffectStage from './EffectStage';
import type { ShaderEffectDef } from './effectsRegistry';
import type { ParamValues } from './effects/effectKit';

/**
 * Gallery card. To stay within GPU memory, only ONE tile mounts a live WebGL
 * canvas at a time (the hovered / focused one, `live`). The rest show a static
 * thumbnail captured by the hidden generator, or a placeholder until captured.
 * Click opens the full editable detail view.
 */
export function EffectTile({
  effect,
  params,
  reducedMotion,
  live,
  snapshot,
  onActivate,
  onSelect,
  onSnapshot,
}: {
  effect: ShaderEffectDef;
  params: ParamValues;
  reducedMotion: boolean;
  live: boolean;
  snapshot?: string;
  onActivate: (id: string) => void;
  onSelect: (id: string) => void;
  onSnapshot: (id: string, dataUrl: string) => void;
}) {
  const activate = () => {
    if (!effect.disabled) onActivate(effect.id);
  };

  return (
    <button
      type="button"
      className={`shaderlab-tile${effect.disabled ? ' is-disabled' : ''}${live ? ' is-live' : ''}`}
      onClick={() => !effect.disabled && onSelect(effect.id)}
      onPointerEnter={activate}
      onFocus={activate}
      disabled={effect.disabled}
      aria-label={`Open ${effect.label} shader`}
    >
      <span className="shaderlab-tile__canvas">
        {effect.disabled ? (
          <span className="shaderlab-tile__soon">Phase 2</span>
        ) : live ? (
          <Suspense fallback={<span className="shaderlab-tile__loading" />}>
            <EffectStage
              effect={effect}
              params={params}
              quality="preview"
              active
              reducedMotion={reducedMotion}
              onSnapshot={(url) => onSnapshot(effect.id, url)}
            />
          </Suspense>
        ) : snapshot ? (
          <img className="shaderlab-tile__thumb" src={snapshot} alt={`${effect.label} preview`} />
        ) : (
          <span className="shaderlab-tile__poster" style={{ background: effect.background }}>
            <span>Generating…</span>
          </span>
        )}
      </span>
      <span className="shaderlab-tile__meta">
        <strong>{effect.label}</strong>
        <small>{effect.description}</small>
      </span>
    </button>
  );
}
