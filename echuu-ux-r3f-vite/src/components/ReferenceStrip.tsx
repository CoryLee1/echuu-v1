import type { RefShot } from '../data/uxFlow';

type ReferenceStripProps = {
  shots: RefShot[];
  activeIndex: number;
  onSelect: (index: number) => void;
  visible: boolean;
};

export function ReferenceStrip({ shots, activeIndex, onSelect, visible }: ReferenceStripProps) {
  if (!visible || shots.length === 0) return null;

  return (
    <aside className="reference-strip" aria-label="Figma reference shots">
      <div className="reference-title">Figma Frames</div>
      <div className="reference-scroll">
        {shots.map((shot, index) => (
          <button
            className={`reference-card ${index === activeIndex ? 'is-active' : ''}`}
            key={shot.src}
            onClick={() => onSelect(index)}
          >
            <img src={shot.src} alt={shot.label} />
            <span>{shot.label}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
