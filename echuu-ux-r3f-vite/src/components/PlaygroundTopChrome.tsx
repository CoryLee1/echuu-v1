import { SITE_CHROME_HEADER, SITE_CHROME_STAR_LOGO_SRC } from '../data/siteChrome';

export function PlaygroundTopChrome() {
  const h = SITE_CHROME_HEADER;
  return (
    <header className="playground-top-chrome">
      <span className="playground-top-chrome__left">{h.leftTagline}</span>
      <div className="playground-top-chrome__center">
        <img className="playground-top-chrome__star" src={SITE_CHROME_STAR_LOGO_SRC} alt="" width={32} height={32} />
        <strong>{h.brandName}</strong>
        <span>{h.brandSubtitle}</span>
      </div>
      <div className="playground-top-chrome__right-block">
        <span className="playground-top-chrome__right">{h.rightTagline}</span>
        <span className="playground-top-chrome__email">{h.contactEmail}</span>
      </div>
    </header>
  );
}
