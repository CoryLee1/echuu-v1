import { type ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { cn } from '../ui/utils';
import { useI18n } from '../../../hooks/use-i18n';

export type InspectorTabId =
  | 'camera'
  | 'layers'
  | 'model'
  | 'render'
  | 'fx'
  | 'export'
  | 'retarget';

const tabs: { id: InspectorTabId; labelKey: string }[] = [
  { id: 'camera', labelKey: 'inspector_picture' },
  { id: 'layers', labelKey: 'layers' },
  { id: 'model', labelKey: 'inspector_model' },
  { id: 'render', labelKey: 'inspector_color' },
  { id: 'fx', labelKey: 'inspector_fx' },
  { id: 'export', labelKey: 'inspector_export' },
  { id: 'retarget', labelKey: 'inspector_diagnostics' },
];

type Props = {
  active: InspectorTabId;
  onChange: (next: InspectorTabId) => void;
  camera: ReactNode;
  layers: ReactNode;
  model: ReactNode;
  render: ReactNode;
  fx: ReactNode;
  exportPanel: ReactNode;
  retarget: ReactNode;
  className?: string;
};

export function InspectorPanel2({
  active,
  onChange,
  camera,
  layers,
  model,
  render,
  fx,
  exportPanel,
  retarget,
  className,
}: Props) {
  const { t } = useI18n();

  return (
    <Tabs
      value={active}
      onValueChange={(value) => onChange(value as InspectorTabId)}
      className={cn('flex h-full min-h-0 flex-col', className)}
    >
      <TabsList className="m-0 flex h-10 w-full justify-start gap-0.5 overflow-x-auto overflow-y-hidden rounded-none border-b border-[var(--lab-border)] bg-[var(--lab-panel)] px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.id}
            value={tab.id}
            title={t(tab.labelKey)}
            className="lab-inspector-tab shrink-0 rounded-md data-[state=active]:bg-transparent data-[state=active]:text-[var(--lab-cyan)] data-[state=active]:shadow-[inset_0_-2px_0_var(--lab-cyan)]"
          >
            {t(tab.labelKey)}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="flex-1 overflow-y-auto bg-[var(--lab-panel)]">
        <TabsContent value="camera" className="mt-0 p-3">{camera}</TabsContent>
        <TabsContent value="layers" className="mt-0 h-full p-0">{layers}</TabsContent>
        <TabsContent value="model" className="mt-0 p-3">{model}</TabsContent>
        <TabsContent value="render" className="mt-0 p-3">{render}</TabsContent>
        <TabsContent value="fx" className="mt-0 p-3">{fx}</TabsContent>
        <TabsContent value="export" className="mt-0 p-3">{exportPanel}</TabsContent>
        <TabsContent value="retarget" className="mt-0 p-3">{retarget}</TabsContent>
      </div>
    </Tabs>
  );
}
