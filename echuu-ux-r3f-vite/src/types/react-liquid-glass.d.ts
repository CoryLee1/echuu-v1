declare module 'react-liquid-glass' {
  import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';

  export type LiquidGlassProps = HTMLAttributes<HTMLDivElement> & {
    children?: ReactNode;
    intensity?: number;
    tint?: string;
    highlightColor?: string;
    highlightStrength?: number;
    blurRadius?: number;
    ripple?: number | boolean;
    animated?: boolean;
    distortion?: boolean;
    distortionFilterId?: string;
    distortionScale?: number;
    style?: CSSProperties;
  };

  const LiquidGlass: (props: LiquidGlassProps) => JSX.Element;
  export default LiquidGlass;
}
