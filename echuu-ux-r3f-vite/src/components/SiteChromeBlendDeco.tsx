type SiteChromeBlendDecoProps = {
  src: string;
  className?: string;
};

/**
 * 黑底 PNG 装饰：用 luminance mask 抠出白色图形，避免在 WebGL 天空上 mix-blend 失效成黑块。
 */
export function SiteChromeBlendDeco({ src, className = '' }: SiteChromeBlendDecoProps) {
  const classNames = ['site-chrome-blend-deco', className].filter(Boolean).join(' ');

  return (
    <span
      className={classNames}
      style={{
        WebkitMaskImage: `url("${src}")`,
        maskImage: `url("${src}")`,
      }}
      aria-hidden="true"
    />
  );
}
