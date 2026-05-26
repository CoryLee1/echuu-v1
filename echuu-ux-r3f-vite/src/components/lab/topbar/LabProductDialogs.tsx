import {
  Bot,
  Crown,
  ExternalLink,
  Film,
  HeartHandshake,
  LockKeyhole,
  Palette,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { LabGlass } from '../ui/LabGlass';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { useI18n } from '../../../hooks/use-i18n';

type Props = {
  preferencesOpen: boolean;
  aboutOpen: boolean;
  privacyOpen: boolean;
  agreementOpen: boolean;
  donateOpen: boolean;
  onPreferencesOpenChange: (open: boolean) => void;
  onAboutOpenChange: (open: boolean) => void;
  onPrivacyOpenChange: (open: boolean) => void;
  onAgreementOpenChange: (open: boolean) => void;
  onDonateOpenChange: (open: boolean) => void;
  onOpenModel: () => void;
  onOpenRender: () => void;
  onOpenFx: () => void;
  onOpenExport: () => void;
  onReplayGuide: () => void;
};

const glassPanelClass =
  'rounded-2xl border border-white/20 bg-black/20 p-4 text-white shadow-[0_12px_32px_rgba(0,0,0,0.18)]';

const rightsText = 'Copyrights belongs to Anngel LLC & Echuu.';

const donationTiers = [
  {
    id: 'spark',
    name: 'Spark Supporter',
    price: '$5',
    cadence: 'one-time',
    envKey: 'VITE_ECHUU_DONATE_SPARK_URL',
    descriptionKey: 'donate_spark_desc',
  },
  {
    id: 'creator',
    name: 'Creator Supporter',
    price: '$15',
    cadence: 'one-time',
    envKey: 'VITE_ECHUU_DONATE_CREATOR_URL',
    descriptionKey: 'donate_creator_desc',
  },
  {
    id: 'studio',
    name: 'Studio Supporter',
    price: '$49',
    cadence: 'one-time',
    envKey: 'VITE_ECHUU_DONATE_STUDIO_URL',
    descriptionKey: 'donate_studio_desc',
  },
  {
    id: 'lifetime',
    name: 'Lifetime License',
    price: '$129',
    cadence: 'buyout',
    envKey: 'VITE_ECHUU_DONATE_LIFETIME_URL',
    descriptionKey: 'donate_lifetime_desc',
  },
] as const;

function openConfiguredUrl(envKey: string, fallbackMessage: string) {
  const url = (import.meta.env[envKey] as string | undefined)?.trim();
  if (!url) {
    window.alert(fallbackMessage);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function LabProductDialogs({
  preferencesOpen,
  aboutOpen,
  privacyOpen,
  agreementOpen,
  donateOpen,
  onPreferencesOpenChange,
  onAboutOpenChange,
  onPrivacyOpenChange,
  onAgreementOpenChange,
  onDonateOpenChange,
  onOpenModel,
  onOpenRender,
  onOpenFx,
  onOpenExport,
  onReplayGuide,
}: Props) {
  const { t } = useI18n();
  const payMissing = (envKey: string) => t('payment_link_missing').replace('{envKey}', envKey);

  return (
    <>
      <Dialog open={preferencesOpen} onOpenChange={onPreferencesOpenChange}>
        <DialogContent className="max-w-3xl border-white/20 bg-transparent p-0 text-white shadow-none">
          <LabGlass variant="dialog" className="rounded-3xl border border-white/20 bg-black/20 p-6" intensity={0.58}>
            <DialogHeader className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
                <SlidersHorizontal size={18} className="text-[var(--lab-cyan)]" />
                {t('preferences_title')}
              </DialogTitle>
              <DialogDescription className="text-white/72">
                {t('preferences_desc')}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <LabGlass variant="sheet" className={glassPanelClass} intensity={0.52} blurRadius={22}>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">{t('quick_entries')}</p>
                <div className="mt-3 grid gap-2">
                  <Button
                    variant="secondary"
                    className="justify-start"
                    onClick={() => {
                      onOpenModel();
                      onPreferencesOpenChange(false);
                    }}
                  >
                    <Bot size={14} className="mr-1.5" />
                    {t('role_blendshape')}
                  </Button>
                  <Button
                    variant="secondary"
                    className="justify-start"
                    onClick={() => {
                      onOpenRender();
                      onPreferencesOpenChange(false);
                    }}
                  >
                    <Palette size={14} className="mr-1.5" />
                    {t('render_curve_color')}
                  </Button>
                  <Button
                    variant="secondary"
                    className="justify-start"
                    onClick={() => {
                      onOpenFx();
                      onPreferencesOpenChange(false);
                    }}
                  >
                    <Sparkles size={14} className="mr-1.5" />
                    {t('fx_post_toggle')}
                  </Button>
                  <Button
                    variant="secondary"
                    className="justify-start"
                    onClick={() => {
                      onOpenExport();
                      onPreferencesOpenChange(false);
                    }}
                  >
                    <Film size={14} className="mr-1.5" />
                    {t('export_transfer')}
                  </Button>
                </div>
              </LabGlass>

              <LabGlass variant="sheet" className={glassPanelClass} intensity={0.52} blurRadius={24}>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">{t('recommended_workflow')}</p>
                <ul className="mt-3 space-y-2 text-sm leading-5 text-white/84">
                  <li>• {t('workflow_tip_1')}</li>
                  <li>• {t('workflow_tip_2')}</li>
                  <li>• {t('workflow_tip_3')}</li>
                  <li>• {t('workflow_tip_4')}</li>
                </ul>
                <div className="mt-4">
                  <Button
                    variant="default"
                    onClick={() => {
                      onReplayGuide();
                      onPreferencesOpenChange(false);
                    }}
                  >
                    <Wand2 size={14} className="mr-1.5" />
                    {t('replay_guide')}
                  </Button>
                </div>
              </LabGlass>
            </div>
          </LabGlass>
        </DialogContent>
      </Dialog>

      <Dialog open={aboutOpen} onOpenChange={onAboutOpenChange}>
        <DialogContent className="max-w-2xl border-white/20 bg-transparent p-0 text-white shadow-none">
          <LabGlass variant="dialog" className="rounded-3xl border border-white/20 bg-black/20 p-6" intensity={0.56}>
            <DialogHeader className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
                <Sparkles size={18} className="text-[var(--lab-cyan)]" />
                {t('about_oshi_title')}
              </DialogTitle>
              <DialogDescription className="text-white/72">
                {t('about_oshi_desc')}
              </DialogDescription>
            </DialogHeader>

            <LabGlass variant="sheet" className="mt-5 rounded-2xl border border-white/20 bg-black/20 p-4" blurRadius={20} intensity={0.52}>
              <div className="space-y-2 text-sm leading-6">
                <p>{t('about_role_layer')}</p>
                <p>{t('about_timeline_layer')}</p>
                <p>{t('about_picture_layer')}</p>
              </div>
            </LabGlass>

            <p className="mt-4 text-xs text-white/58">
              {rightsText}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={onReplayGuide}>{t('replay_guide')}</Button>
              <Button
                variant="outline"
                onClick={() => window.open('https://github.com/o-l-l-i/lut-maker', '_blank', 'noopener,noreferrer')}
              >
                {t('open_lut_reference')}
              </Button>
            </div>
          </LabGlass>
        </DialogContent>
      </Dialog>

      <Dialog open={privacyOpen} onOpenChange={onPrivacyOpenChange}>
        <DialogContent className="max-w-3xl border-white/20 bg-transparent p-0 text-white shadow-none">
          <LabGlass variant="dialog" className="max-h-[82vh] overflow-y-auto rounded-3xl border border-white/20 bg-black/20 p-6" intensity={0.56}>
            <DialogHeader className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
                <LockKeyhole size={18} className="text-[var(--lab-cyan)]" />
                Privacy Policy
              </DialogTitle>
              <DialogDescription className="text-white/72">
                {t('privacy_intro')}
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 space-y-4 text-sm leading-6 text-white/84">
              <section>
                <h3 className="font-semibold text-white">{t('privacy_1_title')}</h3>
                <p>{t('privacy_1_body')}</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">{t('privacy_2_title')}</h3>
                <p>{t('privacy_2_body')}</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">{t('privacy_3_title')}</h3>
                <p>{t('privacy_3_body')}</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">{t('privacy_4_title')}</h3>
                <p>{t('privacy_4_body')}</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">{t('privacy_5_title')}</h3>
                <p>{t('privacy_5_body')}</p>
              </section>
              <p className="text-xs text-white/58">{rightsText}</p>
            </div>
          </LabGlass>
        </DialogContent>
      </Dialog>

      <Dialog open={agreementOpen} onOpenChange={onAgreementOpenChange}>
        <DialogContent className="max-w-3xl border-white/20 bg-transparent p-0 text-white shadow-none">
          <LabGlass variant="dialog" className="max-h-[82vh] overflow-y-auto rounded-3xl border border-white/20 bg-black/20 p-6" intensity={0.56}>
            <DialogHeader className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
                <UserCheck size={18} className="text-[var(--lab-cyan)]" />
                User Agreement
              </DialogTitle>
              <DialogDescription className="text-white/72">
                {t('terms_intro')}
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 space-y-4 text-sm leading-6 text-white/84">
              <section>
                <h3 className="font-semibold text-white">{t('terms_1_title')}</h3>
                <p>{t('terms_1_body')}</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">{t('terms_2_title')}</h3>
                <p>{t('terms_2_body')}</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">{t('terms_3_title')}</h3>
                <p>{t('terms_3_body')}</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">{t('terms_4_title')}</h3>
                <p>{t('terms_4_body')}</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">{t('terms_5_title')}</h3>
                <p>{t('terms_5_body')}</p>
              </section>
              <p className="text-xs text-white/58">{rightsText}</p>
            </div>
          </LabGlass>
        </DialogContent>
      </Dialog>

      <Dialog open={donateOpen} onOpenChange={onDonateOpenChange}>
        <DialogContent className="max-w-4xl border-white/20 bg-transparent p-0 text-white shadow-none">
          <LabGlass variant="dialog" className="rounded-3xl border border-white/20 bg-black/20 p-6" intensity={0.56}>
            <DialogHeader className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
                <HeartHandshake size={18} className="text-[var(--lab-cyan)]" />
                {t('donate_title')}
              </DialogTitle>
              <DialogDescription className="text-white/72">
                {t('donate_desc')}
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 grid gap-3 md:grid-cols-4">
              {donationTiers.map((tier) => (
                <LabGlass variant="sheet" key={tier.id} className={`${glassPanelClass} flex min-h-[210px] flex-col`} intensity={tier.id === 'lifetime' ? 0.62 : 0.5} blurRadius={22}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{tier.name}</p>
                    {tier.id === 'lifetime' ? <Crown size={16} className="text-[var(--lab-cyan)]" /> : null}
                  </div>
                  <div className="mt-3">
                    <span className="text-2xl font-semibold">{tier.price}</span>
                    <span className="ml-1 text-xs text-white/55">{tier.cadence}</span>
                  </div>
                  <p className="mt-3 flex-1 text-xs leading-5 text-white/72">{t(tier.descriptionKey)}</p>
                  <Button className="mt-4" variant={tier.id === 'lifetime' ? 'default' : 'secondary'} onClick={() => openConfiguredUrl(tier.envKey, payMissing(tier.envKey))}>
                    <ExternalLink size={14} className="mr-1.5" />
                    {tier.id === 'lifetime' ? 'Buy once' : 'Support'}
                  </Button>
                </LabGlass>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-white/58">
              {t('donate_env_note')}{' '}
              {rightsText}
            </p>
          </LabGlass>
        </DialogContent>
      </Dialog>
    </>
  );
}
