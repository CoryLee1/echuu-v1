import { Circle, Square } from 'lucide-react';
import { Button } from '../ui/button';

export function RecordControls({
  recording,
  status,
  onManualRecord,
  onTimelineRecord,
}: {
  recording: boolean;
  status: string;
  onManualRecord: () => void;
  onTimelineRecord: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button variant={recording ? 'destructive' : 'secondary'} size="sm" onClick={onManualRecord}>
        {recording ? <Square size={12} fill="currentColor" /> : <Circle size={12} className="text-[var(--lab-red)]" />}
        <span className="ml-1">{recording ? 'Stop' : 'Record'}</span>
      </Button>
      <Button variant="secondary" size="sm" onClick={onTimelineRecord} disabled={recording}>
        Timeline
      </Button>
      <span className="max-w-40 truncate text-xs text-[var(--lab-text-mute)]">{status}</span>
    </div>
  );
}
