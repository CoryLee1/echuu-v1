import type { ReactNode } from 'react';

type TimelineDockProps = {
  children?: ReactNode;
};

export function TimelineDock({ children }: TimelineDockProps) {
  return <div className="flex h-full flex-col">{children}</div>;
}
