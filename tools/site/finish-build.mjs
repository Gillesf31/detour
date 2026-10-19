// Finishes the static site after the Angular build:
// `node tools/site/finish-build.mjs dist/apps/web`.
// - sitemap.xml, from the prerendered pages' own <head>;
// - index.html, the app shell for the home page and any address that was
//   not prerendered: most static hosts serve it there.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pageLinks, sitemapXml } from './sitemap.mjs';

const [dist] = process.argv.slice(2);
const browser = join(dist, 'browser');
const { routes } = JSON.parse(
  readFileSync(join(dist, 'prerendered-routes.json'), 'utf8'),
);

const pages = Object.keys(routes).map((route) =>
  pageLinks(readFileSync(join(browser, route, 'index.html'), 'utf8')),
);
writeFileSync(join(browser, 'sitemap.xml'), sitemapXml(pages));
copyFileSync(join(browser, 'index.csr.html'), join(browser, 'index.html'));

console.log(`sitemap.xml: ${pages.length} pages; index.html: app shell`);
