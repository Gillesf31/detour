// Sitemap of the prerendered site, built from what each page declares in its
// <head>, so the sitemap, canonical addresses and hreflang never disagree.

function attributes(tag) {
  return Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [
      name,
      value,
    ]),
  );
}

/** The canonical address and language alternates in a page's <head>. */
export function pageLinks(html) {
  const head = html.slice(0, html.indexOf('</head>'));
  const links = [...head.matchAll(/<link\b[^>]*>/g)].map(([tag]) =>
    attributes(tag),
  );
  const canonical = links.find((link) => link.rel === 'canonical')?.href;
  if (!canonical) throw new Error('Page has no canonical address');
  return {
    canonical,
    alternates: links
      .filter((link) => link.rel === 'alternate' && link.hreflang)
      .map(({ hreflang, href }) => ({ hreflang, href })),
  };
}

/**
 * Whether a page wants search engines to list it: not when its <head> says
 * `noindex`, as a page with nothing to find does (docs/seo-aeo.md, R7).
 */
export function isListed(html) {
  const head = html.slice(0, html.indexOf('</head>'));
  return ![...head.matchAll(/<meta\b[^>]*>/g)]
    .map(([tag]) => attributes(tag))
    .some(
      ({ name, content }) =>
        name === 'robots' && /\bnoindex\b/.test(content ?? ''),
    );
}

const escape = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** One <url> per page, with its alternates, sorted by address. */
export function sitemapXml(pages) {
  const urls = [...pages]
    .sort((a, b) => a.canonical.localeCompare(b.canonical))
    .map(({ canonical, alternates }) =>
      [
        '  <url>',
        `    <loc>${escape(canonical)}</loc>`,
        ...alternates.map(
          ({ hreflang, href }) =>
            `    <xhtml:link rel="alternate" hreflang="${escape(hreflang)}" href="${escape(href)}"/>`,
        ),
        '  </url>',
      ].join('\n'),
    );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
