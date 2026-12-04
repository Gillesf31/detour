import { DOCUMENT } from '@angular/common';
import { computed, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  injectActiveLanguage,
  languages,
  pathInLanguage,
} from '@detour/shared/i18n';
import { PageHead, SITE_URL } from '@detour/shared/page-head';
import { translateSignal } from '@jsverse/transloco';
import { injectCurrentUrl } from './current-url';
import { injectSiteTexts } from './site-texts';

/** The region of each language, for previews of shared links. */
const locales = { fr: 'fr_CA', en: 'en_CA' } as const;

/**
 * Keeps <head> in step with the page: title, description, canonical address
 * and the page in each language (French by default), for search engines and
 * answer engines, and the preview of a shared link. The site's own title and
 * description, unless the page gives its own, and `noindex` for a page that
 * asks for it. Prerendering writes them into the HTML of each page.
 */
export function syncPageHead(): void {
  const document = inject(DOCUMENT);
  const title = inject(Title);
  const meta = inject(Meta);
  const siteUrl = inject(SITE_URL);
  const url = injectCurrentUrl();
  const language = injectActiveLanguage();
  const { title: siteTitle, description: siteDescription } = injectSiteTexts();
  const brand = translateSignal('shell.brand');
  const page = inject(PageHead).page;
  const description = computed(() => page()?.description ?? siteDescription());
  const address = (path: string) => `${siteUrl}${path}`;
  const canonical = computed(() => address(pathInLanguage(url(), language())));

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

  effect(() => {
    const own = page()?.title;
    title.setTitle(own ? `${own} · ${brand()}` : siteTitle());
  });
  effect(() => meta.updateTag({ name: 'description', content: description() }));
  // A page with nothing to find asks not to be listed; the others say nothing.
  effect(() => {
    if (page()?.noindex) {
      meta.updateTag({ name: 'robots', content: 'noindex' });
    } else {
      meta.removeTag('name="robots"');
    }
  });
  effect(() => {
    link('canonical').href = canonical();
    for (const other of languages) {
      link('alternate', other).href = address(pathInLanguage(url(), other));
    }
    link('alternate', 'x-default').href = address(
      pathInLanguage(url(), languages[0]),
    );
  });
  effect(() => {
    const image = page()?.image;
    const property = (name: string, content: string) =>
      meta.updateTag({ property: `og:${name}`, content });
    property('type', 'website');
    property('site_name', brand());
    property('locale', locales[language()]);
    property('title', page()?.title ?? siteTitle());
    property('description', description());
    property('url', canonical());
    if (image) property('image', new URL(image, `${siteUrl}/`).href);
    else meta.removeTag('property="og:image"');
    meta.updateTag({
      name: 'twitter:card',
      content: image ? 'summary_large_image' : 'summary',
    });
  });
}
