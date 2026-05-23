import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useTimelineStore } from '../store/useTimelineStore';
import { Timeline } from './Timeline';

describe('Timeline', () => {
  beforeEach(() => {
    useTimelineStore.getState().reset();
  });

  it('renders default tracks and seed clips', () => {
    render(<Timeline />);
    expect(screen.getByTitle('avatar · cory')).toBeInTheDocument();
    expect(screen.getByTitle('camera · camera')).toBeInTheDocument();
    expect(screen.getByText('Running cycle')).toBeInTheDocument();
    expect(screen.getByText('Dolly reveal')).toBeInTheDocument();
  });

  it('renders clips from the timeline store', () => {
    useTimelineStore.getState().addClip({
      trackKind: 'avatar',
      trackId: 'avatar-cory',
      label: 'Running',
      startFrame: 1,
      durationFrames: 30,
      enabled: true,
    });
    render(<Timeline />);
    expect(screen.getByText('Running')).toBeInTheDocument();
  });
});
