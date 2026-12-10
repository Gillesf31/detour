// Packs the scripts a publish runs into a kept build, each as one file that
// needs nothing installed: `node tools/site/pack-tools.mjs <out>`.
// - pull-places.mjs, from the Directus adapter's pull-places.ts;
// - pull-flags.mjs, from tools/site/pull-flags.mjs, the feature flags;
// - pull-about.mjs, from the About adapter's pull-about.ts, the About page's
//   text while its flag is on;
// - render.mjs, from tools/site/render.mjs;
// - report-failure.mjs, from the adapter's report-failure.ts, for a publish
//   that failed;
// - areas/, the exact borders of Québec's areas from tools/areas/borders,
//   which pull-places reads to find each place's area.
// The Publish workflow's `publish` job runs them from the kept build with
// plain `node`: no checkout, no pnpm install, and always the scripts of the
// release the build was made with.
import { build } from 'esbuild';
import { cpSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../..', import.meta.url));

export async function packTools(out) {
  await build({
    absWorkingDir: workspace,
    entryPoints: {
      'pull-places':
        'libs/website/places/adapters/directus/scripts/pull-places.ts',
      'pull-flags': 'tools/site/pull-flags.mjs',
      'pull-about':
        'libs/website/about/adapters/directus/scripts/pull-about.ts',
      render: 'tools/site/render.mjs',
      'report-failure':
        'libs/website/places/adapters/directus/scripts/report-failure.ts',
    },
    // The workspace's import paths (@detour/...), as tsx reads them.
    tsconfig: 'tsconfig.base.json',
    bundle: true,
    platform: 'node',
    format: 'esm',
    outdir: out,
    outExtension: { '.js': '.mjs' },
    logLevel: 'warning',
  });
  cpSync(join(workspace, 'tools/areas/borders'), join(out, 'areas'), {
    recursive: true,
  });
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [out] = process.argv.slice(2);
  await packTools(out);
  console.log(
    `pull-places.mjs, pull-flags.mjs, pull-about.mjs, render.mjs, report-failure.mjs and areas/ in ${out}`,
  );
}
