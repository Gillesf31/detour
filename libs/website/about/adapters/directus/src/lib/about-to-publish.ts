import {
  aboutIsOn,
  aboutTextOf,
  type AboutText,
} from '@detour/website/about/domain';

/** The fields of the `about` singleton (cms/README.md, "The About page"). */
export const ABOUT_FIELDS = [
  'title_fr',
  'body_fr',
  'title_en',
  'body_en',
] as const;

type AboutRow = Partial<
  Record<(typeof ABOUT_FIELDS)[number], string | null>
> | null;

export interface AboutPull {
  /** The flags this publish ships (pull-flags.mjs), `undefined` for none. */
  readonly flags: unknown;
  /** Address of the Directus instance. */
  readonly url: string;
  /** The "Website build" user's token, which may read the entry. */
  readonly token: string;
  readonly fetch?: typeof fetch;
}

/**
 * The About page this publish ships: none while the `about` flag is off, so
 * its text stays out of the website and place edits never wait for it
 * (docs/about-page-plan.md, rules 3 and 4). While it is on, the entry in
 * Directus, refused when a language is missing (`aboutTextOf`).
 */
export async function aboutToPublish({
  flags,
  url,
  token,
  fetch = globalThis.fetch,
}: AboutPull): Promise<AboutText | null> {
  if (!aboutIsOn(flags)) return null;
  const response = await fetch(
    `${url.replace(/\/+$/, '')}/items/about?fields=${ABOUT_FIELDS.join(',')}`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    throw new Error(
      `Directus answered ${response.status} when reading the About entry`,
    );
  }
  const { data }: { data: AboutRow } = await response.json();
  return aboutTextOf({
    fr: { title: data?.title_fr, body: data?.body_fr },
    en: { title: data?.title_en, body: data?.body_en },
  });
}
