import { motion, useReducedMotion } from 'motion/react';
import { obStepRevealItemSoft, obThumbSpring } from './obCharacterMotion';

export const ONBOARDING_STEP_LABELS = ['Character', 'Persona', 'Topic'] as const;

type ObProgressTrackProps = {
  stepIndex: number;
};

/** 三步 onboarding 共用底部进度 pill（Character / Persona / Topic）。 */
export function ObProgressTrack({ stepIndex }: ObProgressTrackProps) {
  const reducedMotion = useReducedMotion();
  const motionInitial = reducedMotion ? false : 'hidden';

  return (
    <motion.div
      className="ob-progress ob-progress--inline ob-progress--onboarding"
      variants={obStepRevealItemSoft}
      initial={motionInitial}
      animate="show"
      aria-label="Onboarding progress"
      role="navigation"
    >
      <div className="ob-progress__track">
        {ONBOARDING_STEP_LABELS.map((label, index) => {
          const isActive = index === stepIndex;
          const isDone = index < stepIndex;
          return (
            <motion.span
              key={label}
              layout={!reducedMotion}
              className={isActive ? 'is-active' : isDone ? 'is-done' : ''}
              transition={obThumbSpring}
              animate={
                reducedMotion
                  ? undefined
                  : isActive
                    ? { scale: 1.04, opacity: 1 }
                    : { scale: 1, opacity: isDone ? 0.92 : 0.72 }
              }
            >
              {label}
            </motion.span>
          );
        })}
      </div>
    </motion.div>
  );
}
