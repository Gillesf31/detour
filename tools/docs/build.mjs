// Builds the product-owner pages from the Markdown docs: `pnpm docs:build`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { renderDoc } from './render-doc.mjs';

const repoUrl = 'https://github.com/Gillesf31/detour';
const outDir = 'dist/docs';

// Functional docs only: the technical README is written for developers.
const docs = [{ path: 'docs/functional-readme.md', out: 'functional.html' }];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function sourceOf(path) {
  const [commit, date] = git('log', '-1', '--format=%h %cs', '--', path).split(
    ' ',
  );
  return {
    path,
    commit,
    date,
    url: `${repoUrl}/blob/${commit}/${path}`,
    linkBase: `${repoUrl}/blob/main/${dirname(path)}/`,
    dirty: git('status', '--porcelain', '--', path) !== '',
  };
}

const imageTypes = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

/** Reads a picture next to the doc into a data URL, so the page stays one file. */
const embedImageFrom = (folder) => (path) => {
  const type = imageTypes[extname(path)];
  if (!type) throw new Error(`Unknown picture type: ${path}`);
  const data = readFileSync(join(folder, path)).toString('base64');
  return `data:${type};base64,${data}`;
};

mkdirSync(outDir, { recursive: true });
for (const doc of docs) {
  const html = renderDoc({
    markdown: readFileSync(doc.path, 'utf8'),
    source: sourceOf(doc.path),
    embedImage: embedImageFrom(dirname(doc.path)),
  });
  writeFileSync(`${outDir}/${doc.out}`, html);
  console.log(`${doc.path} -> ${outDir}/${doc.out}`);
}
