import type { ReactNode } from 'react';

type InspectorPanelProps = {
  children?: ReactNode;
};

export function InspectorPanel({ children }: InspectorPanelProps) {
  return <div className="h-full overflow-y-auto p-3">{children}</div>;
}
