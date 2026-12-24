export interface Size {
  columns: number;
  rows: number;
}

/** How many characters fit into an element that uses the terminal font. */
export function measure(element: HTMLElement): Size | undefined {
  // A hidden element has no size, and asking for one would shrink the terminal to nothing.
  if (element.clientWidth === 0) return undefined;
  const probe = document.createElement('span');
  probe.textContent = '0'.repeat(100);
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
  element.append(probe);
  const character = probe.getBoundingClientRect().width / 100;
  probe.remove();
  const style = getComputedStyle(element);
  const padding = (side: 'Left' | 'Right') => Number.parseFloat(style[`padding${side}`]);
  const width = element.clientWidth - padding('Left') - padding('Right');
  return {
    columns: Math.max(20, Math.floor(width / character)),
    rows: Math.max(4, Math.floor(element.clientHeight / Number.parseFloat(style.lineHeight))),
  };
}
