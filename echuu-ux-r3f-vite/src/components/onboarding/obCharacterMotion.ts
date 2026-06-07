/** Step 1 character selection — shared motion tokens (layout unchanged). */

export const OB_EASE_OUT = [0.23, 1, 0.32, 1] as const;

export const obStepRevealContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.05,
    },
  },
} as const;

export const obStepRevealItem = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.34, ease: OB_EASE_OUT },
  },
} as const;

export const obStepRevealItemSoft = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.28, ease: OB_EASE_OUT },
  },
} as const;

export const obCarouselSwitchTransition = {
  duration: 0.32,
  ease: OB_EASE_OUT,
} as const;

export const obThumbSpring = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
};
