import type { ReactNode } from 'react';

type TopbarProps = {
  children?: ReactNode;
};

export function Topbar({ children }: TopbarProps) {
  return <div className="flex h-12 items-center gap-3 px-4 text-sm">{children}</div>;
}
