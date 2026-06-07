import { useState, type DragEvent, type ReactNode } from 'react';
import { Camera, Check, Diamond, Expand, Maximize2, Ratio } from 'lucide-react';
import { Button } from '../ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { LabGlass } from '../ui/LabGlass';
import { OverlayLayer } from './OverlayLayer';
import { VideoScrubber } from './VideoScrubber';
import { useI18n } from '../../../hooks/use-i18n';
import { cn } from '../ui/utils';
import type { SocialCapturePreset } from './socialCapturePresets';
import { isEchuuAssetDrag, readAssetPayload, type AssetPayload } from '../timeline/dnd/payloadDrop';

type Props = {
  children: ReactNode;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  badgeTitle?: string;
  badgeSubtitle?: string;
  onFullscreen?: () => void;
  onAspectToggle?: () => void;
  onFitToView?: () => void;
  onSeek?: (frame: number) => void;
  overlays?: ReactNode;
  socialPreset?: SocialCapturePreset;
  socialPresets?: SocialCapturePreset[];
  onSocialPresetChange?: (presetId: string) => void;
  onCaptureScreenshot?: () => void;
  transparentBackground?: boolean;
  previewMode?: 'realtime' | 'remotion';
  onPreviewModeChange?: (mode: 'realtime' | 'remotion') => void;
  cameraControlMode?: 'free' | 'track';
  onCameraControlModeChange?: (mode: 'free' | 'track') => void;
  onAddCameraKey?: () => void;
  previewCssFilter?: string;
  onViewportAssetDrop?: (payload: AssetPayload, event: DragEvent<HTMLDivElement>) => void;
};

function formatTime(frame: number, fps: number) {
  const totalSec = frame / fps;
  const mm = Math.floor(totalSec / 60).toString().padStart(2, '0');
  const ss = Math.floor(totalSec % 60).toString().padStart(2, '0');
  const ff = Math.floor(frame % fps).toString().padStart(2, '0');
  return `${mm}:${ss}:${ff}`;
}

export function PlayerFrame({
  children,
  currentFrame,
  totalFrames,
  fps,
  badgeTitle,
  badgeSubtitle,
  onFullscreen,
  onAspectToggle,
  onFitToView,
  onSeek,
  overlays,
  socialPreset,
  socialPresets = [],
  onSocialPresetChange,
  onCaptureScreenshot,
  transparentBackground = false,
  previewMode = 'realtime',
  onPreviewModeChange,
  cameraControlMode = 'track',
  onCameraControlModeChange,
  onAddCameraKey,
  previewCssFilter,
  onViewportAssetDrop,
}: Props) {
  const { t } = useI18n();
  const isPortraitFrame = socialPreset ? socialPreset.height > socialPreset.width : false;
  const [viewportDragActive, setViewportDragActive] = useState(false);

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col" data-tour="viewport">
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center bg-[rgba(15,28,27,0.10)] p-4 pt-12 pb-16">
          <div
            className={cn(
              'relative overflow-hidden shadow-[0_20px_70px_rgba(12,30,28,0.18)]',
              transparentBackground ? 'bg-transparent' : 'bg-[#f5faf9]',
            )}
            data-social-capture-frame="true"
            data-social-preset-id={socialPreset?.id}
            data-transparent-background={transparentBackground ? 'true' : 'false'}
            onDragOver={(event) => {
              if (!onViewportAssetDrop || !isEchuuAssetDrag(Array.from(event.dataTransfer.types))) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'copy';
              setViewportDragActive(true);
            }}
            onDragLeave={(event) => {
              const nextTarget = event.relatedTarget;
              if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) return;
              setViewportDragActive(false);
            }}
            onDrop={(event) => {
              if (!onViewportAssetDrop) return;
              const payload = readAssetPayload(event.dataTransfer);
              setViewportDragActive(false);
              if (!payload) return;
              event.preventDefault();
              event.stopPropagation();
              onViewportAssetDrop(payload, event);
            }}
            style={{
              aspectRatio: socialPreset ? `${socialPreset.width} / ${socialPreset.height}` : undefined,
              width: socialPreset ? (isPortraitFrame ? 'auto' : '100%') : '100%',
              height: socialPreset ? (isPortraitFrame ? '100%' : 'auto') : '100%',
              maxWidth: '100%',
              maxHeight: '100%',
              filter: previewCssFilter ?? 'none',
            }}
          >
            {transparentBackground ? (
              <div
                className="pointer-events-none absolute inset-0 -z-10 opacity-70"
                style={{
                  backgroundColor: 'transparent',
                  backgroundImage:
                    'linear-gradient(45deg, rgba(15,28,27,0.13) 25%, transparent 25%), linear-gradient(-45deg, rgba(15,28,27,0.13) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(15,28,27,0.13) 75%), linear-gradient(-45deg, transparent 75%, rgba(15,28,27,0.13) 75%)',
                  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0',
                  backgroundSize: '16px 16px',
                }}
              />
            ) : null}
            {children}
            <OverlayLayer />
            {viewportDragActive ? (
              <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center border-2 border-dashed border-[var(--lab-cyan)] bg-[rgba(139,255,234,0.12)]">
                <div className="rounded-md border border-[var(--lab-border)] bg-[rgba(255,255,255,0.82)] px-3 py-2 text-[11px] font-bold text-[var(--lab-text)] shadow-[0_12px_40px_rgba(12,30,28,0.18)] backdrop-blur-md">
                  Drop to place in 3D scene
                </div>
              </div>
            ) : null}
          </div>
        </div>
        {overlays}

        <LabGlass
          variant="chrome"
          className="pointer-events-auto absolute inset-x-0 top-0 z-20 border-b border-[var(--lab-border)]"
          intensity={0.52}
          blurRadius={32}
          tint="var(--lab-glass-tint)"
        >
          <header className="flex shrink-0 items-center justify-between px-3 py-1.5 font-futura">
            <div className="flex items-center gap-2 text-[11px] text-[var(--lab-text-mute)]">
              <span className="font-bold text-[var(--lab-text)]">{t('player')}</span>
              {onPreviewModeChange && (
                <div className="ml-3 flex items-center gap-1 rounded-md border border-[var(--lab-border)] bg-[rgba(255,255,255,0.35)] p-0.5 backdrop-blur-sm">
                  <button
                    type="button"
                    className={cn(
                      'rounded-sm px-2.5 py-0.5 text-[10px] font-bold transition-[background-color,color,box-shadow,opacity] duration-150 ease-out',
                      previewMode === 'realtime'
                        ? 'bg-white/90 text-[var(--lab-text)] shadow-sm'
                        : 'text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]',
                    )}
                    onClick={() => onPreviewModeChange('realtime')}
                  >
                    {t('realtime')}
                  </button>
                  <button
                    type="button"
                    className={cn(
                      'rounded-sm px-2.5 py-0.5 text-[10px] font-bold transition-[background-color,color,box-shadow,opacity] duration-150 ease-out',
                      previewMode === 'remotion'
                        ? 'bg-white/90 text-[var(--lab-text)] shadow-sm'
                        : 'text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]',
                    )}
                    onClick={() => onPreviewModeChange('remotion')}
                  >
                    {t('remotion_player')}
                  </button>
                </div>
              )}
              {onCameraControlModeChange ? (
                <div
                  className="ml-2 flex items-center gap-1 rounded-md border border-[var(--lab-border)] bg-[rgba(255,255,255,0.35)] p-0.5 shadow-[0_6px_20px_rgba(18,36,33,0.06)] backdrop-blur-sm"
                  aria-label="Camera control mode"
                >
                  <button
                    type="button"
                    className={cn(
                      'rounded-sm px-2.5 py-1 text-[10px] font-bold transition-[background-color,color,box-shadow,opacity] duration-150 ease-out',
                      cameraControlMode === 'free'
                        ? 'bg-[var(--lab-cyan)] text-white shadow-sm'
                        : 'text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]',
                    )}
                    aria-pressed={cameraControlMode === 'free'}
                    title="Manual Camera: orbit freely and press K to keyframe"
                    onClick={() => onCameraControlModeChange('free')}
                  >
                    Manual Camera
                  </button>
                  <button
                    type="button"
                    className={cn(
                      'rounded-sm px-2.5 py-1 text-[10px] font-bold transition-[background-color,color,box-shadow,opacity] duration-150 ease-out',
                      cameraControlMode === 'track'
                        ? 'bg-[var(--lab-cyan)] text-white shadow-sm'
                        : 'text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]',
                    )}
                    aria-pressed={cameraControlMode === 'track'}
                    title="Timeline Camera: preview camera clips and curves"
                    onClick={() => onCameraControlModeChange('track')}
                  >
                    Timeline Camera
                  </button>
                </div>
              ) : null}
            </div>
            <div className="flex items-center gap-1">
              {onAddCameraKey ? (
                <Button
                  variant="ghost"
                  className="h-7 gap-1 rounded-md px-2 text-[10px] font-bold"
                  title="Add camera key at current frame"
                  aria-label="Add Camera Key"
                  onClick={onAddCameraKey}
                >
                  <Diamond size={13} />
                  <span>Key</span>
                </Button>
              ) : null}
              {socialPreset && socialPresets.length > 0 && onSocialPresetChange ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      className="h-7 gap-1.5 rounded-md px-2 text-[10px] font-bold"
                      title={t('aspect_ratio')}
                    >
                      <Ratio size={13} />
                      <span>{socialPreset.ratioLabel}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64 font-futura text-xs">
                    <DropdownMenuLabel>Social screenshot</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {socialPresets.map((preset) => (
                      <DropdownMenuItem
                        key={preset.id}
                        className="flex items-center gap-2"
                        onSelect={() => onSocialPresetChange(preset.id)}
                      >
                        <span className="flex h-4 w-4 items-center justify-center">
                          {preset.id === socialPreset.id ? <Check size={13} /> : null}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{preset.label}</span>
                        <span className="shrink-0 font-mono text-[10px] text-[var(--lab-text-dim)]">
                          {preset.width}x{preset.height}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button variant="ghost" size="icon" className="h-7 w-7" title={t('aspect_ratio')} onClick={onAspectToggle}>
                  <Ratio size={13} />
                </Button>
              )}
              {onCaptureScreenshot ? (
                <Button variant="ghost" size="icon" className="h-7 w-7" title="Capture PNG" onClick={onCaptureScreenshot}>
                  <Camera size={13} />
                </Button>
              ) : null}
              <Button variant="ghost" size="icon" className="h-7 w-7" title={t('fit_to_view')} onClick={onFitToView}>
                <Expand size={13} />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7" title={t('fullscreen')} onClick={onFullscreen}>
                <Maximize2 size={13} />
              </Button>
            </div>
          </header>
        </LabGlass>

        <LabGlass
          variant="chrome"
          className="pointer-events-auto absolute inset-x-0 bottom-0 z-20 border-t border-[var(--lab-border)]"
          intensity={0.52}
          blurRadius={32}
          tint="var(--lab-glass-tint)"
        >
          <footer className="flex shrink-0 flex-col gap-1 px-3 py-1.5">
            {onSeek && previewMode === 'realtime' ? (
              <VideoScrubber currentFrame={currentFrame} totalFrames={totalFrames} onChange={onSeek} />
            ) : null}
            <div className="flex items-center justify-between font-futura">
              <div className="flex items-baseline gap-1 font-mono text-[11px] tabular-nums">
                <span className="text-[var(--lab-cyan)]">{formatTime(currentFrame, fps)}</span>
                <span className="text-[var(--lab-text-dim)]">/ {formatTime(totalFrames, fps)}</span>
              </div>
              <div className="text-[10px] text-[var(--lab-text-dim)]">FPS {fps}</div>
            </div>
          </footer>
        </LabGlass>

        {(badgeTitle || badgeSubtitle) ? (
          <div className="pointer-events-none absolute bottom-14 left-3 z-10 flex max-w-[60%] items-center gap-2">
            <LabGlass variant="sheet" className="rounded-md border border-[var(--lab-border)]" intensity={0.45} blurRadius={18}>
              <div className="flex min-w-0 flex-col px-2.5 py-1 font-futura">
                {badgeTitle ? (
                  <strong className="truncate text-[11px] font-bold text-[var(--lab-text)]">{badgeTitle}</strong>
                ) : null}
                {badgeSubtitle ? (
                  <span className="truncate text-[10px] text-[var(--lab-text-mute)]">{badgeSubtitle}</span>
                ) : null}
              </div>
            </LabGlass>
          </div>
        ) : null}
      </div>
    </div>
  );
}
