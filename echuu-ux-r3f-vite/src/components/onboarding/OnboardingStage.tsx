import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { useReducedMotion } from 'motion/react';
import { StepCharacter } from './StepCharacter';
import { StepPersona } from './StepPersona';
import { StepTopic } from './StepTopic';
import { ObProgressTrack } from './ObProgressTrack';
import { OnboardingAvatarScene, type OnboardingScenePhase } from './OnboardingAvatarScene';
import {
  onboardingCharacters,
  onboardingVoices,
  personaTemplates,
  backgroundTemplates,
  ONBOARDING_IDLE_ANIMATION_URL,
} from '../../data/onboarding';

gsap.registerPlugin(useGSAP);

export type OnboardingDonePayload = {
  model: string;
  name: string;
  persona: string;
  topic: string;
};

/**
 * Onboarding 三步引导编排器 —— Figma 1147:1681 / 1733 / 1825。
 * Step1/2/3 共用 OnboardingAvatarScene 外层 Canvas；过渡播放 step2.fbx。
 */
export function OnboardingStage({ onDone }: { onDone: (payload: OnboardingDonePayload) => void }) {
  const stageRef = useRef<HTMLElement>(null);
  const previousStepRef = useRef(0);
  const [step, setStep] = useState(0);
  const [scenePhase, setScenePhase] = useState<OnboardingScenePhase>('carousel');
  const [isStepTransitioning, setIsStepTransitioning] = useState(false);
  const [characters, setCharacters] = useState(onboardingCharacters);
  const [selected, setSelected] = useState(0);
  const [name, setName] = useState(onboardingCharacters[0].name);
  const [voiceId, setVoiceId] = useState(onboardingVoices[0].id);
  const [persona, setPersona] = useState(personaTemplates[0]);
  const [background, setBackground] = useState(backgroundTemplates[0]);
  const [topic, setTopic] = useState('virtual cat-parenting');
  const uploadedUrlsRef = useRef<string[]>([]);
  const preservedUploadedUrlsRef = useRef<Set<string>>(new Set());
  const reducedMotion = useReducedMotion();

  const selectCharacter = (index: number) => {
    setSelected(index);
    setName(characters[index]?.name ?? '');
  };

  const uploadCharacter = (file: File) => {
    const url = URL.createObjectURL(file);
    uploadedUrlsRef.current.push(url);
    const displayName = file.name.replace(/\.(vrm|glb|gltf)$/i, '').slice(0, 20) || 'My Avatar';
    const character = {
      id: `uploaded-${Date.now()}`,
      name: displayName,
      vrmUrl: url,
      animationUrl: ONBOARDING_IDLE_ANIMATION_URL,
      previewTime: 0,
      portrait: onboardingCharacters[0]?.portrait ?? '',
    };
    const nextIndex = characters.length;
    setCharacters((current) => [...current, character]);
    setSelected(nextIndex);
    setName(displayName);
  };

  useEffect(() => {
    return () => {
      uploadedUrlsRef.current.forEach((url) => {
        if (!preservedUploadedUrlsRef.current.has(url)) URL.revokeObjectURL(url);
      });
      uploadedUrlsRef.current = [];
    };
  }, []);

  const onGuidanceComplete = useCallback(() => {
    setIsStepTransitioning(false);
    setStep(1);
    setScenePhase('portrait');
  }, []);

  const handleStep0Next = () => {
    if (isStepTransitioning) return;
    if (reducedMotion) {
      setStep(1);
      setScenePhase('portrait');
      return;
    }
    setIsStepTransitioning(true);
    setScenePhase('guidance');
  };

  const next = () => {
    setScenePhase(reducedMotion ? 'topic' : 'topicTransition');
    setStep((value) => Math.min(value + 1, 2));
  };

  const done = useCallback(() => {
    const character = characters[selected] ?? characters[0];
    if (character?.vrmUrl?.startsWith('blob:')) {
      preservedUploadedUrlsRef.current.add(character.vrmUrl);
    }
    onDone({
      model: character?.vrmUrl ?? '',
      name,
      persona,
      topic,
    });
  }, [characters, name, onDone, persona, selected, topic]);

  const back = () => {
    setStep((value) => {
      const nextStep = Math.max(value - 1, 0);
      if (value === 2) setScenePhase('portrait');
      if (value === 1) setScenePhase('carousel');
      return nextStep;
    });
  };

  const selectStep = useCallback(
    (targetStep: number) => {
      if (isStepTransitioning) return;
      const nextStep = Math.max(0, Math.min(targetStep, 2));
      setStep(nextStep);
      if (nextStep === 0) {
        setScenePhase('carousel');
      } else if (nextStep === 1) {
        setScenePhase('portrait');
      } else {
        setScenePhase('topic');
      }
    },
    [isStepTransitioning],
  );

  useGSAP(
    () => {
      if (reducedMotion) {
        previousStepRef.current = step;
        return;
      }
      const direction = step >= previousStepRef.current ? 1 : -1;
      const q = gsap.utils.selector(stageRef);
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      tl.fromTo(
        q('.ob-step'),
        { autoAlpha: 0, y: 22 * direction, scale: 0.988 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.62, clearProps: 'transform,opacity,visibility' },
      );

      if (step === 1) {
        tl.fromTo(
          q('.ob-persona-title, .ob-persona-name, .ob-profile-pic, .ob-cloud, .ob-testchat, .ob-next-pill'),
          { autoAlpha: 0, y: 18, scale: 0.975 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.58, stagger: 0.055, clearProps: 'transform,opacity,visibility' },
          '<0.1',
        );
      }

      if (step === 2) {
        tl.fromTo(
          q('.ob-profile-pic, .ob-topic-bar'),
          { autoAlpha: 0, y: 16, scale: 0.98 },
          { autoAlpha: 1, y: 0, scale: 1, duration: 0.56, stagger: 0.08, clearProps: 'transform,opacity,visibility' },
          '<0.08',
        );
      }

      previousStepRef.current = step;
      return () => tl.kill();
    },
    { scope: stageRef, dependencies: [step, reducedMotion] },
  );

  const showSharedAvatar = step <= 2;

  return (
    <section ref={stageRef} className={`screen onboarding-screen onboarding-screen--step-${step + 1}`}>
      {showSharedAvatar ? (
        <OnboardingAvatarScene
          phase={scenePhase}
          characters={characters}
          selected={selected}
          enableSlotPulse={!reducedMotion && scenePhase === 'carousel'}
          onGuidanceComplete={onGuidanceComplete}
        />
      ) : null}

      <ObProgressTrack stepIndex={step} onStepSelect={selectStep} />

      {step > 0 ? (
        <button type="button" className="ob-back" onClick={back}>
          ← Back
        </button>
      ) : null}

      {step === 0 ? (
        <StepCharacter
          characters={characters}
          selected={selected}
          onSelect={selectCharacter}
          name={name}
          onName={setName}
          onUpload={uploadCharacter}
          onNext={handleStep0Next}
          transitioning={isStepTransitioning}
        />
      ) : null}
      {step === 1 ? (
        <StepPersona
          name={name}
          voiceId={voiceId}
          onVoice={setVoiceId}
          persona={persona}
          onPersona={setPersona}
          background={background}
          onBackground={setBackground}
          onNext={next}
        />
      ) : null}
      {step === 2 ? (
        <StepTopic
          topic={topic}
          portrait={characters[selected]?.portrait}
          onTopic={setTopic}
          onDone={done}
        />
      ) : null}
    </section>
  );
}
