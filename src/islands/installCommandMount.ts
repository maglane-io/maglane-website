import { INSTALL, OPERATING_SYSTEMS, detectOperatingSystem, type OperatingSystem } from '../content';

export function mountInstallCommand(root: HTMLElement): () => void {
  const id = root.dataset.installId;
  if (!id) return () => {};

  const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('.os-tab'));
  const panel = root.querySelector<HTMLElement>(`#${CSS.escape(id)}-panel`);
  const cmdButton = root.querySelector<HTMLButtonElement>('.cmd');
  const promptEl = root.querySelector<HTMLElement>('.cmd-ps');
  const codeEl = root.querySelector<HTMLElement>('.cmd-t');
  const copyEl = root.querySelector<HTMLElement>('.cmd-copy');
  if (!tabs.length || !panel || !cmdButton || !promptEl || !codeEl || !copyEl) return () => {};

  let os: OperatingSystem = detectOperatingSystem();
  let resetTimer: number | undefined;

  const setCopied = (copied: boolean) => {
    cmdButton.dataset.copied = String(copied);
    copyEl.textContent = copied ? 'copied' : 'copy';
  };

  const renderOs = (nextOs: OperatingSystem) => {
    os = nextOs;
    const install = INSTALL[os];
    tabs.forEach((tab, index) => {
      const key = OPERATING_SYSTEMS[index];
      const selected = key === os;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `${id}-tab-${os}`);
    cmdButton.setAttribute('aria-label', `Copy install command: ${install.command}`);
    promptEl.textContent = install.prompt;
    codeEl.textContent = install.command;
    setCopied(false);
  };

  const onTabClick = (index: number) => () => {
    const key = OPERATING_SYSTEMS[index];
    if (key) renderOs(key);
  };

  const onTabKeyDown = (index: number) => (event: KeyboardEvent) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const next = OPERATING_SYSTEMS[(index + step + OPERATING_SYSTEMS.length) % OPERATING_SYSTEMS.length]!;
    renderOs(next);
    document.getElementById(`${id}-tab-${next}`)?.focus();
  };

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL[os].command);
      setCopied(true);
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const cleanups: (() => void)[] = [];
  tabs.forEach((tab, index) => {
    const handleClick = onTabClick(index);
    const handleKey = onTabKeyDown(index);
    tab.addEventListener('click', handleClick);
    tab.addEventListener('keydown', handleKey);
    cleanups.push(() => {
      tab.removeEventListener('click', handleClick);
      tab.removeEventListener('keydown', handleKey);
    });
  });

  cmdButton.addEventListener('click', onCopy);
  renderOs(os);

  return () => {
    window.clearTimeout(resetTimer);
    cmdButton.removeEventListener('click', onCopy);
    for (const cleanup of cleanups) cleanup();
  };
}
