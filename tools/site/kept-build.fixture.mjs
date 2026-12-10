// For the tests of tools/site: a kept build small enough to make in a
// temporary folder, away from any node_modules.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// A tiny stand-in for the server bundle the Angular build keeps: the same
// two exports as apps/website/src/server.ts.
const serverBundle = `
export const pagesOf = (places, about) => [
  '/fr',
  ...places.map(({ id }) => '/fr/lieux/' + id),
  ...(about ? ['/fr/a-propos'] : []),
];
export const unlockedAreasTagOf = async (places) =>
  '<meta name="detour:unlocked-areas" content="' +
  [...new Set(places.map(({ area }) => area).filter(Boolean))].join('|') +
  '">';
export async function render(path, places, about) {
  if (path === '/fr') return page(path, places.length + ' places');
  if (path === '/fr/a-propos') return page(path, about.fr.title);
  const place = places.find(({ id }) => path.endsWith('/' + id));
  if (place.id === 'no-route') return null;
  if (place.id === 'no-head') return new Response('<html>app shell</html>');
  if (place.id === 'unlisted') {
    return page(path, place.name, '<meta name="robots" content="noindex">');
  }
  if (!place.name) {
    return new Response(null, { status: 302, headers: { location: '/fr' } });
  }
  return page(path, place.name);
}
const page = (path, text, head = '') =>
  new Response(
    '<html><head>' + head + '<link rel="canonical" href="https://detour.test' +
      path + '"></head><body>' + text + '</body></html>',
  );
`;

/** A kept build, and a places file with these places. */
export function keptBuild(places) {
  const build = mkdtempSync(join(tmpdir(), 'build-'));
  mkdirSync(join(build, 'server'));
  mkdirSync(join(build, 'browser'));
  writeFileSync(join(build, 'server', 'server.mjs'), serverBundle);
  writeFileSync(
    join(build, 'browser', 'index.csr.html'),
    '<html><head></head><body>app shell</body></html>',
  );
  const placesFile = join(build, 'places.json');
  writeFileSync(placesFile, JSON.stringify(places));
  return { build, placesFile, site: join(build, 'browser') };
}
