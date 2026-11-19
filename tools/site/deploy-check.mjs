// Tells the Publish workflow whether commits change the website, by asking Nx
// whether they affect the `website` project: `node tools/site/deploy-check.mjs
// <base> <head>` prints true or false. Anything the published site is built
// from must therefore reach `website` in the project graph.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function websiteIsAffected(nxArgs) {
  try {
    const output = execFileSync(
      'pnpm',
      ['exec', 'nx', 'show', 'projects', '--affected', '--json', ...nxArgs],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
    return JSON.parse(output).includes('website');
  } catch {
    // An extra deploy is harmless, a missed one leaves the site out of date.
    return true;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base, head] = process.argv.slice(2);
  console.log(websiteIsAffected([`--base=${base}`, `--head=${head}`]));
}
