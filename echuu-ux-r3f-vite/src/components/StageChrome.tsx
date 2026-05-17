import type { Stage } from '../data/uxFlow';

type StageChromeProps = {
  stage: Stage;
  stageIndex: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
};

export function StageChrome({ stage, stageIndex, total, onPrev, onNext }: StageChromeProps) {
  return (
    <div className="stage-chrome">
      <div>
        <span className="feature-tag">{stage.feature}</span>
        <h1>{stage.title}</h1>
        <p>{stage.intent}</p>
      </div>
      <div className="chrome-actions">
        <button onClick={onPrev} aria-label="Previous stage">Prev</button>
        <span>{stageIndex + 1} / {total}</span>
        <button onClick={onNext} aria-label="Next stage">Next</button>
      </div>
    </div>
  );
}
