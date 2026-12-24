import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'automation/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    restoreMocks: true,
    coverage: {
      include: ['src/**', 'automation/**'],
      exclude: ['**/*.test.*', 'src/main.tsx'],
    },
  },
});
