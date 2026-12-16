import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSections } from './find-sections.mjs';

const sections = [
  { title: 'See a place', text: 'Photos, tips and the région it is in.' },
  { title: 'Searching', text: 'Type the name of a place to find it.' },
  { title: 'Moderation', text: 'A content manager reviews each suggestion.' },
];
const titles = (query) => findSections(sections, query).map((s) => s.title);

test('finds the sections that hold every word typed, in any order', () => {
  assert.deepEqual(titles('suggestion content'), ['Moderation']);
  assert.deepEqual(titles('suggestion photos'), []);
});

test('ignores capitals and accents', () => {
  assert.deepEqual(titles('REGION'), ['See a place']);
  assert.deepEqual(titles('modération'), ['Moderation']);
});

test('puts the sections whose title matches first', () => {
  assert.deepEqual(
    findSections(
      [
        { title: 'Searching', text: 'Type the name of a place.' },
        { title: 'See a place', text: 'Photos.' },
      ],
      'place',
    ).map((s) => s.title),
    ['See a place', 'Searching'],
  );
});

test('finds nothing while the box is empty', () => {
  assert.deepEqual(titles('  '), []);
});

test('quotes the text around the first word found', () => {
  const text = `${'before '.repeat(30)}the moderator${' after'.repeat(30)}`;
  const [{ excerpt }] = findSections([{ title: 'T', text }], 'moderator');
  assert.match(excerpt, /^….*the moderator.*…$/);
  assert.ok(excerpt.length < 170, `${excerpt.length} characters`);
});

test('quotes the start of the text when only the title matches', () => {
  const [{ excerpt }] = findSections(sections, 'searching');
  assert.equal(excerpt, 'Type the name of a place to find it.');
});

test('never cuts a word in half in the quote', () => {
  const text = `${'alpha '.repeat(40)}moderator ${'omega '.repeat(40)}`.trim();
  const [{ excerpt }] = findSections([{ title: 'T', text }], 'moderator');
  const words = new Set(excerpt.replaceAll('…', '').split(' '));
  assert.deepEqual([...words], ['alpha', 'moderator', 'omega']);
});

test('quotes a word longer than the quote in full', () => {
  const word = 'a'.repeat(150);
  const [{ excerpt }] = findSections(
    [{ title: 'T', text: `${word} end ${'more '.repeat(40)}` }],
    word,
  );
  assert.ok(excerpt.includes(word), excerpt);
});
