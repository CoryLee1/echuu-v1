import { useState, type ReactNode } from 'react';
import { Camera, Film, Image as ImageIcon, Music, User } from 'lucide-react';
import { cn } from '../ui/utils';
import { AudioLibrary } from './AudioLibrary';
import { CameraLibrary } from './CameraLibrary';
import { CharacterLibrary } from './CharacterLibrary';
import { HdrLibrary } from './HdrLibrary';
import { MotionLibrary } from './MotionLibrary';

type RailKey = 'character' | 'motion' | 'audio' | 'camera' | 'hdr';

const rail: { key: RailKey; label: string; icon: ReactNode; subtitle: string }[] = [
  { key: 'character', label: '角色', icon: <User size={20} />, subtitle: 'VRM / GLB' },
  { key: 'motion', label: '动作', icon: <Film size={20} />, subtitle: 'FBX motion' },
  { key: 'audio', label: '音频', icon: <Music size={20} />, subtitle: 'MP3 / WAV' },
  { key: 'camera', label: '镜头', icon: <Camera size={20} />, subtitle: '6 view + dolly' },
  { key: 'hdr', label: '环境', icon: <ImageIcon size={20} />, subtitle: 'HDR / IBL' },
];

export function LibraryRail({
  activeCharacterId,
  onSelectCharacter,
}: {
  activeCharacterId?: string;
  onSelectCharacter?: (id: string) => void;
}) {
  const [active, setActive] = useState<RailKey>('character');

  return (
    <div className="flex h-full min-h-0 w-full" data-tour="asset-library">
      <nav
        className="flex w-[68px] shrink-0 flex-col items-stretch gap-1 border-r border-[var(--lab-border)] bg-[var(--lab-bg)] py-2"
        aria-label="Library sections"
      >
        {rail.map((item) => {
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActive(item.key)}
              className={cn(
                'group relative mx-1 flex flex-col items-center gap-1 rounded-md py-2 text-[10px] font-medium transition-colors',
                isActive
                  ? 'bg-[var(--lab-panel-2)] text-[var(--lab-cyan)]'
                  : 'text-[var(--lab-text-mute)] hover:bg-[var(--lab-panel-2)] hover:text-[var(--lab-text)]',
              )}
              aria-pressed={isActive}
            >
              {isActive ? (
                <span className="absolute left-0 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-r bg-[var(--lab-cyan)]" aria-hidden />
              ) : null}
              <span aria-hidden>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-[var(--lab-border)] bg-[var(--lab-panel)] px-3 py-2">
          <div className="flex flex-col">
            <strong className="text-xs font-medium text-[var(--lab-text)]">
              {rail.find((item) => item.key === active)?.label}
            </strong>
            <span className="text-[10px] text-[var(--lab-text-dim)]">
              {rail.find((item) => item.key === active)?.subtitle}
            </span>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto bg-[var(--lab-panel)] p-3">
          {active === 'character' ? (
            <CharacterLibrary activeCharacterId={activeCharacterId} onSelectCharacter={onSelectCharacter} />
          ) : null}
          {active === 'motion' ? <MotionLibrary /> : null}
          {active === 'audio' ? <AudioLibrary /> : null}
          {active === 'camera' ? <CameraLibrary /> : null}
          {active === 'hdr' ? <HdrLibrary /> : null}
        </div>
      </div>
    </div>
  );
}
