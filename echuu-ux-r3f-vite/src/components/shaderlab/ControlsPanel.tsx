import type { CameraState, StageMedia } from './EffectStage';
import type { ShaderEffectDef } from './effectsRegistry';
import type { ParamValue, ParamValues } from './effects/effectKit';

const CAMERA_CONTROLS = [
  { key: 'distance', label: 'Distance', min: 3, max: 30, step: 0.25 },
  { key: 'height', label: 'Height (pan)', min: -2, max: 2, step: 0.05 },
  { key: 'fov', label: 'FOV', min: 14, max: 70, step: 1 },
] as const;

/** Detail-view editor: effect params, camera rig, media uploads, export/save. */
export function ControlsPanel({
  effect,
  params,
  camera,
  media,
  onChange,
  onCameraChange,
  onPickMedia,
  onClearMedia,
  onReset,
  onSave,
  onExport,
  onCopyGlsl,
}: {
  effect: ShaderEffectDef;
  params: ParamValues;
  camera: CameraState;
  media: StageMedia;
  onChange: (key: string, value: ParamValue) => void;
  onCameraChange: (key: keyof CameraState, value: number) => void;
  onPickMedia: (slot: 'background' | 'content', file: File) => void;
  onClearMedia: (slot: 'background' | 'content') => void;
  onReset: () => void;
  onSave: () => void;
  onExport: () => void;
  onCopyGlsl: () => void;
}) {
  const mediaSlot = (slot: 'background' | 'content', label: string) => {
    const current = media[slot];
    return (
      <div className="shaderlab-media" key={slot}>
        <span>{label}</span>
        <label className="shaderlab-media__pick">
          {current ? `${current.kind} ✓` : 'upload'}
          <input
            type="file"
            accept="image/*,video/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onPickMedia(slot, file);
              e.target.value = '';
            }}
          />
        </label>
        {current ? (
          <button type="button" className="shaderlab-media__clear" onClick={() => onClearMedia(slot)}>
            ✕
          </button>
        ) : null}
      </div>
    );
  };

  return (
    <div className="shaderlab-controls">
      <header className="shaderlab-controls__head">
        <h2>{effect.label}</h2>
        <p>{effect.description}</p>
      </header>

      <div className="shaderlab-controls__fields">
        {effect.controls.map((control) => {
          const value = params[control.key];
          if (control.type === 'color') {
            return (
              <label key={control.key} className="shaderlab-field shaderlab-field--color">
                <span>{control.label}</span>
                <input type="color" value={String(value)} onChange={(e) => onChange(control.key, e.target.value)} />
              </label>
            );
          }
          if (control.type === 'toggle') {
            return (
              <label key={control.key} className="shaderlab-field shaderlab-field--toggle">
                <span>{control.label}</span>
                <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(control.key, e.target.checked)} />
              </label>
            );
          }
          return (
            <label key={control.key} className="shaderlab-field shaderlab-field--slider">
              <span>
                {control.label}
                <em>{Number(value).toFixed(control.step < 1 ? 2 : 0)}</em>
              </span>
              <input
                type="range"
                min={control.min}
                max={control.max}
                step={control.step}
                value={Number(value)}
                onChange={(e) => onChange(control.key, Number(e.target.value))}
              />
            </label>
          );
        })}
      </div>

      <div className="shaderlab-controls__group">MEDIA</div>
      <div className="shaderlab-controls__fields">
        {mediaSlot('background', 'background img/video')}
        {mediaSlot('content', 'silhouette content')}
      </div>

      <div className="shaderlab-controls__group">CAMERA</div>
      <div className="shaderlab-controls__fields">
        {CAMERA_CONTROLS.map((control) => (
          <label key={control.key} className="shaderlab-field shaderlab-field--slider">
            <span>
              {control.label}
              <em>{camera[control.key].toFixed(control.step < 1 ? 2 : 0)}</em>
            </span>
            <input
              type="range"
              min={control.min}
              max={control.max}
              step={control.step}
              value={camera[control.key]}
              onChange={(e) => onCameraChange(control.key, Number(e.target.value))}
            />
          </label>
        ))}
      </div>

      <div className="shaderlab-controls__actions">
        <button type="button" onClick={onReset}>Reset</button>
        <button type="button" onClick={onSave}>Save</button>
        <button type="button" onClick={onExport}>Export JSON</button>
        <button type="button" onClick={onCopyGlsl} disabled={!effect.glsl}>Copy GLSL</button>
      </div>
      <p className="shaderlab-controls__hint">
        Background sets the scene behind the avatar (used by the Silhouette effect&apos;s outside region too). Save persists
        params + camera to localStorage (media isn&apos;t saved). Move the mouse over the canvas — most effects react.
      </p>
    </div>
  );
}
