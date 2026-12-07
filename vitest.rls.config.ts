import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['supabase/tests/rls/**/*.test.ts'],
    testTimeout: 30000,
  },
});
