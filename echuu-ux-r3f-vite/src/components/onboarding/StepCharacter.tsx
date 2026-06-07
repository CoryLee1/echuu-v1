import { useRef, type ChangeEvent, type KeyboardEvent, type WheelEvent } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Upload } from 'lucide-react';
import { type OnboardingCharacter } from '../../data/onboarding';
import { useOnboardingCharacterThumbnails } from '../../hooks/useOnboardingCharacterThumbnails';
import { ObCharacterCarousel } from './ObCharacterCarousel';
import { ObCharacterThumbRail } from './ObCharacterThumbRail';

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
    <div className="ob-step ob-step-character">
      <header className="ob-header">
        <h2 className="ob-title">
          Choose your character <em>or</em> upload your own avatar
        </h2>
        <p className="ob-subtitle">
          How to get your VRM Model?{' '}
          <a href="https://vrm.dev/en/" target="_blank" rel="noopener noreferrer">
            Click here!
          </a>
        </p>
      </header>

      <div className="ob-name-field">
        <span className="ob-name-label">Name</span>
        <input
          className="ob-name-input"
          value={name}
          maxLength={20}
          onChange={(event) => onName(event.target.value)}
          aria-label="Character name"
        />
        <span className="ob-name-count">{name.length}/20</span>
      </div>

      <div
        className="ob-carousel-area"
        role="group"
        aria-label="Character carousel"
        tabIndex={0}
        onWheel={handleWheel}
        onKeyDown={handleCarouselKey}
      >
        <button
          type="button"
          className="ob-carousel-arrow ob-carousel-arrow--left"
          onClick={() => shift(-1)}
          aria-label="Previous character"
        >
          <ChevronLeft size={30} />
        </button>

        <ObCharacterCarousel characters={characters} selected={selected} onSelect={onSelect} />

        <button
          type="button"
          className="ob-carousel-arrow ob-carousel-arrow--right"
          onClick={() => shift(1)}
          aria-label="Next character"
        >
          <ChevronRight size={30} />
        </button>
      </div>

      <ObCharacterThumbRail
        characters={characters}
        selected={selected}
        thumbnails={thumbnails}
        loading={loading}
        onSelect={onSelect}
      />

      <div className="ob-footer">
        <div className="ob-progress ob-progress--inline">
          {STEP_LABELS.map((label, index) => (
            <span
              key={label}
              className={index === stepIndex ? 'is-active' : index < stepIndex ? 'is-done' : ''}
            >
              {label}
            </span>
          ))}
        </div>
        <div className="ob-actions">
          <button type="button" className="ob-btn ob-btn--upload" onClick={() => fileInputRef.current?.click()}>
            <Upload size={13} /> Upload
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".vrm,.glb,.gltf"
            hidden
            onChange={handleFile}
          />
          <button type="button" className="ob-btn ob-btn--next" onClick={onNext}>
            Next <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};
