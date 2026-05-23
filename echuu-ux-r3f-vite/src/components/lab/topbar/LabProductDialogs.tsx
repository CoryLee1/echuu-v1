import {
  Bot,
  Film,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from 'lucide-react';
import LiquidGlass from 'react-liquid-glass';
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
  onPreferencesOpenChange: (open: boolean) => void;
  onAboutOpenChange: (open: boolean) => void;
  onOpenModel: () => void;
  onOpenRender: () => void;
  onOpenFx: () => void;
  onOpenExport: () => void;
  onReplayGuide: () => void;
};

const glassPanelClass =
  'rounded-2xl border border-white/20 bg-black/20 p-4 text-white shadow-[0_12px_32px_rgba(0,0,0,0.18)]';

export function LabProductDialogs({
  preferencesOpen,
  aboutOpen,
  onPreferencesOpenChange,
  onAboutOpenChange,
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
          <LiquidGlass className="rounded-3xl border border-white/20 bg-black/20 p-6" intensity={0.58}>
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
              <LiquidGlass className={glassPanelClass} intensity={0.52} blurRadius={22}>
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
              </LiquidGlass>

              <LiquidGlass className={glassPanelClass} intensity={0.52} blurRadius={24}>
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
              </LiquidGlass>
            </div>
          </LiquidGlass>
        </DialogContent>
      </Dialog>

      <Dialog open={aboutOpen} onOpenChange={onAboutOpenChange}>
        <DialogContent className="max-w-2xl border-white/20 bg-transparent p-0 text-white shadow-none">
          <LiquidGlass className="rounded-3xl border border-white/20 bg-black/20 p-6" intensity={0.56}>
            <DialogHeader className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
                <Sparkles size={18} className="text-[var(--lab-cyan)]" />
                关于 Echuu Lab
              </DialogTitle>
              <DialogDescription className="text-white/72">
                一个面向 VTuber 工作流的实时创作实验室：模型、动作、口型、调色、导出一体化。
              </DialogDescription>
            </DialogHeader>

            <LiquidGlass className="mt-5 rounded-2xl border border-white/20 bg-black/20 p-4" blurRadius={20} intensity={0.52}>
              <div className="space-y-2 text-sm leading-6">
                <p><strong>角色层：</strong>支持 VRM 角色加载、BlendShape 属性控制与关键帧动画。</p>
                <p><strong>时间线层：</strong>统一管理动作、镜头、音频与口型片段，支持拆分与导出。</p>
                <p><strong>画面层：</strong>内置曲线调色、LUT、后处理组合，快速做风格化输出。</p>
              </div>
            </LiquidGlass>

            <p className="mt-4 text-xs text-white/58">
              Copyrights belongs to Anngel LLC & Echuu.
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
          </LiquidGlass>
        </DialogContent>
      </Dialog>
    </>
  );
}
