import { useRef, type ChangeEvent, type KeyboardEvent, type WheelEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ChevronLeft, ChevronRight, Upload } from 'lucide-react';
import { type OnboardingCharacter } from '../../data/onboarding';
import { useOnboardingCharacterThumbnails } from '../../hooks/useOnboardingCharacterThumbnails';
import { ObCharacterCarousel } from './ObCharacterCarousel';
import { ObCharacterThumbRail } from './ObCharacterThumbRail';
import {
  obStepRevealContainer,
  obStepRevealItem,
  obStepRevealItemSoft,
  obThumbSpring,
} from './obCharacterMotion';

const STEP_LABELS = ['Character', 'Persona', 'Topic'];

type StepCharacterProps = {
  characters: OnboardingCharacter[];
  selected: number;
  onSelect: (index: number) => void;
  name: string;
  onName: (value: string) => void;
  onUpload: (file: File) => void;
  onNext: () => void;
  stepIndex?: number;
};

/** Step 1 角色选择与上传 — Figma 1147:1681。 */
export function StepCharacter({
  characters,
  selected,
  onSelect,
  name,
  onName,
  onUpload,
  onNext,
  stepIndex = 0,
}: StepCharacterProps) {
  const count = characters.length;
  const shift = (delta: number) => onSelect((selected + delta + count) % count);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { thumbnails, loading } = useOnboardingCharacterThumbnails(characters);
  const reducedMotion = useReducedMotion();
  const motionInitial = reducedMotion ? false : 'hidden';
  const tapScale = reducedMotion ? 1 : 0.96;
  const hoverScale = reducedMotion ? 1 : 1.05;

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) && Math.abs(event.deltaX) > 14) {
      shift(event.deltaX > 0 ? 1 : -1);
    }
  };

  const handleCarouselKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      shift(-1);
      event.preventDefault();
    } else if (event.key === 'ArrowRight') {
      shift(1);
      event.preventDefault();
    }
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onName(file.name.replace(/\.(vrm|glb|gltf)$/i, '').slice(0, 20));
      onUpload(file);
    }
    event.target.value = '';
  };

  return (
    <motion.div
      className="ob-step ob-step-character"
      variants={obStepRevealContainer}
      initial={motionInitial}
      animate="show"
    >
      <motion.header className="ob-header" variants={obStepRevealItem}>
        <h2 className="ob-title">
          Choose your character <em>or</em> upload your own avatar
        </h2>
        <p className="ob-subtitle">
          How to get your VRM Model?{' '}
          <a href="https://vrm.dev/en/" target="_blank" rel="noopener noreferrer">
            Click here!
          </a>
        </p>
      </motion.header>

      <motion.div className="ob-name-field" variants={obStepRevealItem}>
        <span className="ob-name-label">Name</span>
        <input
          className="ob-name-input"
          value={name}
          maxLength={20}
          onChange={(event) => onName(event.target.value)}
          aria-label="Character name"
        />
        <motion.span
          key={selected}
          className="ob-name-count"
          initial={reducedMotion ? false : { opacity: 0.5 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.24 }}
        >
          {name.length}/20
        </motion.span>
      </motion.div>

      <motion.footer className="ob-footer ob-footer--character" variants={obStepRevealItem}>
        <div className="ob-actions">
          <motion.button
            type="button"
            className="ob-btn ob-btn--upload"
            onClick={() => fileInputRef.current?.click()}
            whileHover={reducedMotion ? undefined : { scale: 1.02 }}
            whileTap={reducedMotion ? undefined : { scale: tapScale }}
          >
            <Upload size={14} /> Upload
          </motion.button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".vrm,.glb,.gltf"
            hidden
            onChange={handleFile}
          />
          <motion.button
            type="button"
            className="ob-btn ob-btn--next"
            onClick={onNext}
            whileHover={reducedMotion ? undefined : { scale: 1.02 }}
            whileTap={reducedMotion ? undefined : { scale: tapScale }}
          >
            Next <ArrowRight size={14} />
          </motion.button>
        </div>
      </motion.footer>

      <motion.div
        className="ob-carousel-area"
        role="group"
        aria-label="Character carousel"
        tabIndex={0}
        onWheel={handleWheel}
        onKeyDown={handleCarouselKey}
        variants={obStepRevealItemSoft}
      >
        <motion.button
          type="button"
          className="ob-carousel-arrow ob-carousel-arrow--left"
          onClick={() => shift(-1)}
          aria-label="Previous character"
          whileHover={reducedMotion ? undefined : { scale: hoverScale }}
          whileTap={reducedMotion ? undefined : { scale: tapScale }}
        >
          <ChevronLeft size={30} />
        </motion.button>

        <ObCharacterCarousel characters={characters} selected={selected} onSelect={onSelect} />

        <motion.button
          type="button"
          className="ob-carousel-arrow ob-carousel-arrow--right"
          onClick={() => shift(1)}
          aria-label="Next character"
          whileHover={reducedMotion ? undefined : { scale: hoverScale }}
          whileTap={reducedMotion ? undefined : { scale: tapScale }}
        >
          <ChevronRight size={30} />
        </motion.button>
      </motion.div>

      <ObCharacterThumbRail
        characters={characters}
        selected={selected}
        thumbnails={thumbnails}
        loading={loading}
        onSelect={onSelect}
      />

      <motion.div
        className="ob-progress ob-progress--inline ob-progress--character"
        variants={obStepRevealItemSoft}
        initial={motionInitial}
        animate="show"
      >
        <div className="ob-progress__track">
          {STEP_LABELS.map((label, index) => {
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
    </motion.div>
  );
};
