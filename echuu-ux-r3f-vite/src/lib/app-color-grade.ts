export const APP_COLOR_GRADE_FILTER_ID = 'app-color-grade-filter';
export const APP_COLOR_GRADE_STORAGE_KEY = 'oshi-stage-app-color-grade';
export const APP_COLOR_GRADE_EXPORT_TARGET = 'oshi-stage-app-color-grade';

export const DEFAULT_APP_COLOR = {
  brightness: 1,
  contrast: 1.06,
  saturation: 1.12,
  hue: 0,
  liftX: 0,
  liftY: 0,
  liftStrength: 0,
  gammaX: 0,
  gammaY: 0,
  gammaStrength: 0,
  gainX: 0,
  gainY: 0,
  gainStrength: 0,
  curveEnabled: true,
  curveMaster: 1,
  curveR: 1,
  curveG: 1,
  curveB: 1,
  curveA: 1,
  curvePointsMaster: [0, 0.15790696577592334, 0.3397251475941051, 0.7791193181818181, 1],
  curvePointsR: [0, 0.0897251475941051, 0.3548767783425071, 0.75, 1],
  curvePointsG: [0, 0.25, 0.5, 0.75, 1],
  curvePointsB: [0, 0.4211644259366122, 0.6181345852938565, 0.974194960160689, 1],
} as const;

export type AppColorGradeState = {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  liftX: number;
  liftY: number;
  liftStrength: number;
  gammaX: number;
  gammaY: number;
  gammaStrength: number;
  gainX: number;
  gainY: number;
  gainStrength: number;
  curveEnabled: boolean;
  curveMaster: number;
  curveR: number;
  curveG: number;
  curveB: number;
  curveA: number;
  curvePointsMaster: number[];
  curvePointsR: number[];
  curvePointsG: number[];
  curvePointsB: number[];
};

export function clampColorGradeValue(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

export function sampleColorGradeCurve(points: number[], t: number) {
  const safe = points.length >= 2 ? points : [0, 1];
  const position = clampColorGradeValue(t) * (safe.length - 1);
  const left = Math.floor(position);
  const right = Math.min(safe.length - 1, left + 1);
  const localT = position - left;
  return clampColorGradeValue(safe[left] + (safe[right] - safe[left]) * localT);
}

function applyColorGradeCurve(points: number[], t: number, amount = 1) {
  const sampled = sampleColorGradeCurve(points, t);
  return clampColorGradeValue(t + (sampled - t) * amount);
}

export function buildColorGradeCurveTable(value: AppColorGradeState, points: number[], amount: number) {
  return Array.from({ length: 33 }, (_, index) => {
    const t = index / 32;
    if (!value.curveEnabled) return t.toFixed(4);
    const master = applyColorGradeCurve(value.curvePointsMaster, t, value.curveMaster);
    const channel = applyColorGradeCurve(points, t, amount);
    return clampColorGradeValue(master + (channel - t)).toFixed(4);
  }).join(' ');
}

export function buildColorGradeAlphaTable(value: AppColorGradeState) {
  return Array.from({ length: 33 }, (_, index) => {
    const t = index / 32;
    if (!value.curveEnabled) return t.toFixed(4);
    return clampColorGradeValue(0.5 + (t - 0.5) * value.curveA).toFixed(4);
  }).join(' ');
}

export function deriveColorGradeCss(value: AppColorGradeState) {
  return {
    brightness: clampColorGradeValue(value.brightness + value.liftStrength * 0.08, 0.45, 1.65),
    contrast: clampColorGradeValue(value.contrast + value.gammaStrength * 0.08, 0.45, 1.75),
    saturation: clampColorGradeValue(value.saturation + value.gainStrength * 0.12, 0.35, 2),
    hue: value.hue,
  };
}

export function colorGradeFilterCss(
  value: AppColorGradeState,
  filterUrl = `url(#${APP_COLOR_GRADE_FILTER_ID})`,
) {
  const color = deriveColorGradeCss(value);
  return `${filterUrl} brightness(${color.brightness.toFixed(3)}) contrast(${color.contrast.toFixed(3)}) saturate(${color.saturation.toFixed(3)}) hue-rotate(${color.hue.toFixed(1)}deg)`;
}

export function buildColorGradeExport(value: AppColorGradeState) {
  const curveTransfer = {
    r: buildColorGradeCurveTable(value, value.curvePointsR, value.curveR),
    g: buildColorGradeCurveTable(value, value.curvePointsG, value.curveG),
    b: buildColorGradeCurveTable(value, value.curvePointsB, value.curveB),
    a: buildColorGradeAlphaTable(value),
  };

  return {
    version: 1,
    target: APP_COLOR_GRADE_EXPORT_TARGET,
    cssFilter: colorGradeFilterCss(value),
    curveTransfer,
    color: value,
  };
}

function isAppColorGradeState(value: unknown): value is AppColorGradeState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<AppColorGradeState>;
  return typeof candidate.brightness === 'number'
    && typeof candidate.contrast === 'number'
    && Array.isArray(candidate.curvePointsMaster);
}

export function loadStoredAppColorGrade(): AppColorGradeState | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = window.localStorage.getItem(APP_COLOR_GRADE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { color?: unknown } | unknown;
    if (parsed && typeof parsed === 'object' && 'color' in parsed && isAppColorGradeState(parsed.color)) {
      return parsed.color;
    }
    if (isAppColorGradeState(parsed)) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredAppColorGrade(value: AppColorGradeState) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    APP_COLOR_GRADE_STORAGE_KEY,
    JSON.stringify(buildColorGradeExport(value)),
  );
}

export function colorGradeWheelXYToHex(x: number, y: number) {
  const angle = Math.atan2(y, x);
  const hue = ((angle * 180) / Math.PI + 360) % 360;
  const saturation = clampColorGradeValue(Math.sqrt(x * x + y * y), 0, 1);
  const chroma = saturation;
  const hueSegment = (hue % 360) / 60;
  const xChroma = chroma * (1 - Math.abs((hueSegment % 2) - 1));
  const [r1, g1, b1] =
    hueSegment < 1 ? [chroma, xChroma, 0] :
    hueSegment < 2 ? [xChroma, chroma, 0] :
    hueSegment < 3 ? [0, chroma, xChroma] :
    hueSegment < 4 ? [0, xChroma, chroma] :
    hueSegment < 5 ? [xChroma, 0, chroma] :
    [chroma, 0, xChroma];
  const m = 1 - chroma;
  const [r, g, b] = [r1 + m, g1 + m, b1 + m];
  return `#${[r, g, b].map((channel) => Math.round(channel * 255).toString(16).padStart(2, '0')).join('')}`;
}

export function colorGradeHexToWheelXY(hex: string) {
  const normalized = hex.replace('#', '');
  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === r) hue = 60 * (((g - b) / delta) % 6);
    else if (max === g) hue = 60 * ((b - r) / delta + 2);
    else hue = 60 * ((r - g) / delta + 4);
  }
  const saturation = max === 0 ? 0 : delta / max;
  const radians = ((hue + 360) % 360) * Math.PI / 180;
  return [Math.cos(radians) * saturation, Math.sin(radians) * saturation] as const;
}
