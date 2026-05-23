import type { ReactNode } from 'react';

type LibraryPanelProps = {
  children?: ReactNode;
};

export function LibraryPanel({ children }: LibraryPanelProps) {
  return <div className="h-full overflow-y-auto p-3">{children}</div>;
}
