import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['src/**/*.test.{ts,tsx}', 'automation/**/*.test.ts', 'scripts/**/*.test.ts'],
      environment: 'node',
      restoreMocks: true,
      coverage: {
        include: ['src/**', 'automation/**'],
        exclude: ['**/*.test.*', 'src/main.tsx'],
      },
    },
  }),
);
