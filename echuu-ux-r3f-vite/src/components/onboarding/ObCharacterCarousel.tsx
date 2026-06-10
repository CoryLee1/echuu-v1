import { useEffect, useRef } from 'react';
import { useAnimate, useReducedMotion } from 'motion/react';
import { obCarouselSwitchTransition } from './obCharacterMotion';
import { CAROUSEL_OFFSETS } from './obCarouselConstants';
import type { OnboardingCharacter } from '../../data/onboarding';

type ObCharacterCarouselProps = {
  characters: OnboardingCharacter[];
  selected: number;
  onSelect: (index: number) => void;
};

/** Step1 轮播 UI 层 — 箭头、圆环、点击热区；3D 由 OnboardingAvatarScene 渲染。 */
export const ObCharacterCarousel = function ObCharacterCarousel({
  characters,
  selected,
  onSelect,
}: ObCharacterCarouselProps) {
  const count = characters.length;
  const reducedMotion = useReducedMotion();
  const [stageRef, animateStage] = useAnimate<HTMLDivElement>();
  const [ringRef, animateRing] = useAnimate<HTMLDivElement>();

  useEffect(() => {
    if (reducedMotion) return;
    if (stageRef.current) {
      void animateStage(stageRef.current, { opacity: [0.9, 1] }, obCarouselSwitchTransition);
    }
    if (ringRef.current) {
      void animateRing(ringRef.current, { opacity: [0.76, 1] }, obCarouselSwitchTransition);
    }
  }, [animateRing, animateStage, reducedMotion, selected]);

  return (
    <div className="ob-carousel-stage">
      <div className="ob-carousel-stage__content" ref={stageRef}>
        {CAROUSEL_OFFSETS.map((offset) => {
          const index = (selected + offset + count) % count;
          const character = characters[index];
          return (
            <button
              key={`hit-${offset}-${character.id}`}
              type="button"
              className={`ob-carousel-hit ob-carousel-hit--offset-${offset}`}
              onClick={() => onSelect(index)}
              aria-label={character.name}
              aria-current={offset === 0 ? 'true' : undefined}
            />
          );
        })}

        <div className="ob-carousel-ring-wrap" aria-hidden>
          <div className="ob-carousel-ring" ref={ringRef}>
            <svg className="ob-carousel-ring__svg" viewBox="0 0 300 50" preserveAspectRatio="none">
              <ellipse className="ob-carousel-ring__track" cx="150" cy="25" rx="138" ry="21" />
              <ellipse className="ob-carousel-ring__arc ob-carousel-ring__arc--a" cx="150" cy="25" rx="138" ry="21" />
              <ellipse className="ob-carousel-ring__arc ob-carousel-ring__arc--b" cx="150" cy="25" rx="138" ry="21" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
