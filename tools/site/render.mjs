// Writes the website's pages into a build the Angular compiler made, without
// compiling anything: `node tools/site/render.mjs <build> <places.json>`.
// <build> holds `server/server.mjs` (apps/web/src/server.ts, compiled) and
// `browser/`, the site to publish. Into `browser/` go:
// - one index.html per page, rendered by the server bundle with these places;
// - sitemap.xml, from those pages' own <head>;
// - index.html, the app shell for the home page and any address without a
//   page: most static hosts serve it there.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pageLinks, sitemapXml } from './sitemap.mjs';

/** Renders every page of `places`; resolves to how many it wrote. */
export async function renderSite(build, placesFile) {
  const site = join(build, 'browser');
  const places = JSON.parse(readFileSync(placesFile, 'utf8'));
  const { pagesOf, render } = await import(
    pathToFileURL(resolve(build, 'server', 'server.mjs')).href
  );

  const pages = [];
  for (const path of pagesOf(places)) {
    const html = await pageAt(path, render);
    mkdirSync(join(site, path), { recursive: true });
    writeFileSync(join(site, path, 'index.html'), html);
    pages.push(pageLinks(html));
  }
  writeFileSync(join(site, 'sitemap.xml'), sitemapXml(pages));
  copyFileSync(join(site, 'index.csr.html'), join(site, 'index.html'));
  return pages.length;
}

/** The page's HTML, or an error that names the page. */
async function pageAt(path, render) {
  const response = await render(path);
  if (!response) throw new Error(`${path}: no page at this address`);
  // A redirect means the app does not show this page: a place it cannot find.
  if (response.status !== 200) throw new Error(`${path}: ${response.status}`);
  return response.text();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [build, placesFile] = process.argv.slice(2);
  const count = await renderSite(build, placesFile);
  console.log(`${count} pages, sitemap.xml and index.html in ${build}/browser`);
}
