import { ArrowRight } from 'lucide-react';
import { OnboardingVrm } from './OnboardingVrm';
import { ob } from '../../data/onboarding';

type StepTopicProps = {
  topic: string;
  onTopic: (value: string) => void;
  onDone: () => void;
};

/** Step 3 直播主题 — Figma 1147:1825；前白色剪影 + 后正面近景。 */
export function StepTopic({ topic, onTopic, onDone }: StepTopicProps) {
  return (
    <div className="ob-step ob-step-topic">
      {/* 后景：正面近景（2D 合成，模糊处理） */}
      <div
        className="ob-topic-closeup"
        style={{ backgroundImage: `url(${ob('s3-char-blur.png')})` }}
        aria-hidden
      />
      {/* 前景：单 VRM 派生的白色全身剪影 */}
      <OnboardingVrm variant="silhouette" className="ob-topic-silhouette" />

      <p className="ob-topic-hint">
        How to get your VRM Model?{' '}
        <a href="https://vrm.dev/en/" target="_blank" rel="noopener noreferrer">Click here!</a>
      </p>
      <p className="ob-topic-heading">
        Set your streamer's <em>voice</em> and <em>character setting</em>
      </p>

      <button type="button" className="ob-profile-pic ob-profile-pic--mint" aria-label="Profile">
        <img src={ob('s2-profile.png')} alt="" />
      </button>

      <div className="ob-topic-bar">
        <span className="ob-topic-text">
          GO Live！Your <em>Streaming Topic</em> is
        </span>
        <span className="ob-topic-field">
          <input
            className="ob-topic-input"
            value={topic}
            maxLength={20}
            placeholder="virtual cat-parenting"
            onChange={(event) => onTopic(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onDone();
            }}
            aria-label="Streaming topic"
          />
          <span className="ob-topic-count">{topic.length}/20</span>
        </span>
        <button type="button" className="ob-topic-send" onClick={onDone} aria-label="Go live">
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
