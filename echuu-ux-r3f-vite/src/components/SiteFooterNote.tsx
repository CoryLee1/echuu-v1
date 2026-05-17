import { SITE_CHROME_FOOTER } from '../data/siteChrome';

type SiteFooterNoteProps = {
  variant: 'default' | 'auth';
  className: string;
};

export function SiteFooterNote({ variant, className }: SiteFooterNoteProps) {
  const f = SITE_CHROME_FOOTER[variant];
  return (
    <p className={className}>
      <span>{f.beforeStrong}</span>
      <strong>{f.discordLabel}</strong>
      <span>{f.mid}</span>
      <em>{f.weixinLabel}</em>
      <span>{f.after}</span>
    </p>
  );
}
