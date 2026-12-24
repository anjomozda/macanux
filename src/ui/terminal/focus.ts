/** The text field of the terminal that is in front. */
export const activeField = (): HTMLTextAreaElement | null =>
  document.querySelector('[data-session="active"] textarea[data-field]');

export const focusTerminal = (): void => activeField()?.focus({ preventScroll: true });

export const isTouch = (): boolean => matchMedia('(pointer: coarse)').matches;
