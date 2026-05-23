import { type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import LiquidGlass from 'react-liquid-glass';
import { cn } from './utils';

export type LabGlassVariant = 'panel' | 'sheet' | 'dialog' | 'chrome';

type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  variant?: LabGlassVariant;
  children?: ReactNode;
  intensity?: number;
  blurRadius?: number;
  highlightStrength?: number;
  ripple?: number;
  distortion?: boolean;
  animated?: boolean;
  tint?: string;
  highlightColor?: string;
};

type VariantConfig = {
  intensity: number;
  blurRadius: number;
  highlightStrength: number;
  ripple: number;
  distortion: boolean;
  animated: boolean;
  style: CSSProperties;
};

const VARIANTS: Record<LabGlassVariant, VariantConfig> = {
  panel: {
    intensity: 0.32,
    blurRadius: 24,
    highlightStrength: 0.22,
    ripple: 0.14,
    distortion: false,
    animated: false,
    style: {
      ['--rlg-radius' as string]: '0px',
      padding: 0,
      borderRadius: 0,
      boxShadow: 'inset 0 0 0 1px var(--lab-border)',
    },
  },
  sheet: {
    intensity: 0.52,
    blurRadius: 22,
    highlightStrength: 0.42,
    ripple: 0.3,
    distortion: true,
    animated: true,
    style: {
      ['--rlg-radius' as string]: '12px',
      padding: 0,
      borderRadius: 12,
    },
  },
  dialog: {
    intensity: 0.6,
    blurRadius: 36,
    highlightStrength: 0.55,
    ripple: 0.4,
    distortion: true,
    animated: true,
    style: {
      ['--rlg-radius' as string]: '24px',
      borderRadius: 24,
    },
  },
  /** Player chrome over 3D viewport — blurs scene behind header/footer. */
  chrome: {
    intensity: 0.5,
    blurRadius: 30,
    highlightStrength: 0.4,
    ripple: 0.2,
    distortion: true,
    animated: false,
    style: {
      ['--rlg-radius' as string]: '0px',
      padding: 0,
      borderRadius: 0,
      boxShadow: 'var(--lab-shadow-glass)',
    },
  },
};

export function LabGlass({
  variant = 'panel',
  className,
  style,
  children,
  intensity,
  blurRadius,
  highlightStrength,
  ripple,
  distortion,
  animated,
  tint,
  highlightColor,
  ...rest
}: Props) {
  const cfg = VARIANTS[variant];
  return (
    <LiquidGlass
      {...rest}
      className={cn('lab-glass-surface', className)}
      intensity={intensity ?? cfg.intensity}
      blurRadius={blurRadius ?? cfg.blurRadius}
      highlightStrength={highlightStrength ?? cfg.highlightStrength}
      ripple={ripple ?? cfg.ripple}
      distortion={distortion ?? cfg.distortion}
      animated={animated ?? cfg.animated}
      tint={tint ?? 'var(--lab-panel)'}
      highlightColor={highlightColor ?? 'rgba(255,255,255,0.45)'}
      style={{ ...cfg.style, ...style }}
    >
      {children}
    </LiquidGlass>
  );
}
