import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir:
    '../../../../../node_modules/.vite/libs/website/accounts/adapters/cognito',
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: 'accounts-adapters-cognito',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory:
        '../../../../../coverage/libs/website/accounts/adapters/cognito',
      provider: 'v8' as const,
    },
  },
}));
