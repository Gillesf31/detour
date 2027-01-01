import { inject } from '@angular/core';
import type { Route } from '@angular/router';
import { AskTheChat } from '@detour/website/chat/application';
import { CHAT_ACCOUNT, CHAT_BOX } from '@detour/website/chat/data-access';
import { ListPlaces } from '@detour/website/places/application';
import { PLACE_REPOSITORY } from '@detour/website/places/data-access';
import { DayTrips } from './day-trips';
import { ChatPage } from './chat-page/chat-page';

/**
 * The chat page, for the shell to mount at each language's word. It
 * provides `AskTheChat` from the `CHAT_BOX` token and `ListPlaces` from the
 * places the map shows.
 */
const providers = [
  {
    provide: AskTheChat,
    useFactory: () => new AskTheChat(inject(CHAT_BOX)),
  },
  {
    provide: ListPlaces,
    useFactory: () => new ListPlaces(inject(PLACE_REPOSITORY)),
  },
];
export const chatRoutes: Route[] = [
  {
    path: 'test',
    component: ChatPage,
    providers: [
      ...providers,
      { provide: CHAT_ACCOUNT, useValue: Promise.resolve(null) },
    ],
  },
  { path: '', component: ChatPage, providers },
];

export const previewRoutes: Route[] = [
  {
    path: '',
    component: DayTrips,
    resolve: {
      places: () =>
        inject(PLACE_REPOSITORY)
          .findAll()
          .catch(() => []),
    },
  },
];
