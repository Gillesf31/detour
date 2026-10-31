export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        // A commit describes the change only, so it names no co-author, in any
        // letter case (Git and GitHub write the trailer differently).
        'no-co-author': ({ raw }) => [
          !/^co-authored-by:/im.test(raw ?? ''),
          'commit message must not have a Co-Authored-By trailer',
        ],
      },
    },
  ],
  rules: {
    'no-co-author': [2, 'always'],
  },
};
