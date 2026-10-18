export default {
  '*.{ts,mts,js,mjs,html}': [
    'eslint --flag v10_config_lookup_from_file --fix',
    'prettier --write',
  ],
  '*.{json,md,css,yaml,yml}': 'prettier --write',
};
