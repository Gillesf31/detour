export default {
  '*.{ts,mts,js,mjs,html}': ['eslint --fix', 'prettier --write'],
  '*.{json,md,css,yaml,yml}': 'prettier --write',
};
