// Packs the scripts a publish runs into a kept build, each as one file that
// needs nothing installed: `node tools/site/pack-tools.mjs <out>`.
// - pull-places.mjs, from the Directus adapter's pull-places.ts;
// - render.mjs, from tools/site/render.mjs;
// - report-failure.mjs, from the adapter's report-failure.ts, for a publish
//   that failed.
// The Publish workflow's `publish` job runs them from the kept build with
// plain `node`: no checkout, no pnpm install, and always the scripts of the
// release the build was made with.
import { build } from 'esbuild';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../..', import.meta.url));

export async function packTools(out) {
  await build({
    absWorkingDir: workspace,
    entryPoints: {
      'pull-places':
        'libs/website/places/adapters/directus/scripts/pull-places.ts',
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
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [out] = process.argv.slice(2);
  await packTools(out);
  console.log(`pull-places.mjs, render.mjs and report-failure.mjs in ${out}`);
}
