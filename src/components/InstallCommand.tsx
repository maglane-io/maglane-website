import { INSTALL, OPERATING_SYSTEMS, type OperatingSystem } from '../content';

interface InstallCommandProps {
  id: string;
}

const DEFAULT_OS: OperatingSystem = 'linux';

export default function InstallCommand({ id }: InstallCommandProps) {
  const install = INSTALL[DEFAULT_OS];

  return (
    <div className="install" data-install-id={id}>
      <div className="os" role="tablist" aria-label="Your system">
        {OPERATING_SYSTEMS.map((key) => (
          <button
            key={key}
            id={`${id}-tab-${key}`}
            type="button"
            role="tab"
            className="os-tab"
            aria-selected={DEFAULT_OS === key}
            aria-controls={`${id}-panel`}
            tabIndex={DEFAULT_OS === key ? 0 : -1}
          >
            {INSTALL[key].label}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${DEFAULT_OS}`}>
        <button
          type="button"
          className="cmd"
          data-copied="false"
          aria-label={`Copy install command: ${install.command}`}
        >
          <span className="cmd-ps" aria-hidden="true">
            {install.prompt}
          </span>
          <code className="cmd-t">{install.command}</code>
          <span className="cmd-copy" aria-live="polite">
            copy
          </span>
        </button>
      </div>
    </div>
  );
}
