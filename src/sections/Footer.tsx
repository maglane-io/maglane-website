import { Logo } from '../components/Logo';
import { LINKS } from '../content';

const COLUMNS = [
  {
    title: 'product',
    links: [
      { label: 'Documentation', href: LINKS.docs },
      { label: 'Blog', href: LINKS.blog },
      { label: 'First proxy', href: LINKS.firstProxy },
      { label: 'Installation', href: LINKS.installation },
      { label: 'Deployment', href: LINKS.deployment },
    ],
  },
  {
    title: 'community',
    links: [
      { label: 'GitHub', href: LINKS.github },
      { label: 'Discord', href: LINKS.discord },
      { label: 'Issues', href: LINKS.issues },
      { label: 'RSS feed', href: LINKS.rss },
      { label: 'License', href: LINKS.license },
    ],
  },
];

export default function Footer({ homeHref = '#top' }: { homeHref?: string }) {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-grid">
          <div>
            <Logo href={homeHref} />
            <p>Self-hosted proxy scraper, checker and rotator for you and your team.</p>
          </div>
          <div className="foot-cols">
            {COLUMNS.map((column) => (
              <nav className="foot-col" key={column.title} aria-labelledby={`foot-col-${column.title}`}>
                <p id={`foot-col-${column.title}`} className="foot-col-title">
                  {column.title}
                </p>
                <ul>
                  {column.links.map((link) => {
                    const external = link.href.startsWith('http');
                    return (
                      <li key={link.label}>
                        <a
                          href={link.href}
                          target={external ? '_blank' : undefined}
                          rel={external ? 'noopener noreferrer' : undefined}
                        >
                          {link.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="foot-base">
          <span>© {new Date().getFullYear()} Maglane · AGPL-3.0</span>
          <span>
            made by{' '}
            <a href={LINKS.author} target="_blank" rel="noopener noreferrer">
              Kuucheen
            </a>{' '}
            and contributors
          </span>
        </div>
      </div>
    </footer>
  );
}
