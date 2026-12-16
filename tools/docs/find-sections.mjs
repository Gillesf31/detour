/**
 * Finds the sections that hold every word of the query, title matches first.
 * Capitals and accents don't count. Runs inside the page, which gets its source
 * as text (see page-script.mjs): it must not use anything declared outside it.
 */
export function findSections(sections, query) {
  const excerptLength = 140;
  // Letter by letter, so a position in the folded text is the same in the text.
  const fold = (text) =>
    Array.from(text.normalize('NFC').split(''), (char) =>
      char.normalize('NFD').charAt(0).toLowerCase().charAt(0),
    ).join('');

  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const excerptOf = (text) => {
    const found = words
      .map((word) => fold(text).indexOf(word))
      .filter((index) => index >= 0);
    const first = found.length > 0 ? Math.min(...found) : 0;
    const composed = text.normalize('NFC');
    const from = first - excerptLength / 2;
    const start = from <= 0 ? 0 : composed.lastIndexOf(' ', from) + 1;
    const limit = start + excerptLength;
    const wordEnd = composed.indexOf(' ', first);
    const end =
      limit >= composed.length || wordEnd === -1
        ? composed.length
        : Math.max(composed.lastIndexOf(' ', limit), wordEnd);
    return (
      (start > 0 ? '…' : '') +
      composed.slice(start, end).trim() +
      (end < composed.length ? '…' : '')
    );
  };

  const matches = (text) => words.every((word) => fold(text).includes(word));
  const found = sections.filter(({ title, text }) =>
    matches(`${title} ${text}`),
  );
  return [
    ...found.filter(({ title }) => matches(title)),
    ...found.filter(({ title }) => !matches(title)),
  ].map((section) => ({ ...section, excerpt: excerptOf(section.text) }));
}
