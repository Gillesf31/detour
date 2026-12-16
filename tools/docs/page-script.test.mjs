import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderDoc } from './render-doc.mjs';

const markdown = `# T

## Visitors

### The map

Pins on a map.

### A place

Photos and tips.

## Roadmap

Accounts come later.

> ### A quote
>
> Said by a visitor.
`;
const source = {
  path: 'docs/t.md',
  commit: 'abc1234',
  date: '2026-12-15',
  url: 'https://example.com/t.md',
  linkBase: 'https://example.com/',
  dirty: false,
};

/** Opens the page as a browser does, its script included. jsdom has no layout:
 * `reading` says which heading is at the top of the screen. */
function openPage({ phone = false } = {}) {
  let reading = null;
  const screen = Object.assign(new EventTarget(), { matches: phone });
  const { window } = new JSDOM(renderDoc({ markdown, source }), {
    runScripts: 'dangerously',
    beforeParse(window) {
      window.matchMedia = () => screen;
      window.Element.prototype.getBoundingClientRect = function () {
        const ids = ['visitors', 'the-map', 'a-place', 'roadmap', 'a-quote'];
        const isPast = reading && ids.indexOf(this.id) <= ids.indexOf(reading);
        return { top: isPast ? 0 : 1000, bottom: 0, height: 0 };
      };
      Object.defineProperty(window.HTMLElement.prototype, 'scrollHeight', {
        value: 100000,
      });
    },
  });
  const { document } = window;
  const group = document.querySelector('[aria-controls="toc_visitors"]');
  return {
    document,
    group,
    isOpen: () => {
      const open = !document.getElementById('toc_visitors').hidden;
      assert.equal(group.getAttribute('aria-expanded'), String(open));
      return open;
    },
    read: (id) => {
      reading = id;
      window.dispatchEvent(new window.Event('scroll'));
    },
    turnInto: ({ phone }) => {
      screen.matches = phone;
      screen.dispatchEvent(new Event('change'));
    },
    search: (text) => {
      const input = document.querySelector('.search input');
      input.value = text;
      input.dispatchEvent(new window.Event('input'));
    },
    results: () =>
      Array.from(document.querySelectorAll('.search-results a'), (a) => [
        a.textContent,
        a.getAttribute('href'),
      ]),
  };
}

test('starts with the groups collapsed, and their button opens and closes them', () => {
  const page = openPage();
  assert.equal(page.group.hidden, false);
  assert.equal(page.isOpen(), false);
  page.group.click();
  assert.equal(page.isOpen(), true);
  page.group.click();
  assert.equal(page.isOpen(), false);
});

test('opens the group being read, marks the section, and closes it after', () => {
  const page = openPage();
  page.read('the-map');
  assert.equal(page.isOpen(), true);
  const current = page.document.querySelectorAll('.toc [aria-current]');
  assert.deepEqual(
    Array.from(current, (a) => a.textContent),
    ['The map'],
  );
  page.read('roadmap');
  assert.equal(page.isOpen(), false);
});

test('leaves a group the way the reader put it', () => {
  const page = openPage();
  page.read('the-map');
  page.group.click();
  page.read('a-place');
  assert.equal(page.isOpen(), false);
});

test('never opens a group by itself on a phone, where it would push the text down', () => {
  const page = openPage({ phone: true });
  assert.equal(page.document.querySelector('.toc details').open, false);
  page.read('the-map');
  assert.equal(page.isOpen(), false);
  page.group.click();
  assert.equal(page.isOpen(), true);
  page.read('roadmap');
  assert.equal(page.isOpen(), true);
});

test('shows the sections found in place of the contents, then the contents again', () => {
  const page = openPage();
  const contents = page.document.querySelector('.toc details');
  const count = page.document.querySelector('.search-count');
  assert.equal(page.document.querySelector('.search').hidden, false);

  page.search('photos');
  assert.deepEqual(page.results(), [['A place', '#a-place']]);
  assert.equal(count.textContent, '1 section found');
  assert.equal(contents.hidden, true);

  page.search('nothing like this');
  assert.deepEqual(page.results(), []);
  assert.equal(count.textContent, 'No section found');

  page.search('');
  assert.equal(count.textContent, '');
  assert.equal(contents.hidden, false);
});

test('finds a section inside a quote', () => {
  const page = openPage();
  page.search('said');
  assert.deepEqual(page.results(), [
    ['Roadmap', '#roadmap'],
    ['A quote', '#a-quote'],
  ]);
});

test('follows the reader again when a phone-sized window is widened', () => {
  const page = openPage({ phone: true });
  page.read('the-map');
  page.turnInto({ phone: false });
  assert.equal(page.document.querySelector('.toc details').open, true);
  assert.equal(page.isOpen(), true);
});
