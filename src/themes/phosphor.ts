import { defineTheme } from './types.ts';

export default defineTheme({
  id: 'phosphor',
  title: 'Phosphor',
  summary: 'The green Macanux was found with',
  colors: {
    background: '#000000',
    surface: '#030703',
    raised: '#071007',
    text: '#b6ffbf',
    green: '#00ff41',
    bright: '#39ff14',
    muted: '#00a015',
    dark: '#005c08',
    error: '#ff4545',
    warning: '#ffd166',
  },
  glow: 1,
  scanlines: 1,
});
