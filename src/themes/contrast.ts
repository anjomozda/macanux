import { defineTheme } from './types.ts';

export default defineTheme({
  id: 'contrast',
  title: 'Contrast',
  summary: 'Sharp and bright, without glow or scanlines',
  colors: {
    background: '#000000',
    surface: '#000000',
    raised: '#0a140a',
    text: '#f1fff2',
    green: '#4dff78',
    bright: '#a6ff9e',
    muted: '#86d992',
    dark: '#3f8f4b',
    error: '#ff8a8a',
    warning: '#ffe08a',
  },
  glow: 0,
  scanlines: 0,
});
