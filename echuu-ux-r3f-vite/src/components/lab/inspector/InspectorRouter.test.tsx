import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { InspectorRouter } from './InspectorRouter';

describe('InspectorRouter', () => {
  beforeEach(() => {
    useSelectionStore.getState().clear();
    useTimelineStore.getState().reset();
  });

  it('renders scene panel when nothing is selected', () => {
    render(<InspectorRouter />);
    expect(screen.getByText('Scene')).toBeInTheDocument();
  });

  it('renders actor panel for actor selection', () => {
    useSelectionStore.getState().selectActor('avatar-cory');
    render(<InspectorRouter />);
    expect(screen.getByText('Actor')).toBeInTheDocument();
    expect(screen.getByText('Track: avatar-cory')).toBeInTheDocument();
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
});
