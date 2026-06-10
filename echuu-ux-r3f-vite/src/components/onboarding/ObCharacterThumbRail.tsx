import { LoaderCircle } from 'lucide-react';
import { memo, useEffect, useRef } from 'react';
import { motion, useReducedMotion, type Variant } from 'motion/react';
import type { OnboardingCharacter } from '../../data/onboarding';
import { obStepRevealItemSoft, obThumbSpring } from './obCharacterMotion';

type ObCharacterThumbRailProps = {
  characters: OnboardingCharacter[];
  selected: number;
  thumbnails: Record<string, string>;
  loading: Record<string, boolean>;
  onSelect: (index: number) => void;
};

const thumbGridVariants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.045, delayChildren: 0.08 },
  },
} as const;

const thumbItemVariants = {
  hidden: { opacity: 0, scale: 0.9 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.26 } },
} as const satisfies Record<string, Variant>;

/** Step 1 右侧缩略图栏 — 复用 Oshi Stage 自动生成的 VRM 头像预览。 */
export const ObCharacterThumbRail = memo(function ObCharacterThumbRail({
  characters,
  selected,
  thumbnails,
  loading,
  onSelect,
}: ObCharacterThumbRailProps) {
  const reducedMotion = useReducedMotion();
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      block: 'center',
      inline: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [reducedMotion, selected]);

  return (
    <motion.aside className="ob-thumb-rail" variants={obStepRevealItemSoft}>
      <div className="ob-thumb-watch-viewport" aria-label="Character previews">
        <motion.div
          className="ob-thumb-grid"
          variants={reducedMotion ? undefined : thumbGridVariants}
          initial={reducedMotion ? false : 'hidden'}
          animate="show"
        >
          {characters.map((character, index) => {
            const thumb = thumbnails[character.id];
            const isLoading = loading[character.id];
            const isActive = index === selected;
            const distance = Math.min(Math.abs(index - selected), 4);
            const visualScale = isActive ? 1.16 : distance === 1 ? 1.02 : distance === 2 ? 0.9 : 0.78;
            const visualOpacity = isActive ? 1 : distance === 1 ? 0.86 : distance === 2 ? 0.68 : 0.5;
            return (
              <motion.button
                key={character.id}
                ref={isActive ? activeRef : undefined}
                type="button"
                layout={!reducedMotion}
                variants={reducedMotion ? undefined : thumbItemVariants}
                className={`ob-thumb-item ${isActive ? 'ob-thumb-item--active' : ''}`}
                onClick={() => onSelect(index)}
                aria-label={character.name}
                aria-pressed={isActive}
                whileHover={reducedMotion ? undefined : { scale: isActive ? 1.18 : 1.08, opacity: 1 }}
                whileTap={reducedMotion ? undefined : { scale: 0.95 }}
                animate={reducedMotion ? undefined : { scale: visualScale, opacity: visualOpacity }}
                transition={obThumbSpring}
              >
                {thumb ? (
                  <motion.img
                    src={thumb}
                    alt=""
                    animate={reducedMotion ? undefined : { opacity: isActive ? 1 : 0.84 }}
                    transition={{ duration: 0.22 }}
                  />
                ) : isLoading ? (
                  <span className="ob-thumb-item__loading" aria-hidden>
                    <LoaderCircle size={22} />
                  </span>
                ) : (
                  <span className="ob-thumb-item__fallback" aria-hidden />
                )}
              </motion.button>
            );
          })}
        </motion.div>
      </div>
    </motion.aside>
  );
});
