import { DOCUMENT } from '@angular/common';
import { effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  injectActiveLanguage,
  languages,
  pathInLanguage,
} from '@detour/shared/i18n';
import { translateSignal } from '@jsverse/transloco';
import { injectCurrentUrl } from './current-url';
import { SITE_URL } from './site-url';

/**
 * Keeps <head> in step with the page: title, description, canonical address
 * and the page in each language (French by default), for search engines and
 * answer engines. Prerendering writes them into the HTML of each page.
 */
export function syncPageHead(): void {
  const document = inject(DOCUMENT);
  const title = inject(Title);
  const meta = inject(Meta);
  const siteUrl = inject(SITE_URL);
  const url = injectCurrentUrl();
  const language = injectActiveLanguage();
  const siteTitle = translateSignal('shell.title');
  const description = translateSignal('shell.description');

  const link = (rel: string, hreflang?: string) => {
    const selector = `link[rel="${rel}"]${hreflang ? `[hreflang="${hreflang}"]` : ''}`;
    let tag = document.head.querySelector<HTMLLinkElement>(selector);
    if (!tag) {
      tag = document.createElement('link');
      tag.rel = rel;
      if (hreflang) tag.hreflang = hreflang;
      document.head.appendChild(tag);
    }
    return tag;
  };

  effect(() => title.setTitle(siteTitle()));
  effect(() => meta.updateTag({ name: 'description', content: description() }));
  effect(() => {
    const address = (path: string) => `${siteUrl}${path}`;
    const page = url();
    link('canonical').href = address(pathInLanguage(page, language()));
    for (const other of languages) {
      link('alternate', other).href = address(pathInLanguage(page, other));
    }
    link('alternate', 'x-default').href = address(
      pathInLanguage(page, languages[0]),
    );
  });
}
