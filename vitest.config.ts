import { defineConfig } from 'vitest/config';

// Vi kör server-tester i node-miljö och client-tester i jsdom genom
// per-fil directive: `// @vitest-environment jsdom` överst i filen.
export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 10_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}', 'server/**/*.ts'],
      exclude: ['**/*.test.ts', '**/*.test.tsx', '**/__tests__/**'],
    },
  },
});
