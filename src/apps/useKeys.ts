import { useEffect, useEffectEvent } from 'react';

/** Keys for a whole app. Return true when the key was used. */
export function useKeys(enabled: boolean, handle: (event: KeyboardEvent) => boolean | void): void {
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    if (handle(event)) event.preventDefault();
  });
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: KeyboardEvent) => press(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [enabled]);
}
