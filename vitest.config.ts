import path from 'path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.ts'],
    include: ['src/__tests__/**/*.test.ts', 'src/__tests__/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      reportOnFailure: true,
      reporter: ['text', 'json-summary', 'html'],
      include: [
        'src/helpers/**/*.ts',
        'src/hooks/**/*.ts',
        'src/lib/**/*.ts',
      ],
      thresholds: {
        statements: 90,
        branches: 83,
        functions: 92,
        lines: 91,
        'src/hooks/useHistory.ts': { lines: 90 },
      },
    },
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
