"use client";

import React, { memo } from 'react';
import { usePathname } from 'next/navigation';
import { useEchuuWebSocket } from '@/hooks/use-echuu-websocket';

// Top-center HUD showing rupture-engine unit progress during a live show.
// Reads the v2 step metadata seeded by use-echuu-websocket's `case 'step'`.
// Hidden unless a show is actively performing and unit data is present.

type Axis = 'identity' | 'belief' | 'flaw';

const AXIS_LABELS: Record<'zh' | 'en' | 'ja', Record<Axis, string>> = {
  zh: { identity: '身份', belief: '信念', flaw: '弱点' },
  en: { identity: 'identity', belief: 'belief', flaw: 'flaw' },
  ja: { identity: 'アイデンティティ', belief: '信念', flaw: '弱さ' },
};

export const LiveUnitProgress = memo(() => {
  const streamState = useEchuuWebSocket((s) => s.streamState);
  const currentUnitIndex = useEchuuWebSocket((s) => s.currentUnitIndex);
  const currentLineInUnit = useEchuuWebSocket((s) => s.currentLineInUnit);
  const currentAxis = useEchuuWebSocket((s) => s.currentAxis);
  const currentRuptureKind = useEchuuWebSocket((s) => s.currentRuptureKind);
  const totalUnits = useEchuuWebSocket((s) => s.totalUnits);

  const pathname = usePathname() || '/';
  const locale: 'zh' | 'en' | 'ja' = pathname.startsWith('/en')
    ? 'en'
    : pathname.startsWith('/ja')
      ? 'ja'
      : 'zh';

  // Only render while a show is actually playing and unit data exists.
  if (streamState !== 'performing' || currentUnitIndex == null) return null;

  const total = totalUnits ?? 4;
  const axisLabel = currentAxis ? AXIS_LABELS[locale][currentAxis as Axis] : null;

  return (
    <div className="fixed top-8 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/70 backdrop-blur-md border border-white/10 text-[12px] font-pixel leading-none">
        {/* Unit pips */}
        <div className="flex items-center gap-1">
          {Array.from({ length: total }).map((_, i) => (
            <span
              key={i}
              className={
                i === currentUnitIndex
                  ? 'w-2 h-2 rounded-full bg-[#90E1FE]'
                  : i < currentUnitIndex
                    ? 'w-2 h-2 rounded-full bg-[#90E1FE]/40'
                    : 'w-2 h-2 rounded-full bg-white/15'
              }
            />
          ))}
        </div>
        <span className="text-[#90E1FE] font-extrabold tracking-tight">
          Unit {currentUnitIndex + 1}/{total}
        </span>
        {axisLabel && <span className="text-white/60">· {axisLabel}</span>}
        {currentLineInUnit != null && (
          <span className="text-white/40">· L{currentLineInUnit + 1}</span>
        )}
        {currentRuptureKind === 'flaw' && (
          <span className="text-rose-300/90">· ✦</span>
        )}
      </div>
    </div>
  );
});

LiveUnitProgress.displayName = 'LiveUnitProgress';
