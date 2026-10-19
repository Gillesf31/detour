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

/** The same page in `language`: `/en/places/x` → `/fr/places/x`. */
export function pathInLanguage(url: string, language: Language): string {
  const [, first, ...rest] = url.split(/[?#]/)[0].split('/');
  const page = isLanguage(first) ? rest : [first, ...rest];
  return ['', language, ...page.filter(Boolean)].join('/');
}
