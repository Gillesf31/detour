/** The About page in one language: its title, and its text as HTML. */
export interface AboutPageText {
  readonly title: string;
  readonly body: string;
}

/** The About page in French and English, as the website shows it. */
export interface AboutText {
  readonly fr: AboutPageText;
  readonly en: AboutPageText;
}

/** The About entry as it is written, each part possibly empty. */
export interface AboutEntry {
  readonly fr?: AboutDraft;
  readonly en?: AboutDraft;
}

interface AboutDraft {
  readonly title?: string | null;
  readonly body?: string | null;
}

const languageNames = { fr: 'French', en: 'English' } as const;

/**
 * The About page to publish, from its entry: both languages need a title
 * and a text with something to read (docs/about-page-plan.md, rule 4). A
 * text of empty paragraphs, line breaks or non-breaking spaces is missing.
 * Throws `About page: the <language> text is missing` otherwise, which the
 * publish failure notice passes on.
 */
export function aboutTextOf(entry: AboutEntry): AboutText {
  const missing = (['fr', 'en'] as const).filter(
    (language) => !isWritten(entry[language]),
  );
  if (missing.length) {
    const names = missing.map((language) => languageNames[language]);
    throw new Error(
      names.length === 1
        ? `About page: the ${names[0]} text is missing`
        : `About page: the ${names.join(' and ')} texts are missing`,
    );
  }
  const text = (language: 'fr' | 'en'): AboutPageText => ({
    title: entry[language]?.title ?? '',
    body: entry[language]?.body ?? '',
  });
  return { fr: text('fr'), en: text('en') };
}

function isWritten(draft: AboutDraft | undefined): boolean {
  return hasText(draft?.title) && hasText(visibleTextOf(draft?.body ?? ''));
}

/** The HTML without its tags and its non-breaking spaces. */
function visibleTextOf(html: string): string {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;|\u00a0/g, ' ');
}

function hasText(text: string | null | undefined): boolean {
  return Boolean(text?.trim());
}
