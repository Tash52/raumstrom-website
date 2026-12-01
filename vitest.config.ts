import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Same reason as astro.config.mjs: keep the cache out of a possibly shared node_modules/.
  cacheDir: '.cache/vite',
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    testTimeout: 20_000,
  },
});
