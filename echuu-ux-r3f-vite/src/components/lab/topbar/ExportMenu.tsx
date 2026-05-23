import { type ChangeEvent, useRef } from 'react';
import { Download, Upload } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { Button } from '../ui/button';

export function ExportMenu({
  onExportTimeline,
  onExportCamera,
  onExportBlender,
  onExportMigration,
  onImportTransfer,
  onImportTimeline,
  onImportCamera,
}: {
  onExportTimeline: () => void;
  onExportCamera: () => void;
  onExportBlender: () => void;
  onExportMigration: () => void;
  onImportTransfer: (event: ChangeEvent<HTMLInputElement>) => void;
  onImportTimeline: (event: ChangeEvent<HTMLInputElement>) => void;
  onImportCamera: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const transferInputRef = useRef<HTMLInputElement | null>(null);
  const timelineInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="sm">
            <Download size={14} className="mr-1" />
            Export
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onExportTimeline}>Timeline JSON</DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportCamera}>Camera JSON</DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportBlender}>Blender JSON</DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportMigration}>Vite config</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => transferInputRef.current?.click()}>
            <Upload size={14} className="mr-2" />
            Import transfer JSON
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => timelineInputRef.current?.click()}>Import timeline JSON</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => cameraInputRef.current?.click()}>Import camera JSON</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input ref={transferInputRef} type="file" accept=".json,application/json" hidden onChange={onImportTransfer} />
      <input ref={timelineInputRef} type="file" accept=".json,application/json" hidden onChange={onImportTimeline} />
      <input ref={cameraInputRef} type="file" accept=".json,application/json" hidden onChange={onImportCamera} />
    </>
  );
}
