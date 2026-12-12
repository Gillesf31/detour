import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
  resolve: {
    tsconfigPaths: true,
  },
  root: import.meta.dirname,
  cacheDir:
    '../../../../../node_modules/.vite/libs/website/about/adapters/directus',
  test: {
    name: 'about-adapters-directus',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory:
        '../../../../../coverage/libs/website/about/adapters/directus',
      provider: 'v8' as const,
    },
  },
}));
