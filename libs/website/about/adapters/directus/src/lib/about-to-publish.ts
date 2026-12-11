import { aboutTextOf, type AboutText } from '@detour/website/about/domain';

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
  /** Address of the Directus instance. */
  readonly url: string;
  /** The "Website build" user's token, which may read the entry. */
  readonly token: string;
  readonly fetch?: typeof fetch;
}

/**
 * The About page this publish ships: the entry in Directus, refused when a
 * language is missing (`aboutTextOf`, docs/about-page-plan.md, rule 4).
 */
export async function aboutToPublish({
  url,
  token,
  fetch = globalThis.fetch,
}: AboutPull): Promise<AboutText> {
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
