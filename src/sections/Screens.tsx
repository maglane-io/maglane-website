import Frame from '../components/Frame';
import { SCREENS } from './screensData';

export default function Screens() {
  return (
    <section className="sec" id="dashboard" aria-labelledby="screens-title">
      <div className="wrap">
        <div className="shots-head">
          <div>
            <h2 id="screens-title" className="h2">
              One place for the whole team
            </h2>
            <p className="lead">
              Shared workspaces with roles and invitations. Everyone sees the same pool, checks, and endpoints.
            </p>
          </div>
          <div className="tabs" role="tablist" aria-label="Screens">
            {SCREENS.map((item, index) => (
              <button
                key={item.id}
                id={`screen-tab-${item.id}`}
                type="button"
                role="tab"
                className="tab"
                aria-selected={index === 0}
                aria-controls={`screen-panel-${item.id}`}
                tabIndex={index === 0 ? 0 : -1}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {SCREENS.map((screen, index) => (
          <div
            key={screen.id}
            className="shot"
            id={`screen-panel-${screen.id}`}
            role="tabpanel"
            aria-labelledby={`screen-tab-${screen.id}`}
            hidden={index !== 0}
          >
            <Frame caption={`localhost:5050 · ${screen.label}`} captionEnd="maglane-frontend">
              <img
                src={`/screen-${screen.id}-1600.webp`}
                srcSet={`/screen-${screen.id}-960.webp 960w, /screen-${screen.id}-1600.webp 1600w`}
                sizes="(min-width: 1344px) 1248px, calc(100vw - 2 * var(--margin))"
                width={1600}
                height={1000}
                alt={screen.alt}
                loading="lazy"
                decoding="async"
              />
            </Frame>
          </div>
        ))}
      </div>
    </section>
  );
}
