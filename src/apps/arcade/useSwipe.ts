import { useEffect, useEffectEvent, type RefObject } from 'react';
import type { Action } from '../../games/types.ts';

const DISTANCE = 22;

/** Swiping over the screen turns as well. It does not have to end before the next turn. */
export function useSwipe(
  target: RefObject<HTMLElement | null>,
  onAction: (action: Action) => void,
): void {
  const act = useEffectEvent(onAction);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    let from: { x: number; y: number } | undefined;
    const down = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' || (event.target as Element).closest('button')) return;
      from = { x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (!from) return;
      const x = event.clientX - from.x;
      const y = event.clientY - from.y;
      if (Math.max(Math.abs(x), Math.abs(y)) < DISTANCE) return;
      from = { x: event.clientX, y: event.clientY };
      if (Math.abs(x) > Math.abs(y)) act(x > 0 ? 'right' : 'left');
      else act(y > 0 ? 'down' : 'up');
    };
    const up = () => {
      from = undefined;
    };
    element.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      element.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [target]);
}
