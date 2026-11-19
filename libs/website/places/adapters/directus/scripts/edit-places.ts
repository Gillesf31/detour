// Adds, changes and publishes places in Directus through its API, with the
// "Places editor" user's token, for the add-place skill (.claude/skills/).
// Run it from the repository root:
//
//   pnpm tsx --tsconfig tsconfig.base.json \
//     libs/website/places/adapters/directus/scripts/edit-places.ts \
//     <command> --env local|hosted
//
// Commands: list | show <id> | push <draft.json> | publish <id> | unpublish <id>
//           check <draft.json> (no --env: checks the draft, sends nothing)
//
// `--env local` reads cms/editor.local.env (the Directus of run-detour),
// `--env hosted` reads cms/editor.env (https://cms.detour.quebec).
// `push` checks the place against the domain rules before it sends anything,
// adds a new place as a draft, never changes a place's status, and writes
// the uploaded photos' file ids back into the draft file.
import { createPlace, type PlaceData } from '@detour/website/places/domain';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, resolve } from 'node:path';
import { DirectusPlaceEditor } from '../src';

const HOSTED_URL = 'https://cms.detour.quebec';
const ENV_FILES = {
  local: 'cms/editor.local.env',
  hosted: 'cms/editor.env',
} as const;
const PHOTO_TYPES: Readonly<Record<string, string>> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
};
const DIRECTUS_FILE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const args = process.argv.slice(2);
const envIndex = args.indexOf('--env');
const env = args[envIndex + 1];
const [command, argument] =
  envIndex < 0
    ? args
    : args.filter((_, i) => i !== envIndex && i !== envIndex + 1);

main().catch((error: Error) => {
  console.error(`ERROR: ${error.message}`);
  process.exit(1);
});

async function main() {
  if (command === 'check') {
    const { data, photos } = readDraft(
      required(argument, 'check <draft.json>'),
    );
    console.log(
      `${data.id} follows the rules. Photos, in order: ${photos
        .map(
          ({ photo, upload }) =>
            `${photo.src}${upload ? '' : ' (in Directus)'}`,
        )
        .join(', ')}`,
    );
    return;
  }
  if (envIndex < 0 || (env !== 'local' && env !== 'hosted')) {
    throw new Error('Say which Directus: --env local or --env hosted');
  }
  const { url, token } = readEnvFile(env);
  const editor = new DirectusPlaceEditor({ url, token });

  switch (command) {
    case 'list':
      for (const place of await editor.list()) {
        console.log(`${place.status.padEnd(9)} ${place.id}  ${place.name}`);
      }
      return;
    case 'show': {
      const edited = await editor.read(required(argument, 'show <id>'));
      if (!edited) throw new Error(`No place ${argument} in ${url}`);
      console.error(`status: ${edited.status}`);
      console.log(JSON.stringify(edited.place, null, 2));
      return;
    }
    case 'push':
      return push(editor, url, required(argument, 'push <draft.json>'));
    case 'publish':
    case 'unpublish': {
      const id = required(argument, `${command} <id>`);
      if (!(await editor.read(id))) {
        throw new Error(`No place ${id} in ${url}`);
      }
      await editor.setStatus(id, command === 'publish' ? 'published' : 'draft');
      console.log(
        `${id} is ${command === 'publish' ? 'published' : 'a draft again'}: ${adminLink(url, id)}`,
      );
      return;
    }
    default:
      throw new Error(
        'Commands: list | show <id> | check <draft.json> | push <draft.json> | publish <id> | unpublish <id>',
      );
  }
}

async function push(editor: DirectusPlaceEditor, url: string, file: string) {
  const { data, photos } = readDraft(file);
  const uploaded: PlaceData['photos'][number][] = [];
  for (const { photo, upload } of photos) {
    if (!upload) {
      uploaded.push(photo);
      continue;
    }
    const id = await editor.upload({
      bytes: readFileSync(upload.path),
      name: basename(upload.path),
      type: upload.type,
    });
    console.log(`Uploaded ${photo.src}`);
    uploaded.push({ ...photo, src: id });
  }

  const pushed = { ...data, photos: uploaded };
  const outcome = await editor.save(createPlace(pushed));
  // A second push then sends the same files instead of new copies.
  writeFileSync(file, `${JSON.stringify(pushed, null, 2)}\n`);
  console.log(
    `${data.id} ${outcome === 'created' ? 'created as a draft' : 'updated (status unchanged)'}: ${adminLink(url, data.id)}`,
  );
}

/**
 * The draft, once it follows the domain rules, and its photos: each one is
 * either a Directus file id or a local file to upload, which must exist.
 */
function readDraft(file: string) {
  const data = JSON.parse(readFileSync(file, 'utf8')) as PlaceData;
  createPlace(data);
  const photos = data.photos.map((photo) => {
    if (DIRECTUS_FILE_ID.test(photo.src)) return { photo };
    const path = resolve(dirname(file), photo.src);
    const type = PHOTO_TYPES[extname(path).toLowerCase()];
    if (!type) {
      throw new Error(
        `${photo.src}: send a JPEG, PNG, WebP or AVIF photo (convert HEIC with sips first)`,
      );
    }
    if (!existsSync(path)) throw new Error(`${photo.src}: no such file`);
    return { photo, upload: { path, type } };
  });
  return { data, photos };
}

function readEnvFile(env: keyof typeof ENV_FILES) {
  const path = ENV_FILES[env];
  if (!existsSync(path)) {
    throw new Error(
      `${path} is missing (run from the repository root; cms/README.md, "Enter places with Claude")`,
    );
  }
  const values = Object.fromEntries(
    readFileSync(path, 'utf8')
      .split('\n')
      .map((line) => line.match(/^([A-Z_]+)=(.*)$/))
      .filter((match) => match !== null)
      .map(([, key, value]) => [key, value.trim()]),
  );
  const url = (values['DIRECTUS_URL'] ?? '').replace(/\/+$/, '');
  const token = values['DIRECTUS_TOKEN'];
  if (!token) throw new Error(`${path} has no DIRECTUS_TOKEN`);
  const allowed =
    env === 'hosted'
      ? url === HOSTED_URL
      : /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url);
  if (!allowed) {
    throw new Error(
      `DIRECTUS_URL in ${path} must be ${env === 'hosted' ? HOSTED_URL : 'a localhost address'}`,
    );
  }
  return { url, token };
}

function adminLink(url: string, id: string): string {
  return `${url}/admin/content/places/${encodeURIComponent(id)}`;
}

function required(value: string | undefined, usage: string): string {
  if (!value) throw new Error(`Usage: ${usage}`);
  return value;
}
