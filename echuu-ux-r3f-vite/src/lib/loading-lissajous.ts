/**
 * Opening loading Lissajous curve — aligned with sketch.js (p5 reference).
 * Frame semantics: 60fps p5 draw loop unless noted.
 */

import {
  LANDING_ORBITAL_DRAW_MS,
  LANDING_ORBITAL_HANDOFF_HOLD_MS,
  LANDING_ORBITAL_HANDOFF_SCALE,
  LISSAJOUS_HANDOFF_STROKE_PX,
} from './landing-orbital-config';

export const OPENING_LOADING_DURATION_MS = 30000;
export const OPENING_LOADING_PROGRESS_END = 0.86;

/** Tail reserved on loading for hold + center stroke draw before landing mount. */
export const OPENING_HANDOFF_TAIL_MS =
  LANDING_ORBITAL_HANDOFF_HOLD_MS + LANDING_ORBITAL_DRAW_MS + 80;
/** Lissajous reaches final handoff pose and freezes. */
export const OPENING_ZOOM_COMPLETE_MS = OPENING_LOADING_DURATION_MS - OPENING_HANDOFF_TAIL_MS;
/** Center ellipse stroke draw begins after the freeze hold. */
export const OPENING_HANDOFF_DRAW_START_MS =
  OPENING_ZOOM_COMPLETE_MS + LANDING_ORBITAL_HANDOFF_HOLD_MS;
const OPENING_HANDOFF_FREEZE_FADE_MS = 80;
/** Ratio for CSS keyframes (loading Lissajous grow ends when handoff freezes). */
export const OPENING_ZOOM_COMPLETE_RATIO =
  OPENING_ZOOM_COMPLETE_MS / OPENING_LOADING_DURATION_MS;

const INTRO_FRAME_COUNT = 50;
const LOADING_PROGRESS_INC = 0.0416;
const DRAW_OVERLAP = 0.15;
const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI / 2;

const RATIOS = [
  { a: 1, b: 1 },
  { a: 1, b: 2 },
  { a: 1, b: 3 },
] as const;

/** sketch: width * 0.04 on 800px canvas → 32 */
export const LISSAJOUS_BASE_RADIUS = 32;
export const LISSAJOUS_STROKE_WEIGHT = 3.8;
export const LISSAJOUS_SAMPLE_STEP = 0.01;

const FRAMES_TO_BURST =
  INTRO_FRAME_COUNT + (100 - INTRO_FRAME_COUNT * LOADING_PROGRESS_INC) / LOADING_PROGRESS_INC;

const BURST_DRAW_FRAMES = 750 / 18;
const SETTLE_DRAW_FRAMES = 1 / 0.025;
const ZOOM_DRAW_FRAMES = 1 / 0.02;
const POST_BURST_DRAW_FRAMES = BURST_DRAW_FRAMES + SETTLE_DRAW_FRAMES + ZOOM_DRAW_FRAMES;

const BURST_START_MS = OPENING_LOADING_DURATION_MS * OPENING_LOADING_PROGRESS_END;
const POST_BURST_ACTIVE_MS = OPENING_ZOOM_COMPLETE_MS - BURST_START_MS;

export type LoadingLissajousShape = {
  freqX: number;
  freqY: number;
  phase: number;
  drawLimit: number;
  scale: number;
  opacity: number;
  glow: number;
  strokeWeight: number;
};

let burstEndFreqX = 1;
let burstEndFreqY = 1;
let burstEndPhase = 0;

export function getHeroBrandLissajousShape(elapsedMs: number): LoadingLissajousShape {
  const frame = elapsedMs / (1000 / 60);
  const freqX = 1;
  const phase = (frame * 0.015) % TWO_PI;
  const rawFreqY = lerp(1, 3, 0);

  let freqY = 1;
  if (rawFreqY > 2.92) {
    freqY = 3;
  } else if (Math.abs(rawFreqY - 2) < 0.06) {
    freqY = 2;
  } else {
    freqY = rawFreqY;
  }

  return {
    freqX,
    freqY,
    phase,
    drawLimit: TWO_PI + DRAW_OVERLAP,
    scale: 1,
    opacity: 0.98,
    glow: 30,
    strokeWeight: LISSAJOUS_STROKE_WEIGHT,
  };
}

export function getLoadingLissajousShape(elapsedMs: number): LoadingLissajousShape {
  const clampedElapsed = Math.max(0, elapsedMs);
  let freqX = 1;
  let freqY = 1;
  let phase = 0;
  let drawLimit = TWO_PI + DRAW_OVERLAP;
  let scale = 1;
  let opacity = 0.98;
  let glow = 30;
  let strokeWeight = LISSAJOUS_STROKE_WEIGHT;

  if (clampedElapsed < BURST_START_MS) {
    const equivFrames = (clampedElapsed / BURST_START_MS) * FRAMES_TO_BURST;

    if (equivFrames <= INTRO_FRAME_COUNT) {
      const introProgress = Math.min(equivFrames / INTRO_FRAME_COUNT, 1);
      drawLimit = introProgress * (TWO_PI + DRAW_OVERLAP);
      glow = 30;
    } else {
      const loadingFrame = equivFrames - INTRO_FRAME_COUNT;
      drawLimit = TWO_PI + DRAW_OVERLAP;
      freqX = 1;
      phase = (loadingFrame * 0.015) % TWO_PI;

      const rawFreqY = lerp(1, 3, 0);
      if (rawFreqY > 2.92) {
        freqY = 3;
      } else if (Math.abs(rawFreqY - 2) < 0.06) {
        freqY = 2;
      } else {
        freqY = rawFreqY;
      }
      glow = 30;
    }
  } else if (clampedElapsed >= OPENING_ZOOM_COMPLETE_MS) {
    return getLandingLissajousHandoffShape();
  } else {
    const postElapsed = clampedElapsed - BURST_START_MS;
    const postProgress = Math.min(postElapsed / POST_BURST_ACTIVE_MS, 1);
    const postSketchFrames = postProgress * POST_BURST_DRAW_FRAMES;

    if (postSketchFrames < BURST_DRAW_FRAMES) {
      const currentFrame = (postSketchFrames / BURST_DRAW_FRAMES) * 750;
      const segmentLength = 325;
      let lineIndex = Math.floor(currentFrame / segmentLength);
      let remainder = currentFrame % segmentLength;

      if (lineIndex >= 2) {
        lineIndex = 2;
        remainder = Math.min(remainder, 299);
      }

      if (remainder < 300) {
        const localProgress = remainder / 299;
        freqX = RATIOS[lineIndex].a;
        freqY = RATIOS[lineIndex].b;
        phase = lerp(0, Math.PI, localProgress);
      } else {
        const transProgress = easeInOutCubic((remainder - 300) / 25);
        const nextLineIndex = Math.min(lineIndex + 1, 2);
        freqX = lerp(RATIOS[lineIndex].a, RATIOS[nextLineIndex].a, transProgress);
        freqY = lerp(RATIOS[lineIndex].b, RATIOS[nextLineIndex].b, transProgress);
        phase = lerp(Math.PI, 0, transProgress);
      }

      glow = lerp(30, 45, (remainder % segmentLength) / segmentLength);
      burstEndFreqX = freqX;
      burstEndFreqY = freqY;
      burstEndPhase = phase;
    } else if (postSketchFrames < BURST_DRAW_FRAMES + SETTLE_DRAW_FRAMES) {
      const settleFrame = postSketchFrames - BURST_DRAW_FRAMES;
      const settleProgress = easeInOutCubic(Math.min(settleFrame / SETTLE_DRAW_FRAMES, 1));

      freqX = lerp(burstEndFreqX, RATIOS[0].a, settleProgress);
      freqY = lerp(burstEndFreqY, RATIOS[0].b, settleProgress);
      phase = lerp(burstEndPhase, HALF_PI, settleProgress);
      glow = lerp(45, 55, settleProgress);
    } else {
      const zoomFrame = postSketchFrames - BURST_DRAW_FRAMES - SETTLE_DRAW_FRAMES;
      const zoomProgress = Math.min(zoomFrame / ZOOM_DRAW_FRAMES, 1);

      freqX = RATIOS[0].a;
      freqY = RATIOS[0].b;
      phase = HALF_PI;

      if (zoomProgress < 0.2) {
        const antProgress = easeInOutCubic(zoomProgress / 0.2);
        scale = lerp(1, 0.83, antProgress);
        opacity = 0.98;
        glow = lerp(55, 75, antProgress);
      } else {
        const handoffProgress = easeOutQuint((zoomProgress - 0.2) / 0.8);
        // Scale the parametric curve to fill the landing-sized box before switching
        // to the real orbital path, which is rendered at scale(1).
        scale = lerp(0.83, LANDING_ORBITAL_HANDOFF_SCALE, handoffProgress);
        strokeWeight = lerp(LISSAJOUS_STROKE_WEIGHT, LISSAJOUS_HANDOFF_STROKE_PX, handoffProgress);
        glow = lerp(75, 26, handoffProgress);
        opacity = 0.98;
      }
    }
  }

  return { freqX, freqY, phase, drawLimit, scale, opacity, glow, strokeWeight };
}

/** True once the curve should use the landing center ring path (not parametric Lissajous). */
export function isLoadingOrbitalHandoffPath(elapsedMs: number): boolean {
  return elapsedMs >= OPENING_ZOOM_COMPLETE_MS;
}

/** Fade loading Lissajous while the center stroke draws on the handoff overlay. */
export function getLoadingLissajousHandoffFade(elapsedMs: number): number {
  if (elapsedMs < OPENING_HANDOFF_DRAW_START_MS) return 1;
  const drawElapsed = elapsedMs - OPENING_HANDOFF_DRAW_START_MS;
  if (drawElapsed >= OPENING_HANDOFF_FREEZE_FADE_MS) return 0;
  return 1 - drawElapsed / OPENING_HANDOFF_FREEZE_FADE_MS;
}

/** Final loading pose — 1:1 circle at π/2, held visible for landing handoff. */
export function getLandingLissajousHandoffShape(): LoadingLissajousShape {
  return {
    freqX: RATIOS[0].a,
    freqY: RATIOS[0].b,
    phase: HALF_PI,
    drawLimit: TWO_PI + DRAW_OVERLAP,
    scale: LANDING_ORBITAL_HANDOFF_SCALE,
    opacity: 0.98,
    glow: 0,
    strokeWeight: LISSAJOUS_HANDOFF_STROKE_PX,
  };
}

/** sketch: x = sin(freqX*t + phase), y = sin(freqY*t) — centered in viewBox */
export function generateLoadingLissajousPath(shape: Pick<LoadingLissajousShape, 'freqX' | 'freqY' | 'phase' | 'drawLimit'>) {
  const { freqX, freqY, phase, drawLimit } = shape;
  const center = 50;
  const limit = Math.max(drawLimit, 0.001);
  let path = '';

  for (let t = 0; t <= limit; t += LISSAJOUS_SAMPLE_STEP) {
    const x = Math.sin(freqX * t + phase) * LISSAJOUS_BASE_RADIUS + center;
    const y = Math.sin(freqY * t) * LISSAJOUS_BASE_RADIUS + center;
    path += t === 0 ? `M ${x.toFixed(3)} ${y.toFixed(3)}` : ` L ${x.toFixed(3)} ${y.toFixed(3)}`;
  }

  return path;
}

function lerp(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

function easeInOutCubic(value: number) {
  const t = Math.min(Math.max(value, 0), 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuint(value: number) {
  return 1 - Math.pow(1 - Math.min(Math.max(value, 0), 1), 5);
}
