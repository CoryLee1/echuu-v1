/** Step 1 character selection — shared motion tokens (layout unchanged). */

export const OB_EASE_OUT = [0.23, 1, 0.32, 1] as const;

export const obStepRevealContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.06,
    },
  },
} as const;

/** 左上区块：标题 / 姓名 / 按钮 — 自左淡入 + 内部 stagger。 */
export const obStepTopChrome = {
  hidden: { opacity: 0, x: -18 },
  show: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.36,
      ease: OB_EASE_OUT,
      staggerChildren: 0.07,
      delayChildren: 0.04,
    },
  },
} as const;

export const obStepTopChromeLine = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: OB_EASE_OUT },
  },
} as const;

export const obStepTopChromeField = {
  hidden: { opacity: 0, y: 10, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.28, ease: OB_EASE_OUT },
  },
} as const;

export const obStepActionEnter = {
  hidden: { opacity: 0, y: 10, scale: 0.96 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.26, ease: OB_EASE_OUT },
  },
} as const;

export const obStepActionsRow = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.02 },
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
