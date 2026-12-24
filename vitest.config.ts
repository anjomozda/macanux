import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['src/**/*.test.{ts,tsx}', 'automation/**/*.test.ts', 'scripts/**/*.test.ts'],
      environment: 'node',
      restoreMocks: true,
      // The tests of the train start many processes, and Windows takes its time with those.
      testTimeout: 20_000,
      coverage: {
        include: ['src/**', 'automation/**'],
        exclude: ['**/*.test.*', 'src/main.tsx'],
      },
    },
  }),
);
