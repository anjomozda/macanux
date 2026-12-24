import { useEffect } from 'react';

/** Keeps the prompt above the keyboard of a phone, which not every browser does by itself. */
export function useViewport(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const { style } = document.documentElement;
    const resize = () => {
      // Zoomed in with two fingers, the page has to stay as large as it is.
      if (viewport.scale > 1.01) return;
      style.setProperty('--app-height', `${Math.round(viewport.height)}px`);
      if (window.scrollY > 0) window.scrollTo(0, 0);
    };
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
    };
  }, []);
}
