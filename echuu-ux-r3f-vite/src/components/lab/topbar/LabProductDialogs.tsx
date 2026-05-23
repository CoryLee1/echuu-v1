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
    description: '支持我们继续打磨免费预览、教程和基础角色工作流。',
  },
  {
    id: 'creator',
    name: 'Creator Supporter',
    price: '$15',
    cadence: 'one-time',
    envKey: 'VITE_ECHUU_DONATE_CREATOR_URL',
    description: '帮助我们优先完善时间线、口型、调色和桌面版体验。',
  },
  {
    id: 'studio',
    name: 'Studio Supporter',
    price: '$49',
    cadence: 'one-time',
    envKey: 'VITE_ECHUU_DONATE_STUDIO_URL',
    description: '适合团队/工作室赞助开发，支持更多导出和生态格式。',
  },
  {
    id: 'lifetime',
    name: 'Lifetime License',
    price: '$129',
    cadence: 'buyout',
    envKey: 'VITE_ECHUU_DONATE_LIFETIME_URL',
    description: '一次性买断当前商业版授权，后续按正式授权条款享受升级。',
  },
] as const;

function openConfiguredUrl(envKey: string) {
  const url = (import.meta.env[envKey] as string | undefined)?.trim();
  if (!url) {
    window.alert(`支付链接尚未配置：${envKey}\n请稍后再试，或联系 Echuu 团队获取付款方式。`);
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
  return (
    <>
      <Dialog open={preferencesOpen} onOpenChange={onPreferencesOpenChange}>
        <DialogContent className="max-w-3xl border-white/20 bg-transparent p-0 text-white shadow-none">
          <LabGlass variant="dialog" className="rounded-3xl border border-white/20 bg-black/20 p-6" intensity={0.58}>
            <DialogHeader className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
                <SlidersHorizontal size={18} className="text-[var(--lab-cyan)]" />
                偏好设置
              </DialogTitle>
              <DialogDescription className="text-white/72">
                以创作流程为中心：角色设定 → 动作编排 → 口型驱动 → 调色特效 → 导出交付。
              </DialogDescription>
            </DialogHeader>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <LabGlass variant="sheet" className={glassPanelClass} intensity={0.52} blurRadius={22}>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">创作快捷入口</p>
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
                    角色 / BlendShape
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
                    渲染 / 曲线调色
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
                    FX / 后处理开关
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
                    导出 / 迁移
                  </Button>
                </div>
              </LabGlass>

              <LabGlass variant="sheet" className={glassPanelClass} intensity={0.52} blurRadius={24}>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/60">推荐工作方式</p>
                <ul className="mt-3 space-y-2 text-sm leading-5 text-white/84">
                  <li>• 先锁定角色与动作，再做口型和表情关键帧，避免反复返工。</li>
                  <li>• 调色优先在 Render 完成基调，FX 只做风格强化。</li>
                  <li>• 导出前用 Timeline 录制做一次全链路预检。</li>
                  <li>• 新成员首次使用建议先重播 4 步引导。</li>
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
                    重播 4-step 引导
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
                关于 Echuu Studio
              </DialogTitle>
              <DialogDescription className="text-white/72">
                一个面向 VTuber 工作流的实时创作实验室：模型、动作、口型、调色、导出一体化。
              </DialogDescription>
            </DialogHeader>

            <LabGlass variant="sheet" className="mt-5 rounded-2xl border border-white/20 bg-black/20 p-4" blurRadius={20} intensity={0.52}>
              <div className="space-y-2 text-sm leading-6">
                <p><strong>角色层：</strong>支持 VRM 角色加载、BlendShape 属性控制与关键帧动画。</p>
                <p><strong>时间线层：</strong>统一管理动作、镜头、音频与口型片段，支持拆分与导出。</p>
                <p><strong>画面层：</strong>内置曲线调色、LUT、后处理组合，快速做风格化输出。</p>
              </div>
            </LabGlass>

            <p className="mt-4 text-xs text-white/58">
              {rightsText}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={onReplayGuide}>重播快速引导</Button>
              <Button
                variant="outline"
                onClick={() => window.open('https://github.com/o-l-l-i/lut-maker', '_blank', 'noopener,noreferrer')}
              >
                打开 LUT 参考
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
                适用于 Echuu Studio 预览版、桌面版和 .echuu 项目文件。Last updated: 2026-05-24.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 space-y-4 text-sm leading-6 text-white/84">
              <section>
                <h3 className="font-semibold text-white">1. 我们收集什么</h3>
                <p>Echuu Studio 默认在本地运行。导入的 VRM、FBX、音频、LUT 和 .echuu 文件主要保留在你的设备或浏览器会话中。若你主动使用云端、支付、反馈或更新服务，我们可能会处理邮箱、付款状态、设备版本和错误日志。</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">2. 我们如何使用数据</h3>
                <p>数据用于加载项目、恢复工程、提供付费权益、排查崩溃、提示版本更新，以及改进角色动画与导出体验。我们不会出售用户上传的角色、动作或工程文件。</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">3. 本地文件与 .echuu</h3>
                <p>.echuu 是 Echuu 的工程容器，可能包含时间线、相机、渲染设置、资源 URL 和还原说明。请不要把包含私有角色或商业素材的 .echuu 文件发给不可信的人。</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">4. 第三方服务</h3>
                <p>支付、托管、错误监控和下载更新可能由第三方提供。第三方会按各自政策处理必要信息。Echuu 不会要求你提供不必要的 API key 或钱包私钥。</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">5. 联系与删除</h3>
                <p>如需访问、更正或删除与账号/付款相关的数据，请联系 Echuu 团队。桌面或本地浏览器数据可由用户自行删除应用数据目录或浏览器本地存储。</p>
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
                使用 Echuu Studio 即表示你同意以下条款。Last updated: 2026-05-24.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 space-y-4 text-sm leading-6 text-white/84">
              <section>
                <h3 className="font-semibold text-white">1. 项目状态</h3>
                <p>Echuu Studio 是发展中的商业创作工具。预览版功能可能调整、下线或改名；我们会尽量保持 .echuu 工程格式向后兼容。</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">2. 用户内容</h3>
                <p>你保留自己上传或创作的角色、动作、音频、LUT 和工程内容的权利。你需确保拥有使用、修改、直播、导出或商业发布这些素材的授权。</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">3. Echuu 软件与品牌</h3>
                <p>Echuu Studio、界面、工程格式、导出契约、品牌资产和软件实现由 Anngel LLC & Echuu 持有或授权。未经许可，不得复制品牌、伪造授权或绕过付费权益。</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">4. 付费与买断</h3>
                <p>捐赠档位用于支持开发；买断档位用于当前商业版授权。具体发票、退款、权益范围和团队授权以付款页或正式订单说明为准。</p>
              </section>
              <section>
                <h3 className="font-semibold text-white">5. 免责声明</h3>
                <p>软件按现状提供。请在商业交付前自行检查角色版权、动作授权、画面质量和导出结果。Echuu 不对未经授权素材造成的争议负责。</p>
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
                Donate / 支持 Echuu
              </DialogTitle>
              <DialogDescription className="text-white/72">
                你的支持会优先投入 VRM 时间线、口型、调色、桌面版和 .echuu 生态格式。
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
                  <p className="mt-3 flex-1 text-xs leading-5 text-white/72">{tier.description}</p>
                  <Button className="mt-4" variant={tier.id === 'lifetime' ? 'default' : 'secondary'} onClick={() => openConfiguredUrl(tier.envKey)}>
                    <ExternalLink size={14} className="mr-1.5" />
                    {tier.id === 'lifetime' ? 'Buy once' : 'Support'}
                  </Button>
                </LabGlass>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-white/58">
              支付链接通过 Vite 环境变量配置：VITE_ECHUU_DONATE_SPARK_URL / CREATOR_URL / STUDIO_URL / LIFETIME_URL。
              {rightsText}
            </p>
          </LabGlass>
        </DialogContent>
      </Dialog>
    </>
  );
}
