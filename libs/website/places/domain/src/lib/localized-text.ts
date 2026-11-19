/** The languages the website is written in. */
export type Locale = 'fr' | 'en';

/** Place content, written in every language of the website. */
export type LocalizedText = Readonly<Record<Locale, string>>;

export function createLocalizedText({ fr, en }: LocalizedText): LocalizedText {
  if (!fr?.trim() || !en?.trim()) {
    throw new Error('Localized text needs both French and English');
  }
  return { fr, en };
}

export function inLocale(text: LocalizedText, locale: Locale): string {
  return text[locale];
}
