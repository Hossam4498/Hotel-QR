import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Use node environment for unit tests (no Cloudflare bindings needed)
    environment: 'node',
    // Test file patterns
    include: ['src/__tests__/**/*.test.ts'],
    // Global test timeout
    testTimeout: 10000,
    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/lib/**', 'src/middleware/**', 'src/validators/**'],
      exclude: ['src/__tests__/**', 'src/types/**'],
      thresholds: {
        // Target 80% coverage on critical modules
        lines: 70,
        functions: 70,
        branches: 60,
        statements: 70,
      },
    },
  },
})
