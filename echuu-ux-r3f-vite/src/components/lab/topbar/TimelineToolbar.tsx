import { type ChangeEvent } from 'react';
import {
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Scissors,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '../ui/button';
import { AutoKeyframeToggle } from './AutoKeyframeToggle';
import { ExportMenu } from './ExportMenu';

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

  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--lab-border)] bg-[var(--lab-panel)] px-3 py-1.5">
      <div className="flex min-w-0 items-center gap-1">
        <div className="mr-2 flex items-center gap-1 rounded-md border border-[var(--lab-border)] bg-[var(--lab-bg)] p-0.5">
          <Button
            variant={props.timelineTab === 'timeline' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 whitespace-nowrap px-2 text-[11px]"
            onClick={() => props.onTimelineTabChange('timeline')}
          >
            {props.timelineLabel}
          </Button>
          <Button
            variant={props.timelineTab === 'curves' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 whitespace-nowrap px-2 text-[11px]"
            onClick={() => props.onTimelineTabChange('curves')}
          >
            {props.curvesLabel}
          </Button>
        </div>
        <Button
          variant={props.splitToolActive ? 'default' : 'ghost'}
          size="icon"
          title={props.splitToolActive ? 'Scissor tool active · Esc to exit' : 'Scissor tool'}
          aria-label="Toggle scissor tool"
          aria-pressed={props.splitToolActive}
          onClick={props.onSplitClip}
        >
          <Scissors size={14} />
        </Button>
        <span className="mx-1 h-5 w-px bg-[var(--lab-border)]" aria-hidden />
        <span className="truncate text-[10px] text-[var(--lab-text-mute)]">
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
          <span className="ml-1">{props.recording ? '停止' : '录制'}</span>
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="h-7 whitespace-nowrap"
          onClick={props.onTimelineRecord}
          disabled={props.recording}
        >
          时间线录制
        </Button>
        <AutoKeyframeToggle />
        <span className="mx-1 h-5 w-px bg-[var(--lab-border)]" aria-hidden />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => props.onStepFrame(-1)}
          title="Prev frame"
          aria-label="Previous frame"
        >
          <ChevronsLeft size={16} />
        </Button>
        <Button variant="ghost" size="icon" onClick={props.onRestart} title="Restart" aria-label="Restart">
          <RotateCcw size={14} />
        </Button>
        <Button
          variant="default"
          size="icon"
          onClick={props.onPlayToggle}
          title={props.playing ? 'Pause (Space)' : 'Play (Space)'}
          aria-label={props.playing ? 'Pause' : 'Play'}
        >
          {props.playing ? <Pause size={16} /> : <Play size={16} />}
        </Button>
        <Button
          variant={props.loop ? 'default' : 'ghost'}
          size="icon"
          onClick={props.onLoopToggle}
          title="Loop"
          aria-label="Loop"
        >
          <Repeat size={14} />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => props.onStepFrame(1)}
          title="Next frame"
          aria-label="Next frame"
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
          className="ml-2 h-7 rounded-md border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-[11px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
          aria-label="Playback speed"
        >
          {speedOptions.map((speed) => (
            <option key={speed} value={speed}>
              {speed.toFixed(2)}×
            </option>
          ))}
        </select>
        <span
          className="hidden w-24 shrink-0 truncate text-[10px] text-[var(--lab-text-mute)] md:inline-block"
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
            aria-label="Zoom out"
          >
            <ZoomOut size={12} />
          </Button>
          <span className="w-10 text-center text-[10px] tabular-nums text-[var(--lab-text-mute)]">
            {(props.zoom * 100).toFixed(0)}%
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => props.onZoomChange(Math.min(6, props.zoom + 0.25))}
            aria-label="Zoom in"
          >
            <ZoomIn size={12} />
          </Button>
        </div>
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
    </div>
  );
}
