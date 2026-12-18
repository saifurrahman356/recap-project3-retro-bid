import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    fileParallelism: false,
    env: {
      DATABASE_URL: 'postgres://postgres:postgres@localhost:5433/retrobid_test',
      JWT_SECRET: 'a-test-secret-that-is-long-enough-for-hs256',
      TZ: 'Europe/Berlin',
    },
  },
});
