import { useRenderStore } from '../store/useRenderStore';
import { KeyframedSlider } from './shared/KeyframedSlider';
import { useI18n } from '../../../hooks/use-i18n';

const SECTION_TITLE = 'mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--lab-text-mute)]';

export function ScenePanel() {
  const { t } = useI18n();
  const settings = useRenderStore((state) => state.settings);
  const update = useRenderStore((state) => state.updateSetting);

  return (
    <div className="space-y-4 text-xs">
      <section>
        <h3 className={SECTION_TITLE}>{t('lighting')}</h3>
        <KeyframedSlider
          id="render.envIntensity"
          label="Env"
          value={settings.envIntensity}
          min={0}
          max={3}
          step={0.01}
          onChange={(v) => update('envIntensity', v)}
        />
        <KeyframedSlider
          id="render.ambient"
          label="Ambient"
          value={settings.ambient}
          min={0}
          max={3}
          step={0.01}
          onChange={(v) => update('ambient', v)}
        />
        <KeyframedSlider
          id="render.key"
          label="Key"
          value={settings.key}
          min={0}
          max={5}
          step={0.01}
          onChange={(v) => update('key', v)}
        />
        <KeyframedSlider
          id="render.rim"
          label="Rim"
          value={settings.rim}
          min={0}
          max={5}
          step={0.01}
          onChange={(v) => update('rim', v)}
        />
        <KeyframedSlider
          id="render.exposure"
          label="Exposure"
          value={settings.exposure}
          min={0}
          max={3}
          step={0.01}
          onChange={(v) => update('exposure', v)}
        />
      </section>

      <section>
        <h3 className={SECTION_TITLE}>{t('camera_view')}</h3>
        <KeyframedSlider
          id="render.viewAnchorY"
          label="Anchor Y"
          value={settings.viewAnchorY}
          min={-2}
          max={2}
          step={0.01}
          onChange={(v) => update('viewAnchorY', v)}
        />
        <KeyframedSlider
          id="render.viewDistance"
          label="Distance"
          value={settings.viewDistance}
          min={0.5}
          max={8}
          step={0.01}
          onChange={(v) => update('viewDistance', v)}
        />
      </section>

      <section>
        <h3 className={SECTION_TITLE}>{t('color_grading')}</h3>
        <KeyframedSlider
          id="render.ppHue"
          label="Hue"
          value={settings.ppHue}
          min={-1}
          max={1}
          step={0.01}
          onChange={(v) => update('ppHue', v)}
        />
        <KeyframedSlider
          id="render.ppSaturation"
          label="Saturation"
          value={settings.ppSaturation}
          min={-1}
          max={1}
          step={0.01}
          onChange={(v) => update('ppSaturation', v)}
        />
        <KeyframedSlider
          id="render.ppBrightness"
          label="Brightness"
          value={settings.ppBrightness}
          min={-1}
          max={1}
          step={0.01}
          onChange={(v) => update('ppBrightness', v)}
        />
        <KeyframedSlider
          id="render.ppContrast"
          label="Contrast"
          value={settings.ppContrast}
          min={-1}
          max={1}
          step={0.01}
          onChange={(v) => update('ppContrast', v)}
        />
      </section>
    </div>
  );
}
