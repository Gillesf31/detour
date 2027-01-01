/** The languages the website is written in, French first. */
export const languages = ['fr', 'en'] as const;

export type Language = (typeof languages)[number];

export function isLanguage(value: string): value is Language {
  return (languages as readonly string[]).includes(value);
}

/** The first browser language the website is written in, else French. */
export function pickLanguage(browserLanguages: readonly string[]): Language {
  const spoken = browserLanguages
    .map((tag) => tag.split('-')[0].toLowerCase())
    .find(isLanguage);
  return spoken ?? languages[0];
}

/**
 * The words of the addresses, in each language: a place's page is
 * `/fr/lieux/<id>` and `/en/places/<id>`, the suggestion page `/fr/suggerer`
 * and `/en/suggest`, the chat page `/fr/itineraire` and `/en/itinerary`.
 * Published addresses never change.
 */
export const segments = {
  places: { fr: 'lieux', en: 'places' },
  suggest: { fr: 'suggerer', en: 'suggest' },
  about: { fr: 'a-propos', en: 'about' },
  preview: { fr: 'sorties', en: 'day-trips' },
  chat: { fr: 'itineraire', en: 'itinerary' },
} as const satisfies Record<string, Record<Language, string>>;

/** The same page in `language`: `/en/places/x` → `/fr/lieux/x`. */
export function pathInLanguage(url: string, language: Language): string {
  const [, first, ...rest] = url.split(/[?#]/)[0].split('/');
  const [page, ...more] = (isLanguage(first) ? rest : [first, ...rest]).filter(
    Boolean,
  );
  const word = Object.values(segments).find((words) =>
    (Object.values(words) as string[]).includes(page),
  );
  return [
    '',
    language,
    ...(page ? [word?.[language] ?? page] : []),
    ...more,
  ].join('/');
}
