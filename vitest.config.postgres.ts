import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['test/**/*.postgres-spec.ts'],
    fileParallelism: false,
  },
});
