import { ArrowRight } from 'lucide-react';
import { ob } from '../../data/onboarding';

const TOPIC_MAX_LENGTH = 24;

type StepTopicProps = {
  topic: string;
  portrait?: string;
  onTopic: (value: string) => void;
  onDone: () => void;
};

/** Step 3 直播主题 — Figma 1147:1825；角色由共享 R3F 舞台继续驱动。 */
export function StepTopic({ topic, portrait, onTopic, onDone }: StepTopicProps) {
  return (
    <div className="ob-step ob-step-topic">
      <p className="ob-topic-hint">
        How to get your VRM Model?{' '}
        <a href="https://vrm.dev/en/" target="_blank" rel="noopener noreferrer">Click here!</a>
      </p>
      <p className="ob-topic-heading">
        Set your streamer's <em>voice</em> and <em>character setting</em>
      </p>

      <button type="button" className="ob-profile-pic ob-profile-pic--mint" aria-label="Profile">
        <img src={portrait || ob('s2-profile.png')} alt="" />
      </button>

      <div className="ob-topic-bar">
        <span className="ob-topic-text">
          GO Live！Your <em>Streaming Topic</em> is
        </span>
        <span className="ob-topic-field">
          <input
            className="ob-topic-input"
            value={topic}
            maxLength={TOPIC_MAX_LENGTH}
            placeholder="virtual cat-parenting"
            onChange={(event) => onTopic(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onDone();
            }}
            aria-label="Streaming topic"
          />
          <span className="ob-topic-count">{topic.length}/{TOPIC_MAX_LENGTH}</span>
        </span>
        <button type="button" className="ob-topic-send" onClick={onDone} aria-label="Go live">
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  );
}
