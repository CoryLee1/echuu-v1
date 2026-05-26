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
import { useI18n } from '../../../hooks/use-i18n';

export function ExportMenu({
  onExportProject,
  onExportTimeline,
  onExportCamera,
  onExportBlender,
  onExportMigration,
  onImportTransfer,
  onImportTimeline,
  onImportCamera,
}: {
  onExportProject: () => void;
  onExportTimeline: () => void;
  onExportCamera: () => void;
  onExportBlender: () => void;
  onExportMigration: () => void;
  onImportTransfer: (event: ChangeEvent<HTMLInputElement>) => void;
  onImportTimeline: (event: ChangeEvent<HTMLInputElement>) => void;
  onImportCamera: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const { t } = useI18n();
  const transferInputRef = useRef<HTMLInputElement | null>(null);
  const timelineInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="sm" data-tour="export">
            <Download size={14} className="mr-1" />
            {t('export_btn')}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onExportProject}>{t('export_project')}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onExportTimeline}>{t('export_timeline_json')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportCamera}>{t('export_camera_json')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportBlender}>{t('export_blender_json')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={onExportMigration}>{t('export_vite_config')}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => transferInputRef.current?.click()}>
            <Upload size={14} className="mr-2" />
            {t('import_project_transfer')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => timelineInputRef.current?.click()}>{t('import_timeline_json')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => cameraInputRef.current?.click()}>{t('import_camera_json')}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input ref={transferInputRef} type="file" accept=".echuu,.json,application/json" hidden onChange={onImportTransfer} />
      <input ref={timelineInputRef} type="file" accept=".json,application/json" hidden onChange={onImportTimeline} />
      <input ref={cameraInputRef} type="file" accept=".json,application/json" hidden onChange={onImportCamera} />
    </>
  );
}
