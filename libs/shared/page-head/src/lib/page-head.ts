import {
  computed,
  DestroyRef,
  inject,
  Injectable,
  signal,
} from '@angular/core';

/** What a page says about itself, in the language of the page. */
export interface PageInfo {
  title: string;
  description: string;
  /** Its preview image for shared links, a path from the site root. */
  image?: string;
  /** A page with nothing to find, which search engines should not list. */
  noindex?: boolean;
}

/** The head of the page shown, for the shell to write into <head>. */
@Injectable({ providedIn: 'root' })
export class PageHead {
  private readonly shown = signal<(() => PageInfo | undefined) | undefined>(
    undefined,
  );

  /** The page's own head, or undefined for the site's. */
  readonly page = computed(() => this.shown()?.());

  show(head: () => PageInfo | undefined): () => void {
    this.shown.set(head);
    return () => {
      // The next page may have shown its own head first.
      if (this.shown() === head) this.shown.set(undefined);
    };
  }
}

/**
 * Gives the page's title, description and image while it is shown; while
 * `head` gives none, the site's.
 */
export function showPageHead(head: () => PageInfo | undefined): void {
  inject(DestroyRef).onDestroy(inject(PageHead).show(head));
}
