import { useEffect, useEffectEvent } from 'react';

export const MODIFIERS = ['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn'];

/** Any key or tap. The key does nothing else, so that "any key" never types a letter. */
export function useAnyKey(action: () => void, delay = 0, enabled = true): void {
  const run = useEffectEvent(action);
  useEffect(() => {
    if (!enabled) return;
    const ready = performance.now() + delay;
    const press = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        // Somebody may only be taking a screenshot or switching windows.
        if (MODIFIERS.includes(event.key) || event.metaKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.repeat) return;
      }
      if (performance.now() >= ready) run();
    };
    window.addEventListener('keydown', press, { capture: true });
    window.addEventListener('pointerup', press);
    return () => {
      window.removeEventListener('keydown', press, { capture: true });
      window.removeEventListener('pointerup', press);
    };
  }, [delay, enabled]);
}
