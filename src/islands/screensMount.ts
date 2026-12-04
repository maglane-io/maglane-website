import { SCREENS } from '../sections/screensData';

export function mountScreens(section: HTMLElement): () => void {
  const tabs = Array.from(section.querySelectorAll<HTMLButtonElement>('.tab'));
  const panel = section.querySelector<HTMLElement>('#screen-panel');
  const caption = section.querySelector<HTMLElement>('.shot .frame-cap > span:first-child');
  const img = section.querySelector<HTMLImageElement>('.shot img');
  if (tabs.length !== SCREENS.length || !panel || !caption || !img) return () => {};

  let current = 0;

  const select = (index: number) => {
    if (index === current) return;
    current = index;
    const screen = SCREENS[current]!;
    tabs.forEach((tab, i) => {
      const selected = i === current;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `screen-tab-${screen.id}`);
    caption.textContent = `localhost:5050 · ${screen.label}`;
    img.src = `/screen-${screen.id}-1600.webp`;
    img.srcset = `/screen-${screen.id}-960.webp 960w, /screen-${screen.id}-1600.webp 1600w`;
    img.alt = screen.alt;
  };

  const cleanups: (() => void)[] = [];
  tabs.forEach((tab, index) => {
    const onClick = () => select(index);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + SCREENS.length) % SCREENS.length;
      select(next);
      tabs[next]?.focus();
    };
    tab.addEventListener('click', onClick);
    tab.addEventListener('keydown', onKeyDown);
    cleanups.push(() => {
      tab.removeEventListener('click', onClick);
      tab.removeEventListener('keydown', onKeyDown);
    });
  });

  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}
