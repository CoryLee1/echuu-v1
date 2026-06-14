import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Mic, Pencil, Play, Sparkles, Upload, WandSparkles } from 'lucide-react';
import {
  layoutNextLineRange,
  materializeLineRange,
  prepareWithSegments,
  type LayoutCursor,
} from '@chenglou/pretext';
import {
  ob,
  onboardingVoices,
  personaTemplates,
  personaContinuations,
  backgroundTemplates,
  backgroundContinuations,
} from '../../data/onboarding';

type WrappedTextShape = 'persona' | 'background';

function getWrappedTextSlot(shape: WrappedTextShape, y: number, width: number, height: number, lineHeight: number) {
  const rowCenterY = y + lineHeight * 0.55;
  const centerY = shape === 'background' ? height * 0.44 : height * 0.42;
  const radiusY = shape === 'background' ? height * 0.72 : height * 0.76;
  const normalizedY = (rowCenterY - centerY) / radiusY;
  const ellipseScale = Math.sqrt(Math.max(0, 1 - normalizedY * normalizedY));

  const baseInset = shape === 'background' ? width * 0.03 : width * 0.02;
  const maxHalfWidth = width * (shape === 'background' ? 0.48 : 0.5);
  let slotWidth = maxHalfWidth * 2 * ellipseScale - baseInset * 2;
  let x = width * 0.5 - slotWidth * 0.5;

  if (shape === 'persona' && y < lineHeight * 1.25) {
    x += width * 0.04;
    slotWidth -= width * 0.08;
  }

  if (shape === 'background' && y < lineHeight * 0.75) {
    x += width * 0.05;
    slotWidth -= width * 0.1;
  }

  return {
    x: Math.max(0, x),
    width: Math.max(24, Math.min(width, slotWidth)),
  };
}

function ShapeWrappedText({ value, shape }: { value: string; shape: WrappedTextShape }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const lineHeight = 19.5;
  const font = '13px "MHTIROGLA", "MuseoModerno", sans-serif';

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const update = () => {
      const rect = node.getBoundingClientRect();
      setBox({ width: rect.width, height: rect.height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const lines = useMemo(() => {
    if (box.width <= 0 || box.height <= 0 || !value.trim()) return [];
    const prepared = prepareWithSegments(value, font);
    const nextLines: Array<{ text: string; x: number; y: number; width: number }> = [];
    let cursor: LayoutCursor = { segmentIndex: 0, graphemeIndex: 0 };
    let y = 0;

    while (y + lineHeight <= box.height + 0.5) {
      const slot = getWrappedTextSlot(shape, y, box.width, box.height, lineHeight);
      const range = layoutNextLineRange(prepared, cursor, slot.width);
      if (range === null) break;
      const line = materializeLineRange(prepared, range);
      nextLines.push({
        text: line.text,
        x: slot.x,
        y,
        width: slot.width,
      });
      cursor = range.end;
      y += lineHeight;
    }

    return nextLines;
  }, [box.height, box.width, shape, value]);

  return (
    <div ref={rootRef} className={`ob-cloud-text-wrap ob-cloud-text-wrap--${shape}`} aria-label={value} title={value}>
      {lines.map((line, index) => (
        <span
          key={`${index}-${line.text}`}
          className="ob-cloud-text-line"
          style={{
            left: line.x,
            top: line.y,
            width: line.width,
            lineHeight: `${lineHeight}px`,
          }}
        >
          {line.text}
        </span>
      ))}
    </div>
  );
}

/** 声音预览面板：列表格式，每行可点击切换 + 试听（mock，无真实音频）。 */
function VoicePanel({ voiceId, onVoice }: { voiceId: string; onVoice: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const current = onboardingVoices.find((voice) => voice.id === voiceId) ?? onboardingVoices[0];

  const preview = (id: string) => {
    setPlaying(id);
    window.setTimeout(() => setPlaying((value) => (value === id ? null : value)), 1500);
  };

  return (
    <section className="ob-cloud-field">
      <header className="ob-cloud-field__head">
        <h4>Voice</h4>
        <button type="button" className="ob-icon-btn" onClick={() => setOpen((value) => !value)} aria-label="Edit voice">
          <Pencil size={13} />
        </button>
      </header>

      <div className="ob-voice-current">
        <button
          type="button"
          className="ob-voice-current__main"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label={`Voice ${current.label}, toggle list`}
        >
          <span className={`ob-voice-wave ${playing === current.id ? 'is-playing' : ''}`} aria-hidden>
            {Array.from({ length: 22 }).map((_, index) => (
              <i key={index} style={{ ['--i' as string]: String(index) }} />
            ))}
          </span>
          <span className="ob-voice-name">{current.label}</span>
        </button>
        <button
          type="button"
          className="ob-voice-play"
          onClick={() => preview(current.id)}
          aria-label={`Preview ${current.label}`}
        >
          <Play size={11} />
        </button>
        <button type="button" className="ob-voice-upload" aria-label="Upload custom voice">
          <Upload size={11} />
        </button>
      </div>

      {open ? (
        <ul className="ob-voice-list">
          {onboardingVoices.map((voice) => (
            <li key={voice.id} className={voice.id === voiceId ? 'is-active' : ''}>
              <button
                type="button"
                className="ob-voice-row"
                onClick={() => {
                  onVoice(voice.id);
                  preview(voice.id);
                }}
              >
                <span className="ob-voice-row__name">{voice.label}</span>
                <span className="ob-voice-row__accent">{voice.accent}</span>
              </button>
              <button
                type="button"
                className={`ob-voice-row__play ${playing === voice.id ? 'is-playing' : ''}`}
                onClick={() => preview(voice.id)}
                aria-label={`Preview ${voice.label}`}
              >
                <Play size={11} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** Persona / Background 字段：默认展示，点击 🖊 进入编辑，提供 AI 续写 + 模版选择。 */
function EditableField({
  label,
  value,
  onChange,
  templates,
  continuations,
  shape,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  templates: string[];
  continuations: string[];
  shape: WrappedTextShape;
}) {
  const [editing, setEditing] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) textareaRef.current?.focus();
  }, [editing]);

  const aiContinue = () => {
    const snippet = continuations[Math.floor(Math.random() * continuations.length)];
    onChange(`${value}${snippet}`.slice(0, 600));
  };

  return (
    <section className="ob-cloud-field">
      <header className="ob-cloud-field__head">
        <h4>{label}</h4>
        <button
          type="button"
          className="ob-icon-btn"
          onClick={() => setEditing((value) => !value)}
          aria-label={`Edit ${label}`}
        >
          <Pencil size={13} />
        </button>
      </header>

      {editing ? (
        <textarea
          ref={textareaRef}
          className="ob-cloud-textarea"
          value={value}
          rows={3}
          maxLength={600}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <ShapeWrappedText value={value} shape={shape} />
      )}

      {editing ? (
        <div className="ob-cloud-actions">
          <button type="button" className="ob-mini-btn" onClick={aiContinue}>
            <Sparkles size={12} /> AI 续写
          </button>
          <div className="ob-template-wrap">
            <button
              type="button"
              className="ob-mini-btn"
              onClick={() => setTemplatesOpen((value) => !value)}
            >
              <WandSparkles size={12} /> 模版
              <ChevronDown size={11} />
            </button>
            {templatesOpen ? (
              <ul className="ob-template-list">
                {templates.map((template) => (
                  <li key={template}>
                    <button
                      type="button"
                      onClick={() => {
                        onChange(template);
                        setTemplatesOpen(false);
                      }}
                    >
                      {template}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

type StepPersonaProps = {
  name: string;
  voiceId: string;
  onVoice: (id: string) => void;
  persona: string;
  onPersona: (value: string) => void;
  background: string;
  onBackground: (value: string) => void;
  onNext: () => void;
};

/** Step 2 角色设定 — Figma 1147:1733。 */
export function StepPersona({
  name,
  voiceId,
  onVoice,
  persona,
  onPersona,
  background,
  onBackground,
  onNext,
}: StepPersonaProps) {
  return (
    <div className="ob-step ob-step-persona">
      <div className="ob-persona-title">
        <div className="ob-cloud-shape ob-cloud-shape--title" aria-hidden />
        <p className="ob-persona-title__text">
          Set your streamer's <em>voice</em> and <em>character setting</em>
        </p>
      </div>

      <h2 className="ob-persona-name">
        <span>{name}</span>
        <button type="button" className="ob-icon-btn" aria-label="Preview character">
          <Play size={15} />
        </button>
        <button type="button" className="ob-icon-btn" aria-label="Edit name">
          <Pencil size={15} />
        </button>
      </h2>

      <button type="button" className="ob-profile-pic" aria-label="Profile">
        <img src={ob('s2-profile.png')} alt="" />
      </button>

      {/* Voice + PERSONA 同处一朵 union 云 */}
      <div className="ob-cloud ob-cloud--primary">
        <div className="ob-cloud-shape ob-cloud-shape--union" aria-hidden />
        <div className="ob-cloud__body">
          <VoicePanel voiceId={voiceId} onVoice={onVoice} />
          <EditableField
            label="PERSONA"
            value={persona}
            onChange={onPersona}
            templates={personaTemplates}
            continuations={personaContinuations}
            shape="persona"
          />
        </div>
      </div>

      {/* Background 单独一朵云 */}
      <div className="ob-cloud ob-cloud--background">
        <div className="ob-cloud-shape ob-cloud-shape--ellipse" aria-hidden />
        <div className="ob-cloud__body">
          <EditableField
            label="Background"
            value={background}
            onChange={onBackground}
            templates={backgroundTemplates}
            continuations={backgroundContinuations}
            shape="background"
          />
        </div>
      </div>

      <div className="ob-testchat">
        <input readOnly placeholder="Chat with your streamer..." aria-label="Test chat" />
        <button type="button" aria-label="Voice message">
          <Mic size={14} />
        </button>
      </div>

      <button type="button" className="ob-next-pill" onClick={onNext}>
        Next
      </button>
    </div>
  );
}
