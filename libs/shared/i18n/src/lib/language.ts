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
