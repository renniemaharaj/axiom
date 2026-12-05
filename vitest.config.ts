import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/lib/engine/**/*.ts', 'src/lib/workspace/**/*.ts', 'src/lib/stores/**/*.ts'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});
