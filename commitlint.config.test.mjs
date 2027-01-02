import assert from 'node:assert/strict';
import test from 'node:test';
import config from './commitlint.config.mjs';

const dependabot =
  'Co-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>';
const other = 'Co-Authored-By: Someone <someone@example.org>';

function accepts(...trailers) {
  const raw = ['build(deps): update inquirer', '', ...trailers].join('\n');
  return config.plugins[0].rules['no-co-author']({ raw })[0];
}

test('allows the Dependabot trailer GitHub adds on squash', () => {
  assert.ok(accepts(dependabot));
  assert.ok(accepts(dependabot.replace('Co-authored-by', 'Co-Authored-By')));
});

test('rejects other co-authors even alongside Dependabot', () => {
  assert.ok(accepts());
  assert.ok(!accepts(other));
  assert.ok(!accepts(dependabot, other));
  assert.ok(!accepts(other, dependabot));
  assert.ok(!accepts(dependabot.replace('49699333', '123')));
  assert.ok(!accepts(dependabot.replace('dependabot[bot]', 'Someone')));
});
