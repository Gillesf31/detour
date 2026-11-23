import { inject } from '@angular/core';
import type { Route } from '@angular/router';
import { SuggestPlace } from '@detour/website/suggestions/application';
import { SUGGESTION_BOX } from '@detour/website/suggestions/data-access';
import { SuggestPage } from './suggest-page/suggest-page';

/**
 * The suggestion page, for the shell to mount at each language's word. It
 * provides the `SuggestPlace` use case from the `SUGGESTION_BOX` token.
 */
export const suggestRoutes: Route[] = [
  {
    path: '',
    component: SuggestPage,
    providers: [
      {
        provide: SuggestPlace,
        useFactory: () => new SuggestPlace(inject(SUGGESTION_BOX)),
      },
    ],
  },
];
