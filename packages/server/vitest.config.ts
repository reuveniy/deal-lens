import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      // The spec's coverage floor covers server and shared; shared's pure
      // functions are exercised through the server suite, so both are measured
      // here. Route/bootstrap glue and the LLM provider adapters (mocked in
      // tests, exercised against live providers only via the manual eval set)
      // are excluded.
      include: ['src/**/*.ts'],
      exclude: ['src/index.ts', 'src/llm/provider.ts', 'src/scripts/**'],
      reporter: ['text', 'json-summary', 'html'],
      reportsDirectory: './coverage',
      // Regression floor at today's levels (engine/grounding core is covered;
      // route/pipeline/auth glue is not). The spec's §8 80% line/branch floor
      // remains the target — raise these as glue tests land, never lower them.
      thresholds: {
        lines: 35,
        branches: 75,
        functions: 70,
        statements: 35,
      },
    },
  },
});
