import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text'],
      include: ['src/lib/**'],
      thresholds: { statements: 68, branches: 68, functions: 56, lines: 72 },
    },
    environment: 'node',
  },
});
