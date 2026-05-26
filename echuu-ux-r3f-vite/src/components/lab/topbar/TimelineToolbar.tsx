import { useState, type ChangeEvent } from 'react';
import {
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Film,
  Pause,
  Play,
  Redo2,
  Repeat,
  RotateCcw,
  Scissors,
  Square,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '../ui/button';
import { AutoKeyframeToggle } from './AutoKeyframeToggle';
import { ExportMenu } from './ExportMenu';
import { ExportDialog } from '../export/ExportDialog';
import { useHistoryStore } from '../store/useHistoryStore';
import { useI18n } from '../../../hooks/use-i18n';

type Props = {
  timelineTab: 'timeline' | 'curves';
  onTimelineTabChange: (next: 'timeline' | 'curves') => void;
  timelineLabel: string;
  curvesLabel: string;
  clipsLabel: string;
  clipCount: number;
  cameraSummary: string;
  playing: boolean;
  loop: boolean;
  timeScale: number;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  recording: boolean;
  recordingStatus: string;
  splitToolActive: boolean;
  onPlayToggle: () => void;
  onRestart: () => void;
  onLoopToggle: () => void;
  onTimeScaleChange: (value: number) => void;
  onStepFrame: (delta: number) => void;
  onManualRecord: () => void;
  onTimelineRecord: () => void;
  onSplitClip: () => void;
  onExportProject: () => void;
  onExportTimeline: () => void;
  onExportCamera: () => void;
  onExportBlender: () => void;
  onExportMigration: () => void;
  onImportTransfer: (event: ChangeEvent<HTMLInputElement>) => void;
  onImportTimeline: (event: ChangeEvent<HTMLInputElement>) => void;
  onImportCamera: (event: ChangeEvent<HTMLInputElement>) => void;
  zoom: number;
  onZoomChange: (value: number) => void;
};

function formatFrames(frame: number, fps: number) {
  const totalSec = frame / fps;
  const mm = Math.floor(totalSec / 60).toString().padStart(2, '0');
  const ss = Math.floor(totalSec % 60).toString().padStart(2, '0');
  const ff = Math.floor(frame % fps).toString().padStart(2, '0');
  return `${mm}:${ss}:${ff}`;
}

export function TimelineToolbar(props: Props) {
  const speedOptions = [0.5, 1, 1.25, 1.5, 2];
  const { t } = useI18n();
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const canUndo = useHistoryStore((state) => state.past.length > 0);
  const canRedo = useHistoryStore((state) => state.future.length > 0);
  const undoCount = useHistoryStore((state) => state.past.length);
  const redoCount = useHistoryStore((state) => state.future.length);

  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--lab-border)] bg-[var(--lab-panel)] px-3 py-1.5">
      <div className="flex min-w-0 items-center gap-1">
        <div className="mr-2 flex items-center gap-1 rounded-md border border-[var(--lab-border)] bg-[var(--lab-bg)] p-0.5">
          <Button
            variant={props.timelineTab === 'timeline' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 whitespace-nowrap px-2 text-[length:var(--ui-body)]"
            onClick={() => props.onTimelineTabChange('timeline')}
          >
            {props.timelineLabel}
          </Button>
          <Button
            variant={props.timelineTab === 'curves' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 whitespace-nowrap px-2 text-[length:var(--ui-body)]"
            onClick={() => props.onTimelineTabChange('curves')}
          >
            {props.curvesLabel}
          </Button>
        </div>
        <Button
          variant="ghost"
          size="icon"
          title={`Undo (Ctrl+Z) · ${undoCount}`}
          aria-label="Undo"
          onClick={() => useHistoryStore.getState().undo()}
          disabled={!canUndo}
        >
          <Undo2 size={14} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title={`Redo (Ctrl+Shift+Z) · ${redoCount}`}
          aria-label="Redo"
          onClick={() => useHistoryStore.getState().redo()}
          disabled={!canRedo}
        >
          <Redo2 size={14} />
        </Button>
        <Button
          variant={props.splitToolActive ? 'default' : 'ghost'}
          size="icon"
          title={props.splitToolActive ? t('scissor_active') : t('scissor_tool')}
          aria-label={t('scissor_tool')}
          aria-pressed={props.splitToolActive}
          onClick={props.onSplitClip}
        >
          <Scissors size={14} />
        </Button>
        <span className="mx-1 h-5 w-px bg-[var(--lab-border)]" aria-hidden />
        <span className="truncate text-[length:var(--ui-body)] text-[var(--lab-text-mute)]">
          {props.clipCount} {props.clipsLabel} · {props.cameraSummary}
        </span>
      </div>

      <div className="flex min-w-0 items-center gap-1 overflow-hidden">
        <Button
          variant={props.recording ? 'destructive' : 'secondary'}
          size="sm"
          className="h-7 whitespace-nowrap"
          onClick={props.onManualRecord}
        >
          {props.recording ? <Square size={12} fill="currentColor" /> : <Circle size={12} className="text-[var(--lab-red)]" />}
          <span className="ml-1">{props.recording ? t('stop') : t('record')}</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="h-7 whitespace-nowrap"
          onClick={props.onTimelineRecord}
          disabled={props.recording}
        >
          {t('timeline_record')}
        </Button>
        <AutoKeyframeToggle />
        <span className="mx-1 h-5 w-px bg-[var(--lab-border)]" aria-hidden />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => props.onStepFrame(-1)}
          title={t('prev_frame')}
          aria-label={t('prev_frame')}
        >
          <ChevronsLeft size={16} />
        </Button>
        <Button variant="ghost" size="icon" onClick={props.onRestart} title={t('restart')} aria-label={t('restart')}>
          <RotateCcw size={14} />
        </Button>
        <Button
          variant="default"
          size="icon"
          onClick={props.onPlayToggle}
          title={props.playing ? `${t('pause')} (Space)` : `${t('play')} (Space)`}
          aria-label={props.playing ? t('pause') : t('play')}
        >
          {props.playing ? <Pause size={16} /> : <Play size={16} />}
        </Button>
        <Button
          variant={props.loop ? 'default' : 'ghost'}
          size="icon"
          onClick={props.onLoopToggle}
          title={t('loop')}
          aria-label={t('loop')}
        >
          <Repeat size={14} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => props.onStepFrame(1)}
          title={t('next_frame')}
          aria-label={t('next_frame')}
        >
          <ChevronsRight size={16} />
        </Button>

        <div className="ml-2 shrink-0 whitespace-nowrap font-mono text-xs tabular-nums leading-none">
          <span className="text-[var(--lab-cyan)]">
            {formatFrames(props.currentFrame, props.fps)} / {formatFrames(props.totalFrames, props.fps)}
          </span>
        </div>

        <select
          value={props.timeScale}
          onChange={(event) => props.onTimeScaleChange(Number(event.target.value))}
          className="ml-2 h-7 rounded-md border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-[length:var(--ui-body)] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
          aria-label={t('playback_speed')}
        >
          {speedOptions.map((speed) => (
            <option key={speed} value={speed}>
              {speed.toFixed(2)}×
            </option>
          ))}
        </select>
        <span
          className="hidden w-24 shrink-0 truncate text-[length:var(--ui-body)] text-[var(--lab-text-mute)] md:inline-block"
          title={props.recordingStatus}
        >
          {props.recordingStatus}
        </span>
      </div>

      {/* Right: zoom + export */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-md border border-[var(--lab-border)] bg-[var(--lab-bg)] px-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => props.onZoomChange(Math.max(0.2, props.zoom - 0.25))}
            aria-label={t('zoom_out')}
          >
            <ZoomOut size={12} />
          </Button>
          <span className="w-10 text-center text-[length:var(--ui-body)] tabular-nums text-[var(--lab-text-mute)]">
            {(props.zoom * 100).toFixed(0)}%
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => props.onZoomChange(Math.min(6, props.zoom + 0.25))}
            aria-label={t('zoom_in')}
          >
            <ZoomIn size={12} />
          </Button>
        </div>
        <Button
          variant="default"
          size="sm"
          className="h-7 gap-1.5 whitespace-nowrap"
          onClick={() => setExportDialogOpen(true)}
          title="Render video to MP4 / WebM"
        >
          <Film size={13} />
          Render
        </Button>
        <ExportMenu
          onExportProject={props.onExportProject}
          onExportTimeline={props.onExportTimeline}
          onExportCamera={props.onExportCamera}
          onExportBlender={props.onExportBlender}
          onExportMigration={props.onExportMigration}
          onImportTransfer={props.onImportTransfer}
          onImportTimeline={props.onImportTimeline}
          onImportCamera={props.onImportCamera}
        />
      </div>
      <ExportDialog open={exportDialogOpen} onOpenChange={setExportDialogOpen} />
    </div>
  );
}
