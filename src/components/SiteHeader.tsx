import { LINKS } from '../content';
import { GitHubIcon } from './Icons';
import { Logo } from './Logo';

interface SiteHeaderProps {
  /** On the homepage "How it works" is an in-page anchor; elsewhere it links back home. */
  onHomepage?: boolean;
  /** Marks the matching link with aria-current="page". */
  current?: 'blog';
}

/**
 * Site header shared by the homepage and the blog. Wide screens show the links
 * inline; phones get a Menu button that opens the same links in a popover sheet.
 * The popover API handles toggling, Escape and focus return, so the menu works
 * on blog pages, which ship no JavaScript. "How it works" carries a class so the
 * homepage script can close the menu on it and the no-popover fallback can drop it.
 */
export default function SiteHeader({ onHomepage = false, current }: SiteHeaderProps) {
  const links = [
    { label: 'How it works', href: onHomepage ? '#how-it-works' : '/#how-it-works', extraClass: 'nav-how-it-works' },
    { label: 'Blog', href: LINKS.blog, current: current === 'blog' },
    { label: 'Docs', href: LINKS.docs },
  ];

  const renderLinks = (className: string) =>
    links.map((link) => (
      <a
        key={link.label}
        className={link.extraClass ? `${className} ${link.extraClass}` : className}
        href={link.href}
        aria-current={link.current ? 'page' : undefined}
      >
        {link.label}
      </a>
    ));

  return (
    <header className="wrap head">
      <Logo />
      <nav className="nav" aria-label="Main">
        <div className="nav-inline">
          {renderLinks('nav-link')}
          <a className="btn btn-cream btn-sm" href={LINKS.github} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </div>

        <button type="button" className="nav-toggle" popoverTarget="site-menu">
          <svg className="nav-toggle-icon" viewBox="0 0 20 20" aria-hidden="true">
            <path className="nav-toggle-open" d="M3 6h14M3 10h14M3 14h14" />
            <path className="nav-toggle-close" d="M5 5l10 10M15 5L5 15" />
          </svg>
          Menu
        </button>

        <div id="site-menu" className="nav-sheet" popover="auto">
          <div className="nav-sheet-panel">
            <div className="wrap nav-sheet-inner">
              {renderLinks('nav-sheet-link')}
              <a
                className="btn btn-cream nav-sheet-cta"
                href={LINKS.github}
                target="_blank"
                rel="noopener noreferrer"
              >
                <GitHubIcon />
                GitHub
              </a>
            </div>
          </div>
          {/* The dimmed area below the panel. It sits inside the popover so a tap
           * here only closes the menu instead of also hitting the page beneath. */}
          <button
            type="button"
            className="nav-sheet-scrim"
            popoverTarget="site-menu"
            popoverTargetAction="hide"
            tabIndex={-1}
            aria-hidden="true"
          />
        </div>
      </nav>
    </header>
  );
}
