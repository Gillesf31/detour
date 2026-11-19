import tailwindcss from '@tailwindcss/postcss';
import type { StorybookConfig } from '@storybook/angular';

interface PostcssOptions {
  (loader: unknown): { plugins: unknown[] };
  config?: boolean;
}

interface Rule {
  rules?: Rule[];
  oneOf?: Rule[];
  use?: { loader?: string; options?: { postcssOptions?: PostcssOptions } }[];
}

/**
 * Runs Tailwind on the site's styles.css. The site's build reads
 * apps/website/.postcssrc.json, but Angular's webpack build, which Storybook
 * uses, only looks for one in this lib and at the workspace root.
 */
function addTailwind(rules: readonly Rule[]): void {
  for (const rule of rules) {
    addTailwind(rule.rules ?? []);
    addTailwind(rule.oneOf ?? []);
    for (const use of Array.isArray(rule.use) ? rule.use : []) {
      const angular = use.options?.postcssOptions;
      if (!use.loader?.includes('postcss-loader') || !angular) continue;
      const withTailwind: PostcssOptions = (loader) => {
        const options = angular(loader);
        return {
          ...options,
          // Angular's own plugin then finds Leaflet's images next to leaflet.css.
          plugins: [
            ...options.plugins,
            tailwindcss({ transformAssetUrls: false }),
          ],
        };
      };
      // Keeps postcss-loader from looking for a config file of its own.
      withTailwind.config = angular.config;
      use.options = { ...use.options, postcssOptions: withTailwind };
    }
  }
}

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.ts'],
  addons: [],
  // The site's own photos (places/round-top.webp…), so stories never fetch
  // the network.
  staticDirs: ['../../../../../apps/website/public'],
  framework: {
    name: '@storybook/angular',
    options: {},
  },
  features: {
    // The canvas is the site's surface colour, set by the theme global in
    // preview.ts: Storybook's own backgrounds would hide it.
    backgrounds: false,
  },
  webpackFinal: (webpack) => {
    addTailwind((webpack.module?.rules ?? []) as Rule[]);
    return webpack;
  },
};

export default config;
