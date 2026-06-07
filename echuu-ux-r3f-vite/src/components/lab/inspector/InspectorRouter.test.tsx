import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSelectionStore } from '../store/useSelectionStore';
import { useSceneObjectStore } from '../store/useSceneObjectStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { useI18nStore } from '../../../hooks/use-i18n';
import { InspectorRouter } from './InspectorRouter';

describe('InspectorRouter', () => {
  beforeEach(() => {
    useSelectionStore.getState().clear();
    useSceneObjectStore.getState().reset();
    useTimelineStore.getState().reset();
    useI18nStore.getState().setLocale('zh');
  });

  it('renders scene panel when nothing is selected', () => {
    render(<InspectorRouter />);
    expect(screen.getByText('灯光')).toBeInTheDocument();
  });

  it('renders actor panel for actor selection', () => {
    useSelectionStore.getState().selectActor('avatar-cory');
    render(<InspectorRouter />);
    expect(screen.getByText('Actor')).toBeInTheDocument();
    expect(screen.getByText('avatar-cory')).toBeInTheDocument();
  });

  it('renders selection properties for scene object selection', () => {
    useSelectionStore.getState().selectSceneObject('object-layer-avatar-cory');
    render(<InspectorRouter />);
    expect(screen.getAllByText('cory').length).toBeGreaterThan(0);
    expect(screen.getAllByText('character').length).toBeGreaterThan(0);
    expect(screen.getByText('Timeline Bindings')).toBeInTheDocument();
  });

  it('renders clip panel for clip selection', () => {
    const clipId = useTimelineStore.getState().addClip({
      trackKind: 'avatar',
      trackId: 'avatar-cory',
      label: 'Run',
      startFrame: 12,
      durationFrames: 30,
      enabled: true,
    });
    useSelectionStore.getState().selectClip(clipId);
    render(<InspectorRouter />);
    expect(screen.getByText('Run')).toBeInTheDocument();
    expect(screen.getByText('Frame 12 - 42')).toBeInTheDocument();
  });

  it('lets selected blendshape clips edit their value', () => {
    const clipId = useTimelineStore.getState().addClip({
      trackKind: 'blendshape',
      trackId: 'blend-aa',
      label: 'aa Keyframe',
      sourceBlendshape: 'aa',
      blendValue: 0.8,
      startFrame: 12,
      durationFrames: 30,
      enabled: true,
    });
    useSelectionStore.getState().selectClip(clipId);

    render(<InspectorRouter />);
    fireEvent.change(screen.getAllByLabelText('Blendshape value')[0], { target: { value: '0.35' } });

    expect(useTimelineStore.getState().clips.find((clip) => clip.id === clipId)?.blendValue).toBe(0.35);
  });
});
