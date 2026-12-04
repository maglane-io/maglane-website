/** Observe when an element is on screen, page is visible, and reduced motion is off. */
export function observeAnimateInView(element: Element, onChange: (active: boolean) => void): () => void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let intersecting = false;
  let lastActive: boolean | null = null;

  const update = () => {
    const active = intersecting && !reducedMotion.matches && !document.hidden;
    if (active !== lastActive) {
      lastActive = active;
      onChange(active);
    }
  };

  const observer = new IntersectionObserver(([entry]) => {
    intersecting = Boolean(entry?.isIntersecting);
    update();
  });
  observer.observe(element);
  reducedMotion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);

  return () => {
    observer.disconnect();
    reducedMotion.removeEventListener('change', update);
    document.removeEventListener('visibilitychange', update);
  };
}
