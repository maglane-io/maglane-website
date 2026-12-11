import './styles.css';
import { mountCloudflareAnalytics } from './islands/analytics';
import { mountHeroScene } from './islands/heroSceneMount';
import { afterLoadIdle, onIdle } from './islands/idle';
import { mountInstallCommand } from './islands/installCommandMount';

type LazyIsland = {
  selector: string;
  load: (element: HTMLElement) => Promise<() => void>;
};

const LAZY_ISLANDS: LazyIsland[] = [
  {
    selector: '.flock',
    load: (el) => import('./islands/flockCanvasMount').then((mod) => mod.mountFlockCanvas(el)),
  },
  {
    selector: '#features',
    load: (el) => import('./islands/featuresMount').then((mod) => mod.mountFeatures(el)),
  },
  {
    selector: '#alerts',
    load: (el) => import('./islands/alertsMount').then((mod) => mod.mountAlerts(el)),
  },
  {
    selector: '#dashboard',
    load: (el) => import('./islands/screensMount').then((mod) => mod.mountScreens(el)),
  },
];

/**
 * Extra care for the phone menu on the homepage (blog pages rely on the popover
 * API alone): close it when "How it works" scrolls within the page, when focus
 * tabs out of it, and when the screen grows past the phone layout that shows it.
 */
function mountMenu(menu: HTMLElement): () => void {
  const close = () => {
    if (menu.matches(':popover-open')) menu.hidePopover();
  };
  const onClick = (event: Event) => {
    if (event.target instanceof Element && event.target.closest('.nav-in-page')) close();
  };
  const onFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget;
    if (next instanceof Node && !menu.contains(next) && !menu.previousElementSibling?.contains(next)) close();
  };
  const wide = window.matchMedia('(min-width: 640px)');
  const onWide = () => {
    if (wide.matches) close();
  };

  menu.addEventListener('click', onClick);
  menu.addEventListener('focusout', onFocusOut);
  wide.addEventListener('change', onWide);
  return () => {
    menu.removeEventListener('click', onClick);
    menu.removeEventListener('focusout', onFocusOut);
    wide.removeEventListener('change', onWide);
  };
}

export function mountPage(root: ParentNode = document): () => void {
  const cleanups: (() => void)[] = [];
  let destroyed = false;

  for (const install of root.querySelectorAll<HTMLElement>('.install')) {
    cleanups.push(mountInstallCommand(install));
  }

  cleanups.push(mountCloudflareAnalytics());

  const menu = root.querySelector<HTMLElement>('.nav-sheet');
  if (menu && 'hidePopover' in menu) cleanups.push(mountMenu(menu));

  // Yield one macrotask so the browser paints the pre-rendered hero HTML + sky gradient first,
  // then immediately initialize the pixel-art canvas.
  const heroScene = root.querySelector<HTMLElement>('.hero-scene');
  let heroTimer = 0;
  if (heroScene) {
    heroTimer = window.setTimeout(() => {
      if (!destroyed) cleanups.push(mountHeroScene(heroScene));
    }, 0);
  }

  const targets = new Map<Element, LazyIsland>();

  const loadIsland = (element: Element) => {
    const island = targets.get(element);
    if (!island) return;
    targets.delete(element);
    observer.unobserve(element);
    void island.load(element as HTMLElement).then((cleanup) => {
      if (destroyed) cleanup();
      else cleanups.push(cleanup);
    });
  };

  // Load a section's island as soon as it nears the viewport...
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) loadIsland(entry.target);
      }
    },
    { rootMargin: '80px 0px' }
  );

  for (const island of LAZY_ISLANDS) {
    const element = root.querySelector(island.selector);
    if (element) {
      targets.set(element, island);
      observer.observe(element);
    }
  }

  // ...but normally sooner: once the page has loaded, use idle time to fetch and
  // mount the remaining islands one at a time, so none of that work (or the flock
  // canvas warm-up) lands on the main thread mid-scroll.
  let cancelIdle = afterLoadIdle(function loadNextWhenIdle() {
    const next = targets.keys().next();
    if (destroyed || next.done) return;
    loadIsland(next.value);
    if (targets.size > 0) cancelIdle = onIdle(loadNextWhenIdle);
  });

  return () => {
    destroyed = true;
    window.clearTimeout(heroTimer);
    cancelIdle();
    observer.disconnect();
    for (const cleanup of cleanups) cleanup();
  };
}

if (typeof document !== 'undefined' && document.getElementById('root')?.hasChildNodes()) {
  mountPage(document);
}
