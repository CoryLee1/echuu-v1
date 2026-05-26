export type OverlayKind = 'text' | 'image' | 'sticker';

export type OverlayTextStyle = {
  content: string;
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  color: string;
  strokeColor?: string;
  strokeWidth?: number;
  align: 'left' | 'center' | 'right';
  shadow?: { x: number; y: number; blur: number; color: string };
  letterSpacing?: number;
  lineHeight?: number;
};

export type OverlayImage = { src: string; mime?: string; isAnimated?: boolean };

export type OverlaySticker = { presetId: string; src?: string };

export type OverlayClip = {
  id: string;
  kind: OverlayKind;
  trackId: string;
  layerId?: string;
  startFrame: number;
  durationFrames: number;
  enabled: boolean;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  anchor?: { x: number; y: number };
  text?: OverlayTextStyle;
  image?: OverlayImage;
  sticker?: OverlaySticker;
};

export function makeOverlayId(prefix: OverlayKind | 'overlay' = 'overlay'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const DEFAULT_TEXT_STYLE: OverlayTextStyle = {
  content: 'Double click to edit',
  fontFamily: 'Inter, sans-serif',
  fontWeight: 600,
  fontSize: 48,
  color: '#ffffff',
  strokeColor: '#000000',
  strokeWidth: 2,
  align: 'center',
  shadow: { x: 0, y: 2, blur: 8, color: 'rgba(0,0,0,0.45)' },
  letterSpacing: 0,
  lineHeight: 1.2,
};

export function isActiveOverlayAtFrame(clip: OverlayClip, frame: number): boolean {
  return clip.enabled && frame >= clip.startFrame && frame < clip.startFrame + clip.durationFrames;
}

export function getActiveOverlays(clips: OverlayClip[], frame: number): OverlayClip[] {
  return clips.filter((clip) => isActiveOverlayAtFrame(clip, frame));
}
