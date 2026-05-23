import { useEffect, useRef } from 'react';
import { useTimelineStore } from '../store/useTimelineStore';
import {
  labClipsEqual,
  mergeVrmClipsFromLab,
  type VrmTimelineClip,
  vrmClipsToLab,
} from './timelineBridgeSync';

export type LabTimelineBridgeProps = {
  currentFrame: number;
  setCurrentFrame: (frame: number) => void;
  playing: boolean;
  setPlaying: (playing: boolean) => void;
  loop: boolean;
  setLoop: (loop: boolean) => void;
  timeScale: number;
  setTimeScale: (scale: number) => void;
  fps: number;
  timelineClips: VrmTimelineClip[];
  setTimelineClips: React.Dispatch<React.SetStateAction<VrmTimelineClip[]>>;
};

type SyncSource = 'vrm' | 'lab' | null;

export function useLabTimelineBridge(props: LabTimelineBridgeProps) {
  const {
    currentFrame,
    setCurrentFrame,
    playing,
    setPlaying,
    loop,
    setLoop,
    timeScale,
    setTimeScale,
    fps,
    timelineClips,
    setTimelineClips,
  } = props;

  const syncSource = useRef<SyncSource>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    const store = useTimelineStore.getState();
    if (store.currentFrame !== currentFrame) store.setCurrentFrame(currentFrame);
  }, [currentFrame]);

  useEffect(() => {
    const store = useTimelineStore.getState();
    if (store.playing !== playing) store.setPlaying(playing);
  }, [playing]);

  useEffect(() => {
    const store = useTimelineStore.getState();
    if (store.loop !== loop) store.setLoop(loop);
  }, [loop]);

  useEffect(() => {
    const store = useTimelineStore.getState();
    if (store.timeScale !== timeScale) store.setTimeScale(timeScale);
  }, [timeScale]);

  useEffect(() => {
    useTimelineStore.setState({ fps });
  }, [fps]);

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;

    const store = useTimelineStore.getState();
    const vrmLabClips = vrmClipsToLab(timelineClips, store.tracks);

    if (store.clips.length === 0 && vrmLabClips.length > 0) {
      syncSource.current = 'vrm';
      useTimelineStore.setState({ clips: vrmLabClips });
      queueMicrotask(() => { syncSource.current = null; });
      return;
    }

    if (store.clips.length > 0 && vrmLabClips.length === 0) {
      syncSource.current = 'lab';
      setTimelineClips((current) => mergeVrmClipsFromLab(store.clips, current));
      queueMicrotask(() => { syncSource.current = null; });
    }
  }, [setTimelineClips, timelineClips]);

  useEffect(() => {
    const unsub = useTimelineStore.subscribe((state, prev) => {
      if (state.currentFrame !== prev.currentFrame && state.currentFrame !== currentFrame) {
        setCurrentFrame(state.currentFrame);
      }
      if (state.playing !== prev.playing && state.playing !== playing) {
        setPlaying(state.playing);
      }
      if (state.loop !== prev.loop && state.loop !== loop) {
        setLoop(state.loop);
      }
      if (state.timeScale !== prev.timeScale && state.timeScale !== timeScale) {
        setTimeScale(state.timeScale);
      }

      if (state.clips === prev.clips || syncSource.current === 'vrm') return;

      syncSource.current = 'lab';
      setTimelineClips((current) => mergeVrmClipsFromLab(state.clips, current));
      queueMicrotask(() => { syncSource.current = null; });
    });
    return unsub;
  }, [currentFrame, playing, loop, timeScale, setCurrentFrame, setPlaying, setLoop, setTimeScale, setTimelineClips]);

  useEffect(() => {
    if (syncSource.current === 'lab') return;

    const store = useTimelineStore.getState();
    const nextLabClips = vrmClipsToLab(timelineClips, store.tracks);
    if (labClipsEqual(nextLabClips, store.clips)) return;

    syncSource.current = 'vrm';
    useTimelineStore.setState({ clips: nextLabClips });
    queueMicrotask(() => { syncSource.current = null; });
  }, [timelineClips]);
}
