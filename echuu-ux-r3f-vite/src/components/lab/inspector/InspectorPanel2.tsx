import { type ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { cn } from '../ui/utils';

export type InspectorTabId =
  | 'camera'
  | 'model'
  | 'render'
  | 'fx'
  | 'export'
  | 'retarget';

const tabs: { id: InspectorTabId; label: string }[] = [
  { id: 'camera', label: '画面' },
  { id: 'model', label: '模型' },
  { id: 'render', label: '调色' },
  { id: 'fx', label: '特效' },
  { id: 'export', label: '导出' },
  { id: 'retarget', label: '诊断' },
];

type Props = {
  active: InspectorTabId;
  onChange: (next: InspectorTabId) => void;
  camera: ReactNode;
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
  model,
  render,
  fx,
  exportPanel,
  retarget,
  className,
}: Props) {
  return (
    <Tabs
      value={active}
      onValueChange={(value) => onChange(value as InspectorTabId)}
      className={cn('flex h-full min-h-0 flex-col', className)}
    >
      <TabsList className="m-0 flex h-10 w-full justify-start gap-1 rounded-none border-b border-[var(--lab-border)] bg-[var(--lab-panel)] px-2">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.id}
            value={tab.id}
            className="rounded-md px-3 py-1 text-xs data-[state=active]:bg-transparent data-[state=active]:text-[var(--lab-cyan)] data-[state=active]:shadow-[inset_0_-2px_0_var(--lab-cyan)]"
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="flex-1 overflow-y-auto bg-[var(--lab-panel)]">
        <TabsContent value="camera" className="mt-0 p-3">{camera}</TabsContent>
        <TabsContent value="model" className="mt-0 p-3">{model}</TabsContent>
        <TabsContent value="render" className="mt-0 p-3">{render}</TabsContent>
        <TabsContent value="fx" className="mt-0 p-3">{fx}</TabsContent>
        <TabsContent value="export" className="mt-0 p-3">{exportPanel}</TabsContent>
        <TabsContent value="retarget" className="mt-0 p-3">{retarget}</TabsContent>
      </div>
    </Tabs>
  );
}
