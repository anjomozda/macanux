import { defineTheme } from './types.ts';

export default defineTheme({
  id: 'moss',
  title: 'Moss',
  summary: 'Softer and dimmer, for long nights',
  colors: {
    background: '#050805',
    surface: '#080d08',
    raised: '#0d150d',
    text: '#a9c9ab',
    green: '#6fbf73',
    bright: '#93dd8f',
    muted: '#5a8f5c',
    dark: '#2f5331',
    error: '#e07a6b',
    warning: '#d9bd72',
  },
  glow: 0.25,
  scanlines: 0.4,
});
