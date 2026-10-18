import { Marked } from 'marked';
import { styles } from './styles.mjs';

const htmlEntities = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (char) => htmlEntities[char]);

const slugify = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Renders one Markdown doc as a self-contained HTML page for non-technical readers.
 * The first H1 becomes the page title, every H2 goes into the table of contents.
 */
export function renderDoc({ markdown, source }) {
  let title = '';
  const toc = [];
  const usedIds = new Map();

  const uniqueId = (text) => {
    const base = slugify(text) || 'section';
    const count = (usedIds.get(base) ?? 0) + 1;
    usedIds.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };

  const marked = new Marked({
    renderer: {
      heading({ tokens, depth, text }) {
        const label = this.parser.parseInline(tokens);
        if (depth === 1 && !title) {
          title = text;
          return '';
        }
        const id = uniqueId(text);
        if (depth === 2) toc.push({ id, label });
        return `<h${depth} id="${id}">${label}</h${depth}>\n`;
      },
    },
  });

  const body = marked.parse(markdown);
  const tocItems = toc
    .map(({ id, label }) => `<li><a href="#${id}">${label}</a></li>`)
    .join('\n');
  const dirtyNote = source.dirty
    ? `<p class="source-warning">Includes changes not yet saved to the project history.</p>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${styles}</style>
</head>
<body>
<header class="page-header">
  <div class="page-header-inner">
    <p class="eyebrow">Product documentation</p>
    <h1>${escapeHtml(title)}</h1>
    <p class="source">
      Written from <a href="${source.url}"><code>${escapeHtml(source.path)}</code></a>,
      version <code>${escapeHtml(source.commit)}</code> of ${escapeHtml(source.date)}.
    </p>
    ${dirtyNote}
  </div>
</header>
<div class="layout">
  <nav class="toc" aria-label="Contents">
    <details open>
      <summary>Contents</summary>
      <ol>
${tocItems}
      </ol>
    </details>
  </nav>
  <main class="content">
${body}
  </main>
</div>
</body>
</html>
`;
}
