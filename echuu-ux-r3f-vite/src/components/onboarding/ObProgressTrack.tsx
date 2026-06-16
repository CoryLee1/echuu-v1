import { motion, useReducedMotion } from 'motion/react';
import { obStepRevealItemSoft, obThumbSpring } from './obCharacterMotion';

export const ONBOARDING_STEP_LABELS = ['Character', 'Persona', 'Topic'] as const;

type ObProgressTrackProps = {
  stepIndex: number;
  onStepSelect: (index: number) => void;
};

/** 三步 onboarding 共用底部进度 pill（Character / Persona / Topic）。 */
export function ObProgressTrack({ stepIndex, onStepSelect }: ObProgressTrackProps) {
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
            <motion.button
              key={label}
              type="button"
              layout={!reducedMotion}
              className={isActive ? 'is-active' : isDone ? 'is-done' : ''}
              onClick={() => onStepSelect(index)}
              aria-current={isActive ? 'step' : undefined}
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
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
