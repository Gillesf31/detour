import { findSections } from './find-sections.mjs';

// Runs in the reader's browser. Without it the page still reads from top to
// bottom, with its whole contents list: only the search box and the buttons that
// expand and collapse the contents are missing.
function startPage(findSections) {
  const contents = document.querySelector('.toc details');
  const phone = matchMedia('(max-width: 899px)');
  if (phone.matches) contents.open = false;

  const isHeading = (element) => /^H[234]$/.test(element.tagName);
  const textUnder = (heading) => {
    const parts = [];
    let next = heading.nextElementSibling;
    while (next && !isHeading(next)) {
      parts.push(next.textContent);
      next = next.nextElementSibling;
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  };
  const sections = Array.from(document.querySelectorAll('.content [id]'))
    .filter(isHeading)
    .map((heading) => ({
      id: heading.id,
      title: heading.textContent,
      text: textUnder(heading),
    }));

  // A group of the contents is open while the reader is in it, until they expand
  // or collapse it themselves: then it stays the way they left it. On a phone
  // the contents are above the text, so a group opening by itself would move it.
  const groups = Array.from(contents.querySelectorAll('.toc-group'), (row) => ({
    button: row.querySelector('button'),
    list: row.nextElementSibling,
    links: Array.from(row.parentElement.querySelectorAll('a')),
    chosen: null,
  }));
  const links = Array.from(contents.querySelectorAll('a'));
  const headings = sections.map(({ id }) => document.getElementById(id));
  const sidebar = document.querySelector('.sidebar');
  let current = null;

  const showGroups = () => {
    for (const { button, list, links, chosen } of groups) {
      const open = chosen ?? (!phone.matches && links.includes(current));
      button.setAttribute('aria-expanded', String(open));
      list.hidden = !open;
    }
  };

  const keepInView = (link) => {
    const box = sidebar.getBoundingClientRect();
    const row = link.getBoundingClientRect();
    if (row.height === 0) return;
    if (row.top < box.top) sidebar.scrollTop -= box.top - row.top;
    if (row.bottom > box.bottom) sidebar.scrollTop += row.bottom - box.bottom;
  };

  const followReader = () => {
    const page = document.documentElement;
    const atEnd = scrollY > 0 && scrollY + innerHeight >= page.scrollHeight - 2;
    const heading = atEnd
      ? headings.at(-1)
      : headings.findLast((h) => h.getBoundingClientRect().top <= 100);
    const link =
      links.find((a) => a.getAttribute('href') === `#${heading?.id}`) ?? null;
    if (link === current) return;
    current?.removeAttribute('aria-current');
    link?.setAttribute('aria-current', 'location');
    current = link;
    showGroups();
    if (link) keepInView(link);
  };

  for (const group of groups) {
    group.button.hidden = false;
    group.button.addEventListener('click', () => {
      group.chosen = group.list.hidden;
      showGroups();
    });
  }
  phone.addEventListener('change', () => {
    contents.open = !phone.matches;
    showGroups();
  });
  showGroups();
  followReader();
  addEventListener('scroll', followReader, { passive: true });

  const search = document.querySelector('.search');
  const input = search.querySelector('input');
  const count = search.querySelector('.search-count');
  const results = search.querySelector('.search-results');

  const resultItem = ({ id, title, excerpt }) => {
    const link = document.createElement('a');
    link.href = `#${id}`;
    link.textContent = title;
    const quote = document.createElement('p');
    quote.textContent = excerpt;
    const item = document.createElement('li');
    item.append(link, quote);
    return item;
  };

  const showResults = () => {
    const searching = input.value.trim() !== '';
    const found = findSections(sections, input.value);
    results.replaceChildren(...found.map(resultItem));
    contents.hidden = searching;
    if (!searching) count.textContent = '';
    else if (found.length === 0) count.textContent = 'No section found';
    else if (found.length === 1) count.textContent = '1 section found';
    else count.textContent = `${found.length} sections found`;
  };

  input.addEventListener('input', showResults);
  search.hidden = false;
}

export const pageScript = `(${startPage})(${findSections});`;
