import CloudflareAnalytics from './components/CloudflareAnalytics';
import Capabilities from './sections/Capabilities';
import CTA from './sections/CTA';
import FAQ from './sections/FAQ';
import Features from './sections/Features';
import Footer from './sections/Footer';
import Hero from './sections/Hero';
import HowItWorks from './sections/HowItWorks';
import OpenSource from './sections/OpenSource';
import Screens from './sections/Screens';
import Alerts from './sections/Alerts';

export default function App() {
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <CloudflareAnalytics />
      <div id="top">
        <Hero />
      </div>
      <main id="main">
        <HowItWorks />
        <Features />
        <Alerts />
        <Capabilities />
        <Screens />
        <OpenSource />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </>
  );
}
