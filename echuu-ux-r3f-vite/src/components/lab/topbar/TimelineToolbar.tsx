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
import { ExportMenu } from './ExportMenu';

type Props = {
  playing: boolean;
  loop: boolean;
  timeScale: number;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  recording: boolean;
  recordingStatus: string;
  onPlayToggle: () => void;
  onRestart: () => void;
  onLoopToggle: () => void;
  onTimeScaleChange: (value: number) => void;
  onStepFrame: (delta: number) => void;
  onManualRecord: () => void;
  onTimelineRecord: () => void;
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
      {/* Left: edit tools (placeholder for future split/blade/etc) */}
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" title="Split (S)" aria-label="Split clip">
          <Scissors size={14} />
        </Button>
        <span className="mx-1 h-5 w-px bg-[var(--lab-border)]" aria-hidden />
        <Button
          variant={props.recording ? 'destructive' : 'secondary'}
          size="sm"
          onClick={props.onManualRecord}
        >
          {props.recording ? <Square size={12} fill="currentColor" /> : <Circle size={12} className="text-[var(--lab-red)]" />}
          <span className="ml-1">{props.recording ? '停止' : '录制'}</span>
        </Button>
        <Button variant="secondary" size="sm" onClick={props.onTimelineRecord} disabled={props.recording}>
          时间线
        </Button>
        <span className="max-w-40 truncate text-[10px] text-[var(--lab-text-mute)]">
          {props.recordingStatus}
        </span>
      </div>

      {/* Center: transport */}
      <div className="flex items-center gap-1">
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

        <div className="ml-2 flex items-baseline gap-1 font-mono text-xs tabular-nums">
          <span className="text-[var(--lab-cyan)]">{formatFrames(props.currentFrame, props.fps)}</span>
          <span className="text-[var(--lab-text-dim)]">/ {formatFrames(props.totalFrames, props.fps)}</span>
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
      </div>

      {/* Right: zoom + export */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-md border border-[var(--lab-border)] bg-[var(--lab-bg)] px-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => props.onZoomChange(Math.max(0.25, props.zoom - 0.25))}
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
            onClick={() => props.onZoomChange(Math.min(4, props.zoom + 0.25))}
            aria-label="Zoom in"
          >
            <ZoomIn size={12} />
          </Button>
        </div>
        <ExportMenu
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
