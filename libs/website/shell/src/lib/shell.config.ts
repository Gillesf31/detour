import { DOCUMENT } from '@angular/common';
import {
  type ApplicationConfig,
  computed,
  Injector,
  inject,
  InjectionToken,
  provideBrowserGlobalErrorListeners,
  type Signal,
  signal,
} from '@angular/core';
import {
  provideClientHydration,
  withEventReplay,
} from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import {
  accountsAreOn,
  menuAccountsAreOn,
  CurrentVisitor,
  SESSION,
} from '@detour/website/accounts/data-access';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import { DirectusContactBox } from '@detour/website/about/adapters/directus';
import {
  ABOUT_TEXT,
  CONTACT_BOX,
  type AboutText,
} from '@detour/website/about/data-access';
import { DirectusChatBox } from '@detour/website/chat/adapters/directus';
import { visitorChatEnabled } from './visitor-chat';
import {
  LAUNCH_SIGNUP,
  CHAT_ACCOUNT,
  CHAT_BOX,
  type ChatAccount,
} from '@detour/website/chat/data-access';
import { provideI18n } from '@detour/shared/i18n';
import { SITE_URL } from '@detour/shared/page-head';
import {
  SnapshotPlaceRepository,
  type PlacesFile,
} from '@detour/website/places/adapters/static';
import {
  OFFERS_SUGGESTIONS,
  PLACE_REPOSITORY,
} from '@detour/website/places/data-access';
import {
  DirectusSuggestionBox,
  turnstileScript,
  turnstileTokens,
} from '@detour/website/suggestions/adapters/directus';
import {
  SUGGESTION_ACCOUNT,
  SUGGESTION_BOX,
  SUGGESTION_SETTINGS,
  suggestionsAreOn,
  type SuggestionSettings,
} from '@detour/website/suggestions/data-access';
import {
  flagsOfTheBuild,
  suggestionSettingsOfTheBuild,
} from './build-settings';
import { MENU_SIGN_IN } from './menu-sign-in';
import { shellRoutesWith } from './shell.routes';

/** Where the website is published: canonical, hreflang and sitemap use it. */
export const siteUrl = 'https://detour.quebec';

/**
 * The places file published with the website, next to the pages: a place
 * edit replaces it and leaves the app's code as it is.
 */
async function placesOfTheWebsite(): Promise<PlacesFile> {
  // No leading slash: from the page's <base href>.
  const response = await fetch('data/places.json');
  if (!response.ok) throw new Error(`data/places.json: ${response.status}`);
  return response.json();
}

/**
 * The feature flags published with the website, next to the places: a flag
 * turned on or off replaces the file and leaves the app's code as it is.
 * No file, rather than an error, when it cannot be read: every flag then
 * takes its fallback (docs/feature-flags-plan.md).
 */
async function flagsOfTheWebsite(): Promise<unknown> {
  try {
    const response = await fetch('data/flags.json');
    return response.ok ? await response.json() : undefined;
  } catch {
    // Offline, or a page instead of JSON: a static host's app shell.
    return undefined;
  }
}

/**
 * The About text published with the website. No text, rather than an error, when it
 * cannot be read: the page then shows its title from the translations.
 */
async function aboutTextOfTheWebsite(): Promise<AboutText | null> {
  try {
    const response = await fetch('data/about.json');
    return response.ok ? await response.json() : null;
  } catch {
    // Offline, or a page instead of JSON: a static host's app shell.
    return null;
  }
}

/**
 * Whether the map offers suggestions, for a build that takes them: off
 * until flags.json arrives, then as its suggestions switch says, on when
 * the file cannot be read (docs/feature-flags-plan.md, decision 10).
 */
function offersSuggestionsOnceFlagsSay(): Signal<boolean> {
  const offered = signal(false);
  void inject(FLAGS_FILE).then((file) => offered.set(suggestionsAreOn(file)));
  return offered.asReadonly();
}

// One script per page, one widget per form. A blocked script can be retried.
const loadTurnstile = new InjectionToken<ReturnType<typeof turnstileScript>>(
  'LoadTurnstile',
  {
    providedIn: 'root',
    factory: () => {
      const load = turnstileScript(inject(DOCUMENT));
      let ready: ReturnType<typeof load> | undefined;
      return () =>
        (ready ??= load().catch((error) => {
          ready = undefined;
          throw error;
        }));
    },
  },
);

function formOptions() {
  const settings = inject(SUGGESTION_SETTINGS);
  const document = inject(DOCUMENT);
  if (!settings) throw new Error('No Directus in this build');
  let check: HTMLElement | undefined;
  return {
    url: settings.directusUrl,
    // Called on its own: a browser's fetch refuses to be anything's method.
    fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, init),
    freshToken: turnstileTokens({
      siteKey: settings.turnstileSiteKey,
      loadScript: inject(loadTurnstile),
      // Invisible with the site's key: an empty element at the page's end.
      container: () => {
        check ??= document.body.appendChild(document.createElement('div'));
        return check;
      },
    }),
  };
}

/**
 * Sends the chat's conversations to Directus's /chat, at the address the
 * build's suggestion settings give: a build without them has no Directus,
 * and the chat then gets no answer.
 */
function chatBox(): DirectusChatBox {
  return new DirectusChatBox({
    url: inject(SUGGESTION_SETTINGS)?.directusUrl,
    // Called on its own: a browser's fetch refuses to be anything's method.
    fetch: (input, init) => fetch(input, init),
  });
}

/** Requested by an invitation or a returning visitor. No settings read or SDK on ordinary map visits. */
async function visitorSession() {
  const flags = await inject(FLAGS_FILE);
  if (!accountsAreOn(flags) && !menuAccountsAreOn(flags)) return null;
  try {
    const response = await fetch('data/accounts.json');
    if (!response.ok) return null;
    const settings: unknown = await response.json();
    if (
      !settings ||
      typeof settings !== 'object' ||
      !('clientId' in settings) ||
      typeof settings.clientId !== 'string' ||
      !settings.clientId.trim()
    )
      return null;
    const clientId = settings.clientId;
    async function adapter() {
      const { CognitoSession } = await import(
        '@detour/website/accounts/adapters/cognito'
      );
      return new CognitoSession(clientId);
    }
    return {
      async restore(token: string) {
        return (await adapter()).restore(token);
      },
      async usePasskey(email: string) {
        return (await adapter()).usePasskey(email);
      },
      async requestCode(email: string) {
        return (await adapter()).requestCode(email);
      },
    };
  } catch {
    return null;
  }
}

const emailInvitation = new InjectionToken('EmailInvitation', {
  providedIn: 'root',
  factory: loadInvitation,
});

async function loadInvitation() {
  const visitor = inject(CurrentVisitor);
  if (!(await inject(SESSION))) return null;
  await visitor.ready;
  try {
    const { EmailSignIn } = await import(
      '@detour/website/accounts/feature-email'
    );
    return {
      invitation: EmailSignIn,
      session: computed(() => {
        const session = visitor.session();
        return session && session !== 'expired'
          ? { key: visitor.visitKey, accessToken: session.accessToken }
          : session;
      }),
      expire: (token: string) => visitor.expire(token),
      dismissExpiry: () => visitor.dismissExpiry(),
    };
  } catch {
    // A missing lazy chunk must never prevent anonymous submissions.
    return null;
  }
}

/**
 * Everything the shell needs to run, for a build's suggestion settings:
 * router, translations, and each port bound to its adapter. With `null`,
 * for a build that takes no suggestion, there is no route and no pill.
 * `fixedFlags`, for `nx serve` only, stands in for flags.json, which is then
 * never read; with `null` the browser reads the published file.
 */
export function shellConfigWith(
  settings: SuggestionSettings | null,
  fixedFlags: object | null = null,
): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideRouter(shellRoutesWith(settings)),
      provideI18n(),
      // Takes over the prerendered HTML instead of drawing the page again.
      provideClientHydration(withEventReplay()),
      {
        provide: PLACE_REPOSITORY,
        useFactory: () => new SnapshotPlaceRepository(placesOfTheWebsite),
      },
      fixedFlags
        ? { provide: FLAGS_FILE, useValue: Promise.resolve(fixedFlags) }
        : { provide: FLAGS_FILE, useFactory: flagsOfTheWebsite },
      { provide: ABOUT_TEXT, useFactory: aboutTextOfTheWebsite },
      { provide: SITE_URL, useValue: siteUrl },
      { provide: SUGGESTION_SETTINGS, useValue: settings },
      {
        provide: OFFERS_SUGGESTIONS,
        useFactory: () =>
          settings
            ? offersSuggestionsOnceFlagsSay()
            : signal(false).asReadonly(),
      },
      {
        provide: SUGGESTION_BOX,
        useFactory: () => new DirectusSuggestionBox(formOptions()),
      },
      {
        provide: CONTACT_BOX,
        useFactory: () =>
          settings ? new DirectusContactBox(formOptions()) : null,
      },
      {
        provide: LAUNCH_SIGNUP,
        useFactory: () => {
          const box = settings ? new DirectusChatBox(formOptions()) : chatBox();
          return box.signup.bind(box);
        },
      },
      { provide: CHAT_BOX, useFactory: chatBox },
      { provide: SESSION, useFactory: visitorSession },
      {
        provide: MENU_SIGN_IN,
        useFactory: () => {
          const injector = inject(Injector);
          const flags = inject(FLAGS_FILE);
          return async () => {
            const file = await flags;
            if (!menuAccountsAreOn(file) || accountsAreOn(file)) return null;
            return (await injector.get(emailInvitation))?.invitation ?? null;
          };
        },
      },
      {
        provide: SUGGESTION_ACCOUNT,
        useFactory: async () => {
          const injector = inject(Injector);
          return accountsAreOn(await inject(FLAGS_FILE))
            ? injector.get(emailInvitation)
            : null;
        },
      },
      {
        provide: CHAT_ACCOUNT,
        useFactory: async (): Promise<ChatAccount | 'unavailable' | null> => {
          const injector = inject(Injector);
          if (!visitorChatEnabled(await inject(FLAGS_FILE))) return null;
          return (await injector.get(emailInvitation)) ?? 'unavailable';
        },
      },
    ],
  };
}

/** The shell as this build makes it, with its suggestion settings and flags. */
export const shellConfig: ApplicationConfig = shellConfigWith(
  suggestionSettingsOfTheBuild(),
  flagsOfTheBuild(),
);
