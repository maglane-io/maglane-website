import HeroScene from '../components/HeroScene';
import InstallCommand from '../components/InstallCommand';
import SiteHeader from '../components/SiteHeader';
import { LINKS } from '../content';

export default function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <HeroScene />
      <SiteHeader onHomepage />

      <div className="wrap hero-copy">
        <h1 id="hero-title" className="h1">
          Collect, check and rotate <br />
          proxies on your own servers
        </h1>
        <p className="hero-sub">
          Maglane gathers proxies from sources and imports, keeps checking which ones work, and serves the healthy
          ones through stable rotating endpoints. Open source, multi-user, and self-hosted with Docker Compose.
        </p>
        <InstallCommand id="hero-install" />
        <p className="install-note">
          Needs Docker. Read the <a href={LINKS.installation}>installation guide</a> before exposing Maglane publicly.
        </p>
      </div>
    </section>
  );
}
