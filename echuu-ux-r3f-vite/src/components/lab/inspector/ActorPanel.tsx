import { useRenderStore } from '../store/useRenderStore';
import { useSelectionStore } from '../store/useSelectionStore';
import { KeyframedSlider } from './shared/KeyframedSlider';
import { useI18n } from '../../../hooks/use-i18n';

const SECTION_TITLE = 'mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--lab-text-mute)]';

export function ActorPanel() {
  const { t } = useI18n();
  const selection = useSelectionStore((state) => state.selection);
  const settings = useRenderStore((state) => state.settings);
  const update = useRenderStore((state) => state.updateSetting);

  if (selection.kind !== 'actor') return null;
  const trackId = selection.trackId;

  return (
    <div className="space-y-4 text-xs">
      <header className="flex items-center justify-between border-b border-[var(--lab-border)] pb-1">
        <span className="font-medium text-[var(--lab-text)]">Actor</span>
        <span className="font-mono text-[10px] text-[var(--lab-text-mute)]">{trackId}</span>
      </header>

      <section>
        <h3 className={SECTION_TITLE}>{t('transform_position')}</h3>
        <KeyframedSlider
          id={`actor.${trackId}.modelX`}
          label="X"
          value={settings.modelX}
          min={-3}
          max={3}
          step={0.01}
          onChange={(v) => update('modelX', v)}
        />
        <KeyframedSlider
          id={`actor.${trackId}.modelY`}
          label="Y"
          value={settings.modelY}
          min={-3}
          max={3}
          step={0.01}
          onChange={(v) => update('modelY', v)}
        />
        <KeyframedSlider
          id={`actor.${trackId}.modelZ`}
          label="Z"
          value={settings.modelZ}
          min={-3}
          max={3}
          step={0.01}
          onChange={(v) => update('modelZ', v)}
        />
      </section>

      <section>
        <h3 className={SECTION_TITLE}>{t('transform_rotation')}</h3>
        <KeyframedSlider
          id={`actor.${trackId}.modelRotX`}
          label="Pitch"
          value={settings.modelRotX}
          min={-Math.PI}
          max={Math.PI}
          step={0.01}
          onChange={(v) => update('modelRotX', v)}
        />
        <KeyframedSlider
          id={`actor.${trackId}.modelRotY`}
          label="Yaw"
          value={settings.modelRotY}
          min={-Math.PI}
          max={Math.PI}
          step={0.01}
          onChange={(v) => update('modelRotY', v)}
        />
        <KeyframedSlider
          id={`actor.${trackId}.modelRotZ`}
          label="Roll"
          value={settings.modelRotZ}
          min={-Math.PI}
          max={Math.PI}
          step={0.01}
          onChange={(v) => update('modelRotZ', v)}
        />
      </section>

      <section>
        <h3 className={SECTION_TITLE}>{t('transform_scale')}</h3>
        <KeyframedSlider
          id={`actor.${trackId}.modelScale`}
          label="Scale"
          value={settings.modelScale}
          min={0.1}
          max={3}
          step={0.01}
          onChange={(v) => update('modelScale', v)}
        />
      </section>
    </div>
  );
}
