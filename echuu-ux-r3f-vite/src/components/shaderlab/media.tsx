import { useTexture, useVideoTexture } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { createContext, useEffect, type MutableRefObject } from 'react';
import * as THREE from 'three';

export interface Media {
  url: string;
  kind: 'image' | 'video';
}

/** Carries the uploaded "content" texture to the silhouette effect (which lives inside EffectComposer). */
export const MediaContext = createContext<{ contentTexRef: MutableRefObject<THREE.Texture | null> }>({
  contentTexRef: { current: null },
});

function ImageContent({ url, targetRef }: { url: string; targetRef: MutableRefObject<THREE.Texture | null> }) {
  const tex = useTexture(url);
  useEffect(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    targetRef.current = tex;
    return () => {
      targetRef.current = null;
    };
  }, [tex, targetRef]);
  return null;
}

function VideoContent({ url, targetRef }: { url: string; targetRef: MutableRefObject<THREE.Texture | null> }) {
  const tex = useVideoTexture(url, { muted: true, loop: true, start: true });
  useEffect(() => {
    (tex as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
    targetRef.current = tex as unknown as THREE.Texture;
    return () => {
      targetRef.current = null;
    };
  }, [tex, targetRef]);
  return null;
}

/** Loads the content media (if any) into `targetRef` for the silhouette effect. */
export function MediaLoader({ media, targetRef }: { media: Media | null; targetRef: MutableRefObject<THREE.Texture | null> }) {
  if (!media) return null;
  return media.kind === 'video' ? (
    <VideoContent url={media.url} targetRef={targetRef} />
  ) : (
    <ImageContent url={media.url} targetRef={targetRef} />
  );
}

function ImageBg({ url }: { url: string }) {
  const scene = useThree((s) => s.scene);
  const tex = useTexture(url);
  useEffect(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    const prev = scene.background;
    scene.background = tex;
    return () => {
      scene.background = prev;
    };
  }, [tex, scene]);
  return null;
}

function VideoBg({ url }: { url: string }) {
  const scene = useThree((s) => s.scene);
  const tex = useVideoTexture(url, { muted: true, loop: true, start: true });
  useEffect(() => {
    const prev = scene.background;
    scene.background = tex as unknown as THREE.Texture;
    return () => {
      scene.background = prev;
    };
  }, [tex, scene]);
  return null;
}

/** Sets scene.background to an uploaded image/video, or the effect's flat color. */
export function SceneBackdrop({ media, color }: { media: Media | null; color: string }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    if (!media) scene.background = new THREE.Color(color);
  }, [scene, color, media]);
  if (!media) return null;
  return media.kind === 'video' ? <VideoBg url={media.url} /> : <ImageBg url={media.url} />;
}
