import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useTimelineStore } from '../store/useTimelineStore';
import { Timeline } from './Timeline';

describe('Timeline', () => {
  beforeEach(() => {
    useTimelineStore.getState().reset();
  });

  it('renders default tracks', () => {
    render(<Timeline />);
    expect(screen.getByText('cory')).toBeInTheDocument();
    expect(screen.getAllByText('camera').length).toBeGreaterThan(0);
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
