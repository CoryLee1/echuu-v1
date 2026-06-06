import { LANDING_HERO_FIGMA_1146 } from '../data/landingHeroAssets';
import { SITE_CHROME_HEADER } from '../data/siteChrome';
import { SiteChromeBlendDeco } from './SiteChromeBlendDeco';

type LandingHeaderProps = {
  onAbout?: () => void;
  onPlayground?: () => void;
  onProfile?: () => void;
  className?: string;
};

/** Figma ECHUU-V1-UX node 1328:314 — landing header bar */
export function LandingHeader({
  onAbout,
  onPlayground,
  onProfile,
  className = '',
}: LandingHeaderProps) {
  const rootClassName = ['landing-header', className].filter(Boolean).join(' ');

  return (
    <header className={rootClassName}>
      <div className="landing-header__fit">
        <div className="landing-header__bar">
          <div className="landing-header__taglines">
            <p className="landing-header__tagline landing-header__tagline--left">{SITE_CHROME_HEADER.leftTagline}</p>
            <p className="landing-header__tagline landing-header__tagline--right">{SITE_CHROME_HEADER.rightTagline}</p>
          </div>

          <div className="landing-header__brand">
            <SiteChromeBlendDeco
              src={LANDING_HERO_FIGMA_1146.headerAngelDeco}
              className="landing-header__angel-deco"
            />
            <span className="landing-header__brand-name">{SITE_CHROME_HEADER.brandName}</span>
            <span className="landing-header__brand-wing" aria-hidden="true">
              <img src={LANDING_HERO_FIGMA_1146.headerEllipseWing} alt="" />
            </span>
            <span className="landing-header__brand-subtitle">{SITE_CHROME_HEADER.brandSubtitle}</span>
          </div>

          <div className="landing-header__side-right">
            <nav className="landing-header__nav" aria-label="Landing">
              <button type="button" className="landing-header__nav-link" onClick={onAbout}>
                About
              </button>
              <a className="landing-header__nav-link" href={`mailto:${SITE_CHROME_HEADER.contactEmail}`}>
                Contact
              </a>
              <a className="landing-header__nav-link" href="#blog">
                Blog
              </a>
              <button type="button" className="landing-header__nav-link" onClick={onPlayground}>
                Playground
              </button>
            </nav>

            <button
              type="button"
              className="landing-header__profile"
              onClick={onProfile}
              aria-label="Open profile"
            >
              <img
                className="landing-header__profile-star"
                src={LANDING_HERO_FIGMA_1146.headerProfileStar}
                alt=""
                width={24}
                height={27}
                decoding="async"
              />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
