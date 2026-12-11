// Writes the website's pages into a build the Angular compiler made, without
// compiling anything:
// `node tools/site/render.mjs <build> <places.json> [<photos>] [<flags.json>]
// [<about.json>]`.
// <build> holds `server/server.mjs` (apps/website/src/server.ts, compiled) and
// `browser/`, the site to publish. Into `browser/` go:
// - one index.html per page, rendered by the server bundle with these places
//   and the About text, the About page included when there is one;
// - data/places.json, the same places, which the app fetches in the browser;
// - data/flags.json, the feature flags, a copy of the flags file when given
//   one (pull-flags.mjs writes it from Directus), and none otherwise
//   (`{}`: every flag takes its fallback, docs/feature-flags-plan.md);
// - data/about.json, the About text, a copy of the About file when it
//   exists, which pull-about.mjs writes from Directus, and none otherwise
//   (a build from a places file alone: the page then shows its title from
//   the translations);
// - the places' photos, when given their folder, laid out from the website
//   root as pull-places writes them (`places/<id>.webp`). With no place,
//   pull-places makes no such folder, and there is nothing to copy;
// - sitemap.xml, from those pages' own <head>, leaving out the ones that
//   ask not to be listed (`noindex`);
// - index.html, the app shell for the home page and any address without a
//   page: most static hosts serve it there.
// Every page and the app shell carry the unlocked areas of these places in
// their <head> (`unlockedAreasTagOf`), so the map shows them before the
// places arrive, and when they fail to (docs/unlocking-areas.md, rule 7).
// It replaces the pages of an earlier render, and its photos when given a
// photos folder. It stops at the first page the app does not answer with the
// page itself, and names it.
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isListed, pageLinks, sitemapXml } from './sitemap.mjs';

/** Renders every page of `places`; resolves to how many it wrote. */
export async function renderSite(
  build,
  placesFile,
  photos,
  flagsFile,
  aboutFile,
) {
  const site = join(build, 'browser');
  const places = JSON.parse(readFileSync(placesFile, 'utf8'));
  const about =
    aboutFile && existsSync(aboutFile)
      ? JSON.parse(readFileSync(aboutFile, 'utf8'))
      : null;
  const { pagesOf, render, unlockedAreasTagOf } = await import(
    pathToFileURL(resolve(build, 'server', 'server.mjs')).href
  );

  const paths = await pagesOf(places);
  const carrying = withHeadTag(await unlockedAreasTagOf(places));
  // The pages of an earlier render: a place taken off the website leaves none.
  for (const folder of new Set(paths.map((path) => path.split('/')[1]))) {
    if (folder) rmSync(join(site, folder), { recursive: true, force: true });
  }
  const pages = [];
  for (const path of paths) {
    const { html, links } = await pageAt(path, () =>
      render(path, places, about),
    );
    mkdirSync(join(site, path), { recursive: true });
    writeFileSync(join(site, path, 'index.html'), carrying(html, path));
    if (isListed(html)) pages.push(links);
  }
  for (const folder of photos && existsSync(photos)
    ? readdirSync(photos)
    : []) {
    rmSync(join(site, folder), { recursive: true, force: true });
    cpSync(join(photos, folder), join(site, folder), { recursive: true });
  }
  mkdirSync(join(site, 'data'), { recursive: true });
  copyFileSync(placesFile, join(site, 'data', 'places.json'));
  if (flagsFile) {
    copyFileSync(flagsFile, join(site, 'data', 'flags.json'));
  } else {
    writeFileSync(join(site, 'data', 'flags.json'), JSON.stringify({}));
  }
  if (about) {
    copyFileSync(aboutFile, join(site, 'data', 'about.json'));
  } else {
    rmSync(join(site, 'data', 'about.json'), { force: true });
  }
  writeFileSync(join(site, 'sitemap.xml'), sitemapXml(pages));
  writeFileSync(
    join(site, 'index.html'),
    carrying(readFileSync(join(site, 'index.csr.html'), 'utf8'), 'app shell'),
  );
  return paths.length;
}

/** Puts a tag at the end of a page's <head>; `what` names the page if it has none. */
function withHeadTag(tag) {
  return (html, what) => {
    if (!html.includes('</head>')) throw new Error(`${what}: no </head>`);
    return html.replace('</head>', `${tag}</head>`);
  };
}

/** The page's HTML and the links in its <head>, or an error that names the page. */
async function pageAt(path, render) {
  const response = await render();
  if (!response) throw new Error(`${path}: no page at this address`);
  // A redirect means the app does not show this page: a place it cannot find.
  if (response.status !== 200) throw new Error(`${path}: ${response.status}`);
  const html = await response.text();
  try {
    return { html, links: pageLinks(html) };
  } catch (error) {
    // The app shell, for an address the server does not render.
    throw new Error(`${path}: ${error.message}`);
  }
}

// Through a link too: Node gives this file's real path, not the one typed.
if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [build, placesFile, photos, flagsFile, aboutFile] =
    process.argv.slice(2);
  try {
    const count = await renderSite(
      build,
      placesFile,
      photos,
      flagsFile,
      aboutFile,
    );
    console.log(
      `${count} pages, their places, flags.json, sitemap.xml and index.html in ${build}/browser`,
    );
  } catch (error) {
    // Caught, so Node does not print a line of the compiled bundle first.
    console.error(error);
    process.exitCode = 1;
  }
}
