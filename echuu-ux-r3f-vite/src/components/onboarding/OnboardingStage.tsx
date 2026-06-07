import { useEffect, useRef, useState } from 'react';
import { StepCharacter } from './StepCharacter';
import { StepPersona } from './StepPersona';
import { StepTopic } from './StepTopic';
import {
  onboardingCharacters,
  onboardingVoices,
  personaTemplates,
  backgroundTemplates,
  ONBOARDING_IDLE_ANIMATION_URL,
} from '../../data/onboarding';

const STEP_LABELS = ['Character', 'Persona', 'Topic'];

/**
 * Onboarding 三步引导编排器 —— Figma 1147:1681 / 1733 / 1825。
 * 背景沿用 App 根级 shared-sky HDR；主角色由单个真实 VRM 渲染。
 */
export function OnboardingStage({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [characters, setCharacters] = useState(onboardingCharacters);
  const [selected, setSelected] = useState(0);
  const [name, setName] = useState(onboardingCharacters[0].name);
  const [voiceId, setVoiceId] = useState(onboardingVoices[0].id);
  const [persona, setPersona] = useState(personaTemplates[0]);
  const [background, setBackground] = useState(backgroundTemplates[0]);
  const [topic, setTopic] = useState('virtual cat-parenting');
  const uploadedUrlsRef = useRef<string[]>([]);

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
      uploadedUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      uploadedUrlsRef.current = [];
    };
  }, []);

  const next = () => setStep((value) => Math.min(value + 1, 2));
  const back = () => setStep((value) => Math.max(value - 1, 0));

  return (
    <section className="screen onboarding-screen">
      {step > 0 ? (
        <>
          <div className="ob-progress">
            {STEP_LABELS.map((label, index) => (
              <span
                key={label}
                className={index === step ? 'is-active' : index < step ? 'is-done' : ''}
              >
                {label}
              </span>
            ))}
          </div>
          <button type="button" className="ob-back" onClick={back}>
            ← Back
          </button>
        </>
      ) : null}

      {step === 0 ? (
        <StepCharacter
          characters={characters}
          selected={selected}
          onSelect={selectCharacter}
          name={name}
          onName={setName}
          onUpload={uploadCharacter}
          onNext={next}
          stepIndex={step}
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
      {step === 2 ? <StepTopic topic={topic} onTopic={setTopic} onDone={onDone} /> : null}
    </section>
  );
}
