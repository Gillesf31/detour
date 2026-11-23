# shared-page-head

What a page says about itself in `<head>`; see [docs/technical-readme.md](../../../docs/technical-readme.md#prerendering-for-search-engines-and-answer-engines).

- `showPageHead(head)`: called by a page, gives its title, description and image while it is shown, and `noindex: true` for a page search engines should not list (the suggestion page). A function, so it follows the language.
- `PageHead`: the shell reads `page()`, the head of the page shown, or `undefined` for the site's own title and description.
- `SITE_URL`: where the site is published, bound in the shell's config. The shell makes the head's addresses absolute with it, and a page builds the links it shares.

Run `pnpm nx test shared-page-head` to execute the unit tests.
