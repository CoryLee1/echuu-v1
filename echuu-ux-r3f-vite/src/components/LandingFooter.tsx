import { LANDING_HERO_FIGMA_1146 } from '../data/landingHeroAssets';
import { SITE_CHROME_FOOTER } from '../data/siteChrome';
import { SiteChromeBlendDeco } from './SiteChromeBlendDeco';

type LandingFooterProps = {
  variant?: 'default' | 'auth';
  className?: string;
};

/** Figma ECHUU-V1-UX node 1323:306 — landing footer bar */
export function LandingFooter({ variant = 'default', className = '' }: LandingFooterProps) {
  const copy = SITE_CHROME_FOOTER[variant];
  const rootClassName = ['landing-footer', className].filter(Boolean).join(' ');

  return (
    <footer className={rootClassName}>
      <div className="landing-footer__fit">
        <div className="landing-footer__cluster">
          <SiteChromeBlendDeco
            src={LANDING_HERO_FIGMA_1146.footerWingDeco}
            className="landing-footer__wing-deco"
          />
          <p className="landing-footer__copy">
            {copy.beforeStrong}
            {' '}
            <span className="landing-footer__accent landing-footer__accent--discord">{copy.discordLabel}</span>
            {' '}
            {copy.mid}
            {' '}
            <span className="landing-footer__accent landing-footer__accent--weixin">{copy.weixinLabel}</span>
            {' '}
            {copy.after}
          </p>
        </div>
      </div>
    </footer>
  );
}
