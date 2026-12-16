import { Marked } from 'marked';
import { pageScript } from './page-script.mjs';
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

function idGenerator() {
  const usedIds = new Map();
  return (text) => {
    const base = slugify(text) || 'section';
    const count = (usedIds.get(base) ?? 0) + 1;
    usedIds.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };
}

/**
 * The contents as nested lists: each heading holds the deeper ones after it.
 * The page script shows the buttons and collapses the lists; without it they
 * stay open.
 */
function renderToc(headings, listId) {
  const depth = Math.min(...headings.map((heading) => heading.depth));
  const groups = [];
  for (const heading of headings) {
    if (heading.depth === depth || groups.length === 0) {
      groups.push({ heading, children: [] });
    } else {
      groups.at(-1).children.push(heading);
    }
  }
  const items = groups.map(({ heading: { id, label, text }, children }) => {
    const link = `<a href="#${id}">${label}</a>`;
    if (children.length === 0) return `<li>${link}</li>`;
    // An underscore, which no heading's id has.
    const childrenId = `toc_${id}`;
    return `<li>
<div class="toc-group">${link}<button type="button" aria-expanded="true" aria-controls="${childrenId}" aria-label="Sections of ${escapeHtml(text)}" hidden></button></div>
${renderToc(children, childrenId)}</li>`;
  });
  const idAttribute = listId ? ` id="${listId}"` : '';
  return `<ol${idAttribute}>\n${items.join('\n')}\n</ol>`;
}

/** The headings whose first paragraph starts with "Status:", with that status. */
function stepsWithStatus(tokens, renderInline) {
  const blocks = tokens.filter(({ type }) => type !== 'space');
  return blocks.flatMap((heading, index) => {
    const next = blocks[index + 1];
    const isStep =
      heading.type === 'heading' &&
      next?.type === 'paragraph' &&
      next.text.startsWith('Status:');
    if (!isStep) return [];
    const status = renderInline(next.text.replace(/^Status:\s*/, ''));
    return [
      {
        ...heading,
        status: status.replace(/^[a-z]/, (letter) => letter.toUpperCase()),
      },
    ];
  });
}

function renderProgress(steps) {
  if (steps.length === 0) return '';
  const items = steps.map(
    ({ id, label, status }) =>
      `<li><a href="#${id}">${label}</a><p>${status}</p></li>`,
  );
  return `<section class="progress" aria-labelledby="progress-title">
  <h2 id="progress-title">Where the project is</h2>
  <ol>
${items.join('\n')}
  </ol>
</section>`;
}

const isLocal = (url) => !/^(#|[a-z][a-z0-9+.-]*:)/i.test(url);

/**
 * Renders one Markdown doc as a self-contained HTML page for non-technical readers.
 * The first H1 becomes the page title, every H2 to H4 goes into the table of contents.
 *
 * `source.linkBase` is where links to other files lead, and `embedImage` turns the
 * path of a local picture into a data URL.
 */
export function renderDoc({ markdown, source, embedImage = (path) => path }) {
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth, id }) {
        const label = this.parser.parseInline(tokens);
        return `<h${depth} id="${id}">${label}</h${depth}>\n`;
      },
    },
    walkTokens(token) {
      if (token.type === 'link' && isLocal(token.href)) {
        token.href = new URL(token.href, source.linkBase).href;
      }
    },
  });
  const renderInline = (text) => marked.parseInline(text);

  const allTokens = marked.lexer(markdown);
  const titleToken = allTokens.find(
    ({ type, depth }) => type === 'heading' && depth === 1,
  );
  const title = titleToken?.text ?? '';
  const tokens = allTokens.filter((token) => token !== titleToken);

  const uniqueId = idGenerator();
  // Headings can also sit inside a quote or a list.
  const headings = [];
  marked.walkTokens(tokens, (token) => {
    if (token.type !== 'heading') return;
    token.id = uniqueId(token.text);
    // Goes inside a link to the heading, so it cannot hold one.
    token.label = renderInline(token.text).replace(/<\/?a\b[^>]*>/g, '');
    headings.push(token);
  });
  marked.walkTokens(tokens, marked.defaults.walkTokens);

  const body = marked
    .parser(tokens, marked.defaults)
    .replace(/\b(src|srcset)="([^"]+)"/g, (attribute, name, url) =>
      isLocal(url) ? `${name}="${embedImage(url)}"` : attribute,
    );
  const toc = renderToc(
    headings.filter(({ depth }) => depth >= 2 && depth <= 4),
  );
  const progress = renderProgress(stepsWithStatus(tokens, renderInline));
  const dirtyNote = source.dirty
    ? `<p class="source-warning">Includes changes not yet saved to the project history.</p>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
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
${progress}
<div class="layout">
  <div class="sidebar">
    <search class="search" hidden>
      <label for="search-input">Search this page</label>
      <input id="search-input" type="search" autocomplete="off">
      <p class="search-count" role="status"></p>
      <ol class="search-results"></ol>
    </search>
    <nav class="toc" aria-label="Contents">
      <details open>
        <summary>Contents</summary>
${toc}
      </details>
    </nav>
  </div>
  <main class="content">
${body}
  </main>
</div>
<script>${pageScript}</script>
</body>
</html>
`;
}
