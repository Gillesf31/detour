// Serves the built site like a static host with clean addresses: /fr serves
// fr/index.html, files are served as they are, and any other address gets
// the app shell, which redirects by browser language. Used by the e2e tests:
// `node tools/site/serve.mjs dist/apps/website/browser 4300`.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile();

/** The file a static host would answer `urlPath` with. */
export function fileFor(root, urlPath) {
  const site = resolve(root);
  const path = resolve(site, `.${decodeURIComponent(urlPath)}`);
  const shell = join(site, 'index.html');
  if (path !== site && !path.startsWith(site + sep)) return shell;
  for (const candidate of [path, join(path, 'index.html')]) {
    if (candidate !== shell && isFile(candidate)) return candidate;
  }
  return shell;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [root, port = '4300'] = process.argv.slice(2);
  createServer((request, response) => {
    const file = fileFor(
      root,
      new URL(request.url, 'http://localhost').pathname,
    );
    response.setHeader(
      'Content-Type',
      types[extname(file)] ?? 'application/octet-stream',
    );
    createReadStream(file).pipe(response);
  }).listen(Number(port), () =>
    console.log(`Serving ${root} on http://localhost:${port}`),
  );
}
