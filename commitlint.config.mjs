// GitHub adds this identity when squashing a Dependabot pull request.
const dependabot =
  'dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>';

export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'no-co-author': ({ raw = '' }) => [
          raw.split(/\r?\n/).every((line) => {
            const trailer = /^co-authored-by:(.*)$/i.exec(line);
            return !trailer || trailer[1].trim() === dependabot;
          }),
          'Only Dependabot is allowed in a Co-Authored-By trailer',
        ],
      },
    },
  ],
  rules: {
    'no-co-author': [2, 'always'],
  },
};
