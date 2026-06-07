import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSceneLayerStore } from '../store/useSceneLayerStore';
import { useSceneObjectStore } from '../store/useSceneObjectStore';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { Timeline } from './Timeline';

describe('Timeline', () => {
  beforeEach(() => {
    useTimelineStore.getState().reset();
    useSceneLayerStore.getState().reset();
    useSceneObjectStore.getState().reset();
    useSelectionStore.getState().clear();
  });

  it('renders default tracks and seed clips', () => {
    render(<Timeline />);
    expect(screen.getByTitle('Actor · cory')).toBeInTheDocument();
    expect(screen.getByTitle('avatar · Motion')).toBeInTheDocument();
    expect(screen.getByTitle('blendshape · Blendshape')).toBeInTheDocument();
    expect(screen.getByTitle('camera · camera')).toBeInTheDocument();
    expect(screen.getByText('Running cycle')).toBeInTheDocument();
    expect(screen.getByText('Dolly reveal')).toBeInTheDocument();
  });

  it('collapses actor child tracks from the timeline', () => {
    render(<Timeline />);
    fireEvent.click(screen.getByTitle('Collapse actor'));

    expect(screen.queryByTitle('avatar · Motion')).not.toBeInTheDocument();
    expect(screen.getByTitle('camera · camera')).toBeInTheDocument();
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

  it('drops a blendshape asset onto an existing blendshape track', () => {
    const trackId = useTimelineStore.getState().addBlendshapeTrack({ label: 'Mouth' });
    render(<Timeline />);
    const body = document.querySelector(`[data-timeline-track-body="true"][data-timeline-track-id="${trackId}"]`);
    expect(body).toBeInTheDocument();

    const payload = JSON.stringify({ kind: 'blendshape', id: 'aa' });
    fireEvent.drop(body!, {
      clientX: 20,
      dataTransfer: {
        types: ['application/x-echuu-asset', 'application/x-echuu-asset-kind+blendshape'],
        getData: (type: string) => (type === 'application/x-echuu-asset' || type === 'text/plain' ? payload : ''),
        dropEffect: 'copy',
      },
    });

    expect(useTimelineStore.getState().clips.some((clip) => (
      clip.trackId === trackId && clip.trackKind === 'blendshape' && clip.sourceBlendshape === 'aa'
    ))).toBe(true);
  });

  it('creates the right track when a compatible asset is dropped on the wrong row', () => {
    render(<Timeline />);
    const body = document.querySelector('[data-timeline-track-body="true"][data-timeline-track-id="avatar-cory"]');
    expect(body).toBeInTheDocument();

    const payload = JSON.stringify({
      kind: 'text-preset',
      id: 'caption',
      label: '字幕条',
      text: { content: 'Hello timeline' },
    });
    fireEvent.drop(body!, {
      clientX: 20,
      dataTransfer: {
        types: ['application/x-echuu-asset', 'application/x-echuu-asset-kind+text-preset'],
        getData: (type: string) => (type === 'application/x-echuu-asset' || type === 'text/plain' ? payload : ''),
        dropEffect: 'copy',
      },
    });

    const overlayTrack = useTimelineStore.getState().tracks.find((track) => track.kind === 'overlay');
    expect(overlayTrack).toBeTruthy();
    expect(useTimelineStore.getState().clips.some((clip) => (
      clip.trackId === overlayTrack?.id && clip.trackKind === 'overlay' && clip.label === '字幕条'
    ))).toBe(true);
  });

  it('deletes a track from its header', () => {
    const trackId = useTimelineStore.getState().addAudioTrack({ label: 'SFX' });
    render(<Timeline />);

    fireEvent.click(screen.getByLabelText('Delete SFX track'));

    expect(useTimelineStore.getState().tracks.find((track) => track.id === trackId)).toBeUndefined();
  });

  it('exposes working lock and visibility controls for each track', () => {
    render(<Timeline />);

    fireEvent.click(screen.getByLabelText('Lock Motion track'));
    fireEvent.click(screen.getByLabelText('Hide Motion track'));
    fireEvent.click(screen.getByLabelText('Mute audio track'));

    expect(useTimelineStore.getState().tracks.find((track) => track.id === 'avatar-cory')).toMatchObject({
      locked: true,
      muted: true,
    });
    expect(useTimelineStore.getState().tracks.find((track) => track.id === 'audio-main')).toMatchObject({
      muted: true,
    });
    expect(screen.getByLabelText('Unlock Motion track')).toBeInTheDocument();
    expect(screen.getByLabelText('Show Motion track')).toBeInTheDocument();
    expect(screen.getByLabelText('Unmute audio track')).toBeInTheDocument();
  });

  it('selects the bound scene object from a track header', () => {
    render(<Timeline />);

    fireEvent.click(screen.getByTitle('avatar · Motion'));

    expect(useSelectionStore.getState().selection).toEqual({
      kind: 'scene-object',
      objectId: 'object-layer-avatar-cory',
    });
  });

  it('splits a clip by clicking it while the scissor tool is active', () => {
    render(<Timeline splitToolActive />);
    const body = document.querySelector('[data-timeline-track-body="true"][data-timeline-track-id="avatar-cory"]');
    expect(body).toBeInTheDocument();
    body!.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 121,
      bottom: 40,
      width: 121,
      height: 40,
      toJSON: () => undefined,
    });

    fireEvent.click(screen.getByText('Running cycle'), { clientX: 60 });

    expect(useTimelineStore.getState().clips.filter((clip) => clip.trackId === 'avatar-cory')).toHaveLength(2);
  });

  it('deletes an actor group with its child tracks and clips', () => {
    render(<Timeline />);

    fireEvent.click(screen.getByLabelText('Delete cory actor'));

    expect(useTimelineStore.getState().actors.find((actor) => actor.id === 'actor-cory')).toBeUndefined();
    expect(useTimelineStore.getState().tracks.some((track) => track.actorId === 'actor-cory')).toBe(false);
    expect(useTimelineStore.getState().clips.some((clip) => clip.trackId === 'avatar-cory')).toBe(false);
    expect(useSceneLayerStore.getState().layers.some((layer) => layer.trackId === 'avatar-cory')).toBe(false);
  });
});
