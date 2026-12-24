import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };
import { contentSecurityPolicy, serviceWorker } from './scripts/pwa/plugin.ts';

const git = (command: string): string => {
  try {
    return execSync(`git ${command}`, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'unknown';
  }
};

export default defineConfig({
  // Relative URLs let one build work both at a domain root and below /macanux/.
  base: './',
  plugins: [react(), contentSecurityPolicy(), serviceWorker()],
  define: {
    __VERSION__: JSON.stringify(pkg.version),
    __BUILD_ID__: JSON.stringify(git('rev-parse --short HEAD')),
    __BUILD_DATE__: JSON.stringify(git('log -1 --format=%cI')),
  },
  build: {
    target: 'es2023',
    assetsInlineLimit: 0,
  },
});
