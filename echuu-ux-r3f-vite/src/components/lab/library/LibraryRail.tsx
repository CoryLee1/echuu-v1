import { useState, type ReactNode } from 'react';
import { Camera, Film, Image as ImageIcon, Music, SmilePlus, Sticker, Type, User } from 'lucide-react';
import { cn } from '../ui/utils';
import { AudioLibrary } from './AudioLibrary';
import { BlendshapeLibrary } from './BlendshapeLibrary';
import { CameraLibrary } from './CameraLibrary';
import { CharacterLibrary } from './CharacterLibrary';
import { HdrLibrary } from './HdrLibrary';
import { MotionLibrary } from './MotionLibrary';
import { StickerLibrary } from './StickerLibrary';
import { TextLibrary } from './TextLibrary';
import { useI18n } from '../../../hooks/use-i18n';
import { useLibraryStore } from '../store/useLibraryStore';

type RailKey = 'character' | 'motion' | 'blendshape' | 'audio' | 'camera' | 'hdr' | 'text' | 'sticker';

const rail: { key: RailKey; labelKey: string; fallback: string; icon: ReactNode; subtitle: string }[] = [
  { key: 'character', labelKey: 'character', fallback: 'Character', icon: <User size={20} />, subtitle: 'VRM / GLB' },
  { key: 'motion', labelKey: 'motion', fallback: 'Motion', icon: <Film size={20} />, subtitle: 'FBX motion' },
  { key: 'blendshape', labelKey: 'blendshape', fallback: 'Blend', icon: <SmilePlus size={20} />, subtitle: 'Expression keys' },
  { key: 'audio', labelKey: 'audio', fallback: 'Audio', icon: <Music size={20} />, subtitle: 'MP3 / WAV' },
  { key: 'camera', labelKey: 'camera', fallback: 'Camera', icon: <Camera size={20} />, subtitle: '6 view + dolly' },
  { key: 'hdr', labelKey: 'hdr', fallback: 'HDR', icon: <ImageIcon size={20} />, subtitle: 'HDR / IBL' },
  { key: 'text', labelKey: 'library_text', fallback: 'Text', icon: <Type size={20} />, subtitle: 'Text overlays' },
  { key: 'sticker', labelKey: 'library_sticker', fallback: 'Sticker', icon: <Sticker size={20} />, subtitle: 'PNG / GIF' },
];

export function LibraryRail({
  activeCharacterId,
  onSelectCharacter,
  blendshapeOptions = [],
  selectedBlendshapeName = '',
  blendshapeValue = 1,
  onSelectBlendshape,
  onBlendshapeValueChange,
  onAddBlendshapeKeyframe,
}: {
  activeCharacterId?: string;
  onSelectCharacter?: (id: string) => void;
  blendshapeOptions?: readonly string[];
  selectedBlendshapeName?: string;
  blendshapeValue?: number;
  onSelectBlendshape?: (name: string) => void;
  onBlendshapeValueChange?: (value: number) => void;
  onAddBlendshapeKeyframe?: () => void;
}) {
  const [active, setActive] = useState<RailKey>('character');
  const { t } = useI18n();
  const characters = useLibraryStore((state) => state.characters);
  const activeItem = rail.find((item) => item.key === active);
  const previewCharacter = characters.find((character) => character.id === activeCharacterId)
    ?? characters.find((character) => character.id === 'cory')
    ?? characters[0];

  const labelFor = (key: string, fallback: string) => {
    const translated = t(key);
    return translated === key ? fallback : translated;
  };

  return (
    <div className="flex h-full min-h-0 w-full" data-tour="library">
      <nav
        className="flex w-[68px] shrink-0 flex-col items-stretch gap-1 border-r border-[var(--lab-border)] bg-[var(--lab-bg)] py-2"
        aria-label={t('library_sections')}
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
              <span>{labelFor(item.labelKey, item.fallback)}</span>
            </button>
          );
        })}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between border-b border-[var(--lab-border)] bg-[var(--lab-panel)] px-3 py-2">
          <div className="flex flex-col">
            <strong className="text-xs font-medium text-[var(--lab-text)]">
              {activeItem ? labelFor(activeItem.labelKey, activeItem.fallback) : ''}
            </strong>
            <span className="text-[10px] text-[var(--lab-text-dim)]">
              {activeItem?.subtitle}
            </span>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto bg-[var(--lab-panel)] p-3">
          {active === 'character' ? (
            <CharacterLibrary activeCharacterId={activeCharacterId} onSelectCharacter={onSelectCharacter} />
          ) : null}
          {active === 'motion' ? <MotionLibrary /> : null}
          {active === 'blendshape' ? (
            <BlendshapeLibrary
              options={blendshapeOptions}
              selectedName={selectedBlendshapeName || blendshapeOptions[0] || 'aa'}
              value={blendshapeValue}
              previewCharacter={previewCharacter}
              onSelectName={(name) => onSelectBlendshape?.(name)}
              onValueChange={(value) => onBlendshapeValueChange?.(value)}
              onAddKeyframe={() => onAddBlendshapeKeyframe?.()}
            />
          ) : null}
          {active === 'audio' ? <AudioLibrary /> : null}
          {active === 'camera' ? <CameraLibrary /> : null}
          {active === 'hdr' ? <HdrLibrary /> : null}
          {active === 'text' ? <TextLibrary /> : null}
          {active === 'sticker' ? <StickerLibrary /> : null}
        </div>
      </div>
    </div>
  );
}
