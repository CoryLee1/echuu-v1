import { LoaderCircle } from 'lucide-react';
import { memo } from 'react';
import type { OnboardingCharacter } from '../../data/onboarding';

type ObCharacterThumbRailProps = {
  characters: OnboardingCharacter[];
  selected: number;
  thumbnails: Record<string, string>;
  loading: Record<string, boolean>;
  onSelect: (index: number) => void;
};

/** Step 1 右侧缩略图栏 — 复用 Oshi Stage 自动生成的 VRM 头像预览。 */
export const ObCharacterThumbRail = memo(function ObCharacterThumbRail({
  characters,
  selected,
  thumbnails,
  loading,
  onSelect,
}: ObCharacterThumbRailProps) {
  return (
    <aside className="ob-thumb-rail">
      <div className="ob-thumb-grid">
        {characters.map((character, index) => {
          const thumb = thumbnails[character.id];
          const isLoading = loading[character.id];
          return (
            <button
              key={character.id}
              type="button"
              className={`ob-thumb-item ${index === selected ? 'ob-thumb-item--active' : ''}`}
              onClick={() => onSelect(index)}
              aria-label={character.name}
              aria-pressed={index === selected}
            >
              {thumb ? (
                <img src={thumb} alt="" />
              ) : isLoading ? (
                <span className="ob-thumb-item__loading" aria-hidden>
                  <LoaderCircle size={22} />
                </span>
              ) : (
                <span className="ob-thumb-item__fallback" aria-hidden />
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
});
