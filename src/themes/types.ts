import type { Color } from '../terminal/ansi.ts';

export interface Theme {
  id: string;
  title: string;
  summary: string;
  colors: Record<Color | 'background' | 'surface' | 'raised', string>;
  /** Strength of the light around letters. 0 switches it off for this theme. */
  glow: number;
  /** Themes that already are high contrast do not want scanlines over them. */
  scanlines: number;
}

export const defineTheme = (theme: Theme): Theme => theme;
