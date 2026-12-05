import { SCREENS } from '../sections/screensData';

export function mountScreens(section: HTMLElement): () => void {
  const tabs = Array.from(section.querySelectorAll<HTMLButtonElement>('.tab'));
  const panels = Array.from(section.querySelectorAll<HTMLElement>('.shot[role="tabpanel"]'));
  if (tabs.length !== SCREENS.length || panels.length !== SCREENS.length) return () => {};

  const warmed = new Set<number>([0]);
  let current = 0;
  let pendingSeq = 0;

  const warm = (index: number): Promise<void> => {
    const img = panels[index]?.querySelector<HTMLImageElement>('img');
    if (!img) return Promise.resolve();
    if (img.complete && img.naturalWidth > 0) {
      warmed.add(index);
      return Promise.resolve();
    }
    warmed.add(index);
    img.loading = 'eager';

    return new Promise((resolve) => {
      const preloader = new Image();
      if (img.sizes) preloader.sizes = img.sizes;
      if (img.srcset) preloader.srcset = img.srcset;
      preloader.onload = () => resolve();
      preloader.onerror = () => resolve();
      preloader.src = img.src;
      if (preloader.complete) resolve();
    });
  };

  const showPanel = (index: number) => {
    panels.forEach((panel, i) => {
      panel.hidden = i !== index;
    });
  };

  const select = (index: number) => {
    if (index === current) return;
    current = index;
    const seq = ++pendingSeq;

    tabs.forEach((tab, i) => {
      const selected = i === current;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });

    const img = panels[index]?.querySelector<HTMLImageElement>('img');
    if (!img || (img.complete && img.naturalWidth > 0)) {
      showPanel(index);
      return;
    }

    // Keep the currently painted screenshot visible until the next image is ready,
    // avoiding a blank box on uncached tab switches.
    void warm(index).then(() => {
      if (seq === pendingSeq) showPanel(index);
    });
  };

  const cleanups: (() => void)[] = [];
  tabs.forEach((tab, index) => {
    const onClick = () => select(index);
    const onWarm = () => {
      if (!warmed.has(index)) void warm(index);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + SCREENS.length) % SCREENS.length;
      select(next);
      tabs[next]?.focus();
    };
    tab.addEventListener('click', onClick);
    tab.addEventListener('pointerenter', onWarm);
    tab.addEventListener('focus', onWarm);
    tab.addEventListener('keydown', onKeyDown);
    cleanups.push(() => {
      tab.removeEventListener('click', onClick);
      tab.removeEventListener('pointerenter', onWarm);
      tab.removeEventListener('focus', onWarm);
      tab.removeEventListener('keydown', onKeyDown);
    });
  });

  return () => {
    pendingSeq++;
    for (const cleanup of cleanups) cleanup();
  };
}
