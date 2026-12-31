import nx from '@nx/eslint-plugin';

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: ['**/dist', '**/out-tsc', '**/vitest.config.*.timestamp*'],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'],
          depConstraints: [
            // Scopes: which business area a project belongs to.
            {
              sourceTag: 'scope:website',
              onlyDependOnLibsWithTags: [
                'scope:website',
                'scope:places',
                'scope:suggestions',
                'scope:about',
                'scope:chat',
                'scope:accounts',
                'scope:shared',
              ],
            },
            {
              sourceTag: 'scope:places',
              onlyDependOnLibsWithTags: ['scope:places', 'scope:shared'],
            },
            {
              // Deliberate: suggestions reuse places' domain (kind, coordinates,
              // locale) and may reuse its UI (the map to drop a pin on).
              sourceTag: 'scope:suggestions',
              onlyDependOnLibsWithTags: [
                'scope:suggestions',
                'scope:places',
                'scope:shared',
              ],
            },
            {
              // Deliberate: the chat suggests only published places, so it
              // reuses places' domain (docs/ai-chat-plan.md, decision 1).
              sourceTag: 'scope:chat',
              onlyDependOnLibsWithTags: [
                'scope:chat',
                'scope:places',
                'scope:shared',
              ],
            },
            {
              sourceTag: 'scope:accounts',
              onlyDependOnLibsWithTags: ['scope:accounts', 'scope:shared'],
            },
            {
              sourceTag: 'scope:about',
              onlyDependOnLibsWithTags: ['scope:about', 'scope:shared'],
            },
            {
              sourceTag: 'scope:shared',
              onlyDependOnLibsWithTags: ['scope:shared'],
            },
            // Types: the hexagon's layers, see docs/technical-readme.md.
            // Apps stay thin: they only bootstrap a shell, so another app
            // can reuse it as is.
            {
              sourceTag: 'type:app',
              onlyDependOnLibsWithTags: ['type:shell', 'type:i18n'],
            },
            // The shell is the composition root: it binds ports to adapters.
            {
              sourceTag: 'type:shell',
              onlyDependOnLibsWithTags: [
                'type:feature',
                'type:data-access',
                'type:adapter',
                'type:ui',
                'type:i18n',
              ],
            },
            {
              sourceTag: 'type:feature',
              onlyDependOnLibsWithTags: [
                'type:ui',
                'type:data-access',
                'type:application',
                'type:domain',
                'type:i18n',
                'type:testing',
              ],
            },
            {
              sourceTag: 'type:data-access',
              onlyDependOnLibsWithTags: ['type:application', 'type:domain'],
            },
            {
              sourceTag: 'type:e2e',
              onlyDependOnLibsWithTags: [],
            },
            {
              sourceTag: 'type:ui',
              onlyDependOnLibsWithTags: [
                'type:ui',
                'type:application',
                'type:domain',
                'type:i18n',
              ],
            },
            {
              sourceTag: 'type:adapter',
              onlyDependOnLibsWithTags: ['type:application', 'type:domain'],
            },
            {
              sourceTag: 'type:testing',
              onlyDependOnLibsWithTags: ['type:application', 'type:domain'],
            },
            {
              sourceTag: 'type:application',
              onlyDependOnLibsWithTags: ['type:application', 'type:domain'],
              bannedExternalImports: [
                '@angular/*',
                '@ng-native/*',
                'expo-*',
                'leaflet',
                'maplibre-gl',
                '@maplibre/*',
              ],
            },
            {
              sourceTag: 'type:domain',
              onlyDependOnLibsWithTags: ['type:domain'],
              bannedExternalImports: [
                '@angular/*',
                '@ng-native/*',
                'expo-*',
                'leaflet',
                'maplibre-gl',
                '@maplibre/*',
              ],
            },
            {
              sourceTag: 'type:i18n',
              onlyDependOnLibsWithTags: [],
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      '**/*.ts',
      '**/*.tsx',
      '**/*.cts',
      '**/*.mts',
      '**/*.js',
      '**/*.jsx',
      '**/*.cjs',
      '**/*.mjs',
    ],
    // Override or add rules here
    rules: {
      // Added to @eslint/js recommended in v10, not chosen by us: off until
      // the rethrown errors carry their cause.
      'preserve-caught-error': 'off',
    },
  },
];
