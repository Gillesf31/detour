import { Component, signal } from '@angular/core';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { languageRoutes } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { PageHead } from '@detour/shared/page-head';
import { InMemorySuggestionBox } from '@detour/website/suggestions/adapters/testing';
import {
  SignInRequired,
  TooManySuggestions,
} from '@detour/website/suggestions/application';
import {
  SUGGESTION_ACCOUNT,
  SUGGESTION_BOX,
} from '@detour/website/suggestions/data-access';
import {
  createSuggestion,
  type Suggestion,
} from '@detour/website/suggestions/domain';
import type { AreaBorder, Coordinates } from '@detour/website/places/domain';
import { CARRIED_UNLOCKED_BORDERS } from '@detour/website/places/data-access';
import { BASE_MAP } from '@detour/website/places/ui-web';
import { tileLayer } from 'leaflet';
import { suggestRoutes } from '../suggest.routes';
import { SuggestionDraft } from '../suggestion-draft';

@Component({ template: '<button type="button">Continue with email</button>' })
class AccountInvitation {}

describe('SuggestPage', () => {
  let box: InMemorySuggestionBox;
  const session = signal<{ accessToken: string } | 'expired' | null>(null);

  beforeEach(() => {
    session.set(null);
    box = new InMemorySuggestionBox();
    // Room for the map, as on a phone held upright.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(380);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(420);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /**
   * The page under each language's word, as the shell mounts it, next to
   * the map's address.
   */
  const routes = languageRoutes([
    { path: '', pathMatch: 'full', children: [] },
    { path: 'suggest', children: suggestRoutes },
    { path: 'suggerer', children: suggestRoutes },
  ]);

  /** As on a computer: the md: breakpoint matches. */
  function onAComputer() {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query === '(min-width: 48rem)',
          media: query,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
  }

  /** The page at `url`, on a computer unless told it is a phone. */
  async function render(
    url = '/en/suggest',
    {
      on,
      unlockedBorders = null,
      offerAccount = false,
    }: {
      on: 'computer' | 'phone';
      offerAccount?: boolean;
      unlockedBorders?: readonly AreaBorder[] | null;
    } = { on: 'computer' },
  ) {
    if (on === 'computer') onAComputer();
    TestBed.configureTestingModule({
      providers: [
        { provide: CARRIED_UNLOCKED_BORDERS, useValue: unlockedBorders },
        provideI18nTesting('en'),
        provideRouter(routes),
        // A history the specs can go back and forth in, as the browser's
        // buttons do.
        provideLocationMocks(),
        { provide: SUGGESTION_BOX, useValue: box },
        {
          provide: SUGGESTION_ACCOUNT,
          useValue: Promise.resolve(
            offerAccount
              ? {
                  invitation: AccountInvitation,
                  session,
                  expire: (token: string) => {
                    const value = session();
                    if (
                      value &&
                      value !== 'expired' &&
                      value.accessToken === token
                    )
                      session.set('expired');
                  },
                  dismissExpiry: () => session.set(null),
                }
              : null,
          ),
        },
        // jsdom has no WebGL for the vector base map.
        {
          provide: BASE_MAP,
          useValue: async () =>
            Object.assign(tileLayer('https://tiles.test/{z}/{x}/{y}.png'), {
              paint: () => undefined,
            }),
        },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return harness;
  }

  const elementOf = (harness: RouterTestingHarness) =>
    harness.fixture.nativeElement as HTMLElement;

  const textOf = (element: Element | null | undefined) =>
    element?.textContent?.trim();

  const headings = (element: HTMLElement) =>
    [...element.querySelectorAll('h2')].map(textOf);

  const fields = (element: HTMLElement) => [
    ...element.querySelectorAll<HTMLElement>('input, textarea, select'),
  ];

  /** The field the visitor reads `label` next to. */
  function field<T extends HTMLElement = HTMLInputElement>(
    element: HTMLElement,
    label: string,
  ): T {
    const found = fields(element).find(
      (control) => textOf((control as HTMLInputElement).labels?.[0]) === label,
    );
    if (!found) throw new Error(`No field labelled ${label}`);
    return found as T;
  }

  /** Writes `text` in a field, as typing it would. */
  async function type(
    harness: RouterTestingHarness,
    control: HTMLInputElement | HTMLTextAreaElement,
    text: string,
  ) {
    control.value = text;
    control.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  }

  /** What screen readers hear after a field's label: its notes and errors. */
  const describedBy = (control: HTMLElement) =>
    (control.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map((id) => textOf(document.getElementById(id)))
      .filter(Boolean)
      .join(' ');

  /** A button of the page's map, by the name screen readers hear. */
  function mapButton(element: HTMLElement, name: string) {
    const found = element.querySelector<HTMLButtonElement>(
      `[role="region"] button[aria-label="${name}"]`,
    );
    if (!found) throw new Error(`No map button named ${name}`);
    return found;
  }

  /** Zooms the page's map in from the region, close enough for a pin. */
  async function zoomInCloseEnough(harness: RouterTestingHarness) {
    for (let tap = 0; tap < 6; tap++) {
      await press(harness, mapButton(elementOf(harness), 'Zoom in'));
    }
  }

  /** The thanks' "Back to the map", which says it in words. */
  const thanksLink = (element: HTMLElement) =>
    [...element.querySelectorAll('a')].find((link) =>
      /^(Back to the map|Retour à la carte)$/.test(textOf(link) ?? ''),
    );

  /** At the end of Lac Brome. */
  const douglassBeach = { latitude: 45.2262, longitude: -72.5171 };

  /**
   * Puts the pin where the page's map will: through the draft, as the pin
   * picker does.
   */
  const placePin = (coordinates: Coordinates) =>
    TestBed.inject(SuggestionDraft).followMap({
      ...coordinates,
      zoom: 16,
      closeEnough: true,
    });

  /** What the visitor writes about the beach, spaces and all. */
  const beachAsWritten = {
    coordinates: douglassBeach,
    name: ' Plage Douglass ',
    highlight: 'Fine sand at the end of Lake Brome.',
    details: 'Paid parking in summer, free on foot.',
    category: 'beach',
  };

  /** Fills in the form with `beachAsWritten`, as the visitor would. */
  async function writeAboutTheBeach(harness: RouterTestingHarness) {
    const element = elementOf(harness);
    await type(harness, field(element, 'Name'), beachAsWritten.name);
    await type(harness, field(element, 'Why go'), beachAsWritten.highlight);
    await type(
      harness,
      field(element, 'More details (optional)'),
      beachAsWritten.details,
    );
    const kinds = field<HTMLSelectElement>(element, 'Kind of place (optional)');
    kinds.value = beachAsWritten.category;
    kinds.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
  }

  async function press(harness: RouterTestingHarness, target: HTMLElement) {
    target.click();
    await harness.fixture.whenStable();
  }

  /** The page's own buttons, leaving out the map's. */
  const buttons = (element: HTMLElement) =>
    [...element.querySelectorAll('button')]
      .filter((candidate) => !candidate.closest('[role="region"]'))
      .map(textOf);

  function button(element: HTMLElement, name: string) {
    const found = [...element.querySelectorAll('button')].find(
      (candidate) => textOf(candidate) === name,
    );
    if (!found) throw new Error(`No button named ${name}`);
    return found;
  }

  it.each([
    [
      'en',
      ['Where is it?', 'Tell us more'],
      ['Name', 'Why go', 'More details (optional)', 'Kind of place (optional)'],
      'Send',
    ],
    [
      'fr',
      ['Où est-ce ?', 'Parlez-nous-en'],
      [
        'Nom',
        'Pourquoi y aller',
        'Plus de détails (facultatif)',
        'Type de lieu (facultatif)',
      ],
      'Envoyer',
    ],
  ] as const)(
    'shows, on a computer, where it is and the form on one screen: the fields in order, "Send" under them (%s)',
    async (language, titles, labels, send) => {
      const element = elementOf(
        await render(language === 'en' ? '/en/suggest' : '/fr/suggerer'),
      );

      expect(headings(element)).toEqual(titles);
      expect(
        fields(element).map((control) => [
          control.tagName,
          textOf((control as HTMLInputElement).labels?.[0]),
        ]),
      ).toEqual([
        ['INPUT', labels[0]],
        ['TEXTAREA', labels[1]],
        ['TEXTAREA', labels[2]],
        ['SELECT', labels[3]],
      ]);
      const lastField = fields(element).at(-1);
      expect(
        lastField?.compareDocumentPosition(button(element, send)) ??
          Node.DOCUMENT_POSITION_PRECEDING,
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(buttons(element)).toEqual([send]);
    },
  );

  it.each([
    [
      '/en/suggest',
      {
        title: 'Suggest a place',
        description:
          'Tell us about a place in Québec worth the trip: put the pin on it and say why go.',
        noindex: true,
      },
    ],
    [
      '/fr/suggerer',
      {
        title: 'Suggérer un lieu',
        description:
          'Faites-nous découvrir un lieu du Québec qui vaut le détour\u00a0: placez l’épingle et dites pourquoi y aller.',
        noindex: true,
      },
    ],
  ])(
    'names the page in its language for the browser tab and search engines, and asks not to be listed (%s)',
    async (url, head) => {
      await render(url);

      expect(TestBed.inject(PageHead).page()).toEqual(head);
    },
  );

  it.each([
    ['/en/suggest', 'Back to the map', '/en'],
    ['/fr/suggerer', 'Retour à la carte', '/fr'],
  ])(
    'has a back arrow at the top left to the map, in the page’s language (%s)',
    async (url, name, map) => {
      const element = elementOf(await render(url));

      const [first] = element.querySelectorAll('a');
      expect([
        first?.getAttribute('aria-label'),
        first?.getAttribute('href'),
      ]).toEqual([name, map]);
    },
  );

  it.each([
    [
      '/en/suggest',
      'Send',
      'Protected by Cloudflare Turnstile · Cloudflare’s privacy policy',
      'Cloudflare’s privacy policy',
    ],
    [
      '/fr/suggerer',
      'Envoyer',
      'Protégé par Cloudflare Turnstile · Politique de confidentialité de Cloudflare',
      'Politique de confidentialité de Cloudflare',
    ],
  ])(
    'says under "Send" that Turnstile protects the form, with Cloudflare’s privacy policy (%s)',
    async (url, send, line, policy) => {
      const element = elementOf(await render(url));

      const under = button(element, send).nextElementSibling;
      const link = under?.querySelector('a');
      expect(textOf(under)?.replace(/\s+/g, ' ')).toBe(line);
      expect([
        textOf(link),
        link?.getAttribute('href'),
        link?.getAttribute('target'),
        link?.getAttribute('rel'),
      ]).toEqual([
        policy,
        'https://www.cloudflare.com/privacypolicy/',
        '_blank',
        'noopener',
      ]);
    },
  );

  it('offers the kinds of place grouped by family, "Not sure" first', async () => {
    const element = elementOf(await render());

    const kinds = field<HTMLSelectElement>(element, 'Kind of place (optional)');

    const [first] = kinds.options;
    expect([textOf(first), first.value, first.parentElement]).toEqual([
      'Not sure',
      '',
      kinds,
    ]);
    expect(kinds.value).toBe('');
    const families = [...kinds.querySelectorAll('optgroup')];
    expect(families.map((family) => family.label)).toEqual([
      'Nature and outdoors',
      'Food and drink',
      'Culture and heritage',
      'Hidden gems',
    ]);
    expect(
      [...families[3].querySelectorAll('option')].map((kind) => [
        kind.value,
        textOf(kind),
      ]),
    ).toEqual([
      ['photoSpot', 'Photo spot'],
      ['unusual', 'Unusual place'],
      ['localFavourite', 'Local favourite'],
    ]);
    expect(kinds.options).toHaveLength(31);
  });

  it.each([
    ['Name', 80],
    ['Why go', 160],
    ['More details (optional)', 2000],
  ])(
    'stops each text at its limit and says how many characters are left once fewer than 20 remain (%s, %i)',
    async (label, limit) => {
      const harness = await render();
      const text = field(elementOf(harness), label);

      await type(harness, text, 'a'.repeat(limit - 20));
      const before = describedBy(text);
      await type(harness, text, 'a'.repeat(limit - 19));
      const nineteenLeft = describedBy(text);
      await type(harness, text, 'a'.repeat(limit - 1));

      expect(text.maxLength).toBe(limit);
      expect(before).toBe('');
      expect(nineteenLeft).toBe('19 characters left');
      expect(describedBy(text)).toBe('1 character left');
    },
  );

  it('says what is missing under each field that needs it, puts the cursor on the first and sends nothing', async () => {
    const harness = await render();
    const element = elementOf(harness);
    placePin(douglassBeach);
    await type(harness, field(element, 'Why go'), '   ');

    await press(harness, button(element, 'Send'));

    const name = field(element, 'Name');
    const whyGo = field(element, 'Why go');
    expect(describedBy(name)).toBe('Give the place a name');
    expect(describedBy(whyGo)).toBe('Say why it’s worth the trip');
    expect([name, whyGo].map((text) => text.ariaInvalid)).toEqual([
      'true',
      'true',
    ]);
    expect(field(element, 'More details (optional)').ariaInvalid).toBeNull();
    expect(document.activeElement).toBe(name);
    expect(box.sent).toEqual([]);
  });

  async function signedInWithDraft() {
    const harness = await render('/en/suggest', {
      on: 'computer',
      offerAccount: true,
    });
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);
    session.set({ accessToken: 'proof' });
    await harness.fixture.whenStable();
    return harness;
  }

  const linkLabel = 'Link this suggestion to my account';

  it('links by default and keeps the confirmation true after sign-out and a language switch', async () => {
    const send = vi.spyOn(box, 'send');
    const harness = await signedInWithDraft();
    const element = elementOf(harness);
    expect(field(element, linkLabel).checked).toBe(true);
    expect(send).not.toHaveBeenCalled();
    await press(harness, button(element, 'Send'));
    expect(send).toHaveBeenCalledExactlyOnceWith(
      createSuggestion({ ...beachAsWritten, locale: 'en' }),
      'proof',
    );
    expect(textOf(element.querySelector('[role=status]'))).toContain(
      'Your suggestion is linked to your account.',
    );
    session.set(null);
    await harness.navigateByUrl('/fr/suggerer');
    await harness.fixture.whenStable();
    expect(textOf(element.querySelector('[role=status]'))).toContain(
      'Votre suggestion est liée à votre compte.',
    );
  });

  it('keeps an anonymous choice with this draft only and sends no account proof', async () => {
    const send = vi.spyOn(box, 'send');
    const harness = await signedInWithDraft();
    const element = elementOf(harness);
    await press(harness, field(element, linkLabel));
    await harness.navigateByUrl('/fr/suggerer');
    await harness.fixture.whenStable();
    const frenchLabel = 'Lier cette suggestion à mon compte';
    expect(field(element, frenchLabel).checked).toBe(false);
    await press(harness, button(element, 'Envoyer'));
    expect(send).toHaveBeenCalledExactlyOnceWith(
      createSuggestion({ ...beachAsWritten, locale: 'fr' }),
      undefined,
    );
    expect(textOf(element.querySelector('[role=status]'))).not.toContain(
      'liée',
    );
    await press(harness, button(element, 'Suggérer un autre lieu'));
    expect(field(element, frenchLabel).checked).toBe(true);
  });

  it('does not silently send after local expiry, even on an implicit form submit', async () => {
    const send = vi.spyOn(box, 'send');
    const harness = await signedInWithDraft();
    const element = elementOf(harness);
    session.set('expired');
    element
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { cancelable: true }));
    await harness.fixture.whenStable();
    expect(send).not.toHaveBeenCalled();
    await press(harness, button(element, 'Send anonymously'));
    expect(send).toHaveBeenCalledExactlyOnceWith(
      createSuggestion({ ...beachAsWritten, locale: 'en' }),
      undefined,
    );
    await press(harness, button(element, 'Suggest another place'));
    expect(buttons(element)).toEqual(['Continue with email', 'Send']);
  });

  it('keeps the draft and sends anonymously after deliberately signing out', async () => {
    const send = vi.spyOn(box, 'send');
    const harness = await signedInWithDraft();
    const element = elementOf(harness);
    session.set(null);
    await harness.fixture.whenStable();
    expect(element.querySelector('input[type=checkbox]')).toBeNull();
    await press(harness, button(element, 'Send'));
    expect(send).toHaveBeenCalledExactlyOnceWith(
      createSuggestion({ ...beachAsWritten, locale: 'en' }),
      undefined,
    );
  });

  it('reports a failed send even when the token has already renewed', async () => {
    const send = vi.spyOn(box, 'send').mockImplementationOnce(async () => {
      session.set({ accessToken: 'new' });
      throw new SignInRequired();
    });
    const harness = await signedInWithDraft();
    const element = elementOf(harness);
    await press(harness, button(element, 'Send'));
    expect(element.textContent).toContain('We couldn’t send your suggestion');
    expect(send).toHaveBeenCalledOnce();
    expect(written(element)).toContain(beachAsWritten.name);
  });

  it('keeps the complete draft on a server refusal and waits for Send after signing in again', async () => {
    const send = vi
      .spyOn(box, 'send')
      .mockRejectedValueOnce(new SignInRequired());
    const harness = await signedInWithDraft();
    const element = elementOf(harness);
    await press(harness, button(element, 'Send'));
    expect(buttons(element)).toEqual([
      'Continue with email',
      'Send anonymously',
    ]);
    session.set({ accessToken: 'fresh' });
    await harness.fixture.whenStable();
    expect(send).toHaveBeenCalledOnce();
    expect(field(element, linkLabel).checked).toBe(true);
    await press(harness, button(element, 'Send'));
    expect(send).toHaveBeenLastCalledWith(
      createSuggestion({ ...beachAsWritten, locale: 'en' }),
      'fresh',
    );
  });

  it('keeps anonymous sending one tap away just below the invitation', async () => {
    const harness = await render('/en/suggest', {
      on: 'computer',
      offerAccount: true,
    });
    const element = elementOf(harness);
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);
    expect(buttons(element)).toEqual(['Continue with email', 'Send']);
    expect(
      fields(element)
        .at(-1)
        ?.compareDocumentPosition(button(element, 'Continue with email')),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await press(harness, button(element, 'Send'));
    expect(box.sent).toHaveLength(1);
  });

  it('sends what was written with the pin and thanks the visitor, with a way back to the map and to suggest another place', async () => {
    const harness = await render();
    const element = elementOf(harness);
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);

    await press(harness, button(element, 'Send'));

    expect(box.sent).toStrictEqual([
      createSuggestion({ ...beachAsWritten, locale: 'en' }),
    ]);
    expect(textOf(element.querySelector('[role="status"]'))).toBe(
      'Thanks! A content manager will review your suggestion before it shows on the map.',
    );
    expect(fields(element)).toEqual([]);
    const backToTheMap = thanksLink(element);
    expect([textOf(backToTheMap), backToTheMap?.getAttribute('href')]).toEqual([
      'Back to the map',
      '/en',
    ]);
    expect(buttons(element)).toEqual(['Suggest another place']);
  });

  it('sends the suggestion in the language the page is in at "Send", even after a switch', async () => {
    const harness = await render('/en/suggest');
    const element = elementOf(harness);
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);

    await harness.navigateByUrl('/fr/suggest');
    await harness.fixture.whenStable();
    await press(harness, button(element, 'Envoyer'));

    expect(box.sent).toStrictEqual([
      createSuggestion({ ...beachAsWritten, locale: 'fr' }),
    ]);
    expect(textOf(element.querySelector('[role="status"]'))).toBe(
      'Merci ! Un gestionnaire de contenu va examiner votre suggestion avant qu’elle n’apparaisse sur la carte.',
    );
    expect(thanksLink(element)?.getAttribute('href')).toBe('/fr');
  });

  it('says "Sending…" while it sends, and further taps send nothing more', async () => {
    /** A box that takes each suggestion once told to answer. */
    class SlowBox extends InMemorySuggestionBox {
      answer = () => undefined as void;
      private readonly answered = new Promise<void>((resolve) => {
        this.answer = resolve;
      });

      override async send(suggestion: Suggestion): Promise<void> {
        await this.answered;
        return super.send(suggestion);
      }
    }
    const slowBox = new SlowBox();
    box = slowBox;
    const harness = await render();
    const element = elementOf(harness);
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);
    const send = button(element, 'Send');

    await press(harness, send);
    const whileSending = textOf(send);
    await press(harness, send);
    await press(harness, send);
    slowBox.answer();
    await harness.fixture.whenStable();

    expect(whileSending).toBe('Sending…');
    expect(box.sent).toHaveLength(1);
  });

  /** What the page says went wrong, in English and then in French. */
  async function alertInBothLanguages(harness: RouterTestingHarness) {
    const element = elementOf(harness);
    const english = textOf(element.querySelector('[role="alert"]'));
    await harness.navigateByUrl('/fr/suggest');
    await harness.fixture.whenStable();
    const french = textOf(element.querySelector('[role="alert"]'));
    return [english, french];
  }

  /** What the form holds, field by field, in either language. */
  const written = (element: HTMLElement) =>
    fields(element).map((control) => (control as HTMLInputElement).value);

  it('says it could not send, and keeps what was written to try again', async () => {
    box.failWith(new Error('The suggestion box is out of reach'));
    const harness = await render();
    const element = elementOf(harness);
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);

    await press(harness, button(element, 'Send'));

    expect(written(element)).toEqual([
      beachAsWritten.name,
      beachAsWritten.highlight,
      beachAsWritten.details,
      beachAsWritten.category,
    ]);
    expect(buttons(element)).toEqual(['Send']);
    expect(await alertInBothLanguages(harness)).toEqual([
      'We couldn’t send your suggestion. Check your connection and try again.',
      'Nous n’avons pas pu envoyer votre suggestion. Vérifiez votre connexion et réessayez.',
    ]);
  });

  it('says the visitor can send more tomorrow past 5 a day, and keeps what was written', async () => {
    box.failWith(new TooManySuggestions());
    const harness = await render();
    const element = elementOf(harness);
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);

    await press(harness, button(element, 'Send'));

    expect(written(element)).toEqual([
      beachAsWritten.name,
      beachAsWritten.highlight,
      beachAsWritten.details,
      beachAsWritten.category,
    ]);
    expect(await alertInBothLanguages(harness)).toEqual([
      'You’ve sent 5 suggestions today, thank you! You can send more tomorrow.',
      'Vous avez envoyé 5 suggestions aujourd’hui, merci\u00a0! Vous pourrez en envoyer d’autres demain.',
    ]);
  });
  it('"Suggest another place" starts again with an empty form and the pin where it was', async () => {
    const harness = await render();
    const element = elementOf(harness);
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);
    await press(harness, button(element, 'Send'));

    await press(harness, button(element, 'Suggest another place'));

    expect(written(element)).toEqual(['', '', '', '']);
    await type(harness, field(element, 'Name'), 'Plage publique de Knowlton');
    await type(harness, field(element, 'Why go'), 'A swim in the village.');
    await press(harness, button(element, 'Send'));
    expect(
      box.sent.map(({ name, coordinates }) => [name, coordinates]),
    ).toEqual([
      ['Plage Douglass', douglassBeach],
      ['Plage publique de Knowlton', douglassBeach],
    ]);
  });

  it('keeps what was written and the pin while the visitor goes to the map and back, and in the other language', async () => {
    const harness = await render('/en/suggest');
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);

    await harness.navigateByUrl('/en');
    await harness.fixture.whenStable();
    await harness.navigateByUrl('/fr/suggerer');
    await harness.fixture.whenStable();

    const element = elementOf(harness);
    expect(written(element)).toEqual([
      beachAsWritten.name,
      beachAsWritten.highlight,
      beachAsWritten.details,
      beachAsWritten.category,
    ]);
    await press(harness, button(element, 'Envoyer'));
    expect(box.sent).toStrictEqual([
      createSuggestion({ ...beachAsWritten, locale: 'fr' }),
    ]);
  });

  it('keeps the thanks through a language switch, and leaves an empty form for next time once the visitor goes back to the map', async () => {
    const harness = await render('/en/suggest');
    placePin(douglassBeach);
    await writeAboutTheBeach(harness);
    await press(harness, button(elementOf(harness), 'Send'));

    await harness.navigateByUrl('/fr/suggerer');
    await harness.fixture.whenStable();
    const thanks = textOf(elementOf(harness).querySelector('[role="status"]'));
    const backToTheMap = thanksLink(elementOf(harness));
    if (!backToTheMap) throw new Error('No way back to the map');
    await press(harness, backToTheMap);
    const map = TestBed.inject(Router).url;
    await harness.navigateByUrl('/en/suggest');
    await harness.fixture.whenStable();

    expect(thanks).toBe(
      'Merci\u00a0! Un gestionnaire de contenu va examiner votre suggestion avant qu’elle n’apparaisse sur la carte.',
    );
    expect(map).toBe('/fr');
    expect(written(elementOf(harness))).toEqual(['', '', '', '']);
    expect(box.sent).toHaveLength(1);
  });

  /** The part of the page under the heading `title`. */
  const sectionTitled = (element: HTMLElement, title: string) =>
    [...element.querySelectorAll('h2')]
      .find((heading) => textOf(heading) === title)
      ?.closest('section');

  it('says to zoom in, under the map, when "Send" has no pin, and sends nothing', async () => {
    const harness = await render();
    const element = elementOf(harness);
    await type(harness, field(element, 'Name'), 'Plage Douglass');
    await type(harness, field(element, 'Why go'), 'Fine sand.');

    await press(harness, button(element, 'Send'));

    expect(
      textOf(
        sectionTitled(element, 'Where is it?')?.querySelector('[role="alert"]'),
      ),
    ).toBe('Zoom in to put the pin on the place');
    expect(box.sent).toEqual([]);
  });

  /** Burlington, Vermont: some 40 km south of Québec. */
  const burlington = { latitude: 44.4759, longitude: -73.2121 };

  it('says Détour covers Québec only, under the map, when the pin is outside it, sends nothing and keeps what was written', async () => {
    const harness = await render();
    const element = elementOf(harness);
    placePin(burlington);
    await writeAboutTheBeach(harness);

    await press(harness, button(element, 'Send'));

    expect(box.sent).toEqual([]);
    expect(field(element, 'Name').value).toBe(beachAsWritten.name);
    expect(await alertInBothLanguages(harness)).toEqual([
      'Détour covers Québec only: move the pin into Québec',
      'Détour couvre seulement le Québec\u00a0: placez l’épingle au Québec',
    ]);
  });

  it('sends a pin on Lake Memphrémagog some 300 m north of the border with Vermont', async () => {
    const harness = await render();
    const element = elementOf(harness);
    // The border crosses the lake at about 45.0045° north.
    placePin({ latitude: 45.0075, longitude: -72.25 });
    await writeAboutTheBeach(harness);

    await press(harness, button(element, 'Send'));

    expect(box.sent).toHaveLength(1);
  });

  it('withdraws the pin once the map zooms back out too far, so "Send" says to zoom in', async () => {
    const harness = await render();
    const element = elementOf(harness);
    await zoomInCloseEnough(harness);
    for (let tap = 0; tap < 3; tap++) {
      await press(harness, mapButton(element, 'Zoom out'));
    }
    await type(harness, field(element, 'Name'), 'Plage Douglass');
    await type(harness, field(element, 'Why go'), 'Fine sand.');

    await press(harness, button(element, 'Send'));

    expect(
      textOf(
        sectionTitled(element, 'Where is it?')?.querySelector(
          ':scope > [role="alert"]',
        ),
      ),
    ).toBe('Zoom in to put the pin on the place');
    expect(box.sent).toEqual([]);
  });

  /** Opens the page from the map, as the map's pill does, with its view. */
  async function openFromTheMap(
    harness: RouterTestingHarness,
    mapView: { latitude: number; longitude: number; zoom: number },
  ) {
    await TestBed.inject(Router).navigateByUrl('/en/suggest', {
      state: { mapView },
    });
    await harness.fixture.whenStable();
  }

  /** Writes a name and a why go, then sends: what was sent says the pin. */
  async function sendSomething(harness: RouterTestingHarness) {
    const element = elementOf(harness);
    await type(harness, field(element, 'Name'), 'Plage Douglass');
    await type(harness, field(element, 'Why go'), 'Fine sand.');
    await press(harness, button(element, 'Send'));
  }

  /** Knowlton's village beach, where the visitor's map was. */
  const knowltonBeach = { latitude: 45.2155, longitude: -72.5134 };

  it('starts the map on the unlocked areas the page carries, when nothing brings a view', async () => {
    // Memphrémagog alone, as a box around Magog.
    await render('/en/suggest', {
      on: 'computer',
      unlockedBorders: [
        {
          name: 'Memphrémagog',
          polygons: [
            [
              [
                [-72.4, 45.0],
                [-71.9, 45.0],
                [-71.9, 45.4],
                [-72.4, 45.4],
                [-72.4, 45.0],
              ],
            ],
          ],
        },
      ],
    });

    const view = TestBed.inject(SuggestionDraft).view();
    expect(view?.latitude).toBeCloseTo(45.2, 1);
    expect(view?.longitude).toBeCloseTo(-72.15, 1);
  });

  it('starts the map at the view the navigation brings, from the map page', async () => {
    const harness = await render('/en');

    await openFromTheMap(harness, { ...knowltonBeach, zoom: 15 });
    await sendSomething(harness);

    expect(box.sent.map(({ coordinates }) => coordinates)).toEqual([
      knowltonBeach,
    ]);
  });

  it('keeps a pin already placed rather than the view the navigation brings', async () => {
    const harness = await render('/en/suggest');
    placePin(douglassBeach);
    await harness.navigateByUrl('/en');
    await harness.fixture.whenStable();

    await openFromTheMap(harness, { ...knowltonBeach, zoom: 15 });
    await sendSomething(harness);

    expect(box.sent.map(({ coordinates }) => coordinates)).toEqual([
      douglassBeach,
    ]);
  });

  it.each([
    [
      'the back arrow',
      (harness: RouterTestingHarness) =>
        press(harness, elementOf(harness).querySelector('a') as HTMLElement),
    ],
    [
      'the browser’s Back',
      async (harness: RouterTestingHarness) => {
        // As the app's first navigation does: the router follows Back.
        TestBed.inject(Router).setUpLocationChangeListener();
        TestBed.inject(Location).back();
        // It does on a later turn.
        await vi.waitFor(() =>
          expect(TestBed.inject(Router).url).not.toBe('/en/suggest'),
        );
        await harness.fixture.whenStable();
      },
    ],
  ])(
    'leaving the thanks by %s starts the next visit afresh, at the view the pill brings',
    async (_way, leave) => {
      const harness = await render('/en');
      await openFromTheMap(harness, { ...douglassBeach, zoom: 15 });
      await sendSomething(harness);

      await leave(harness);
      const left = TestBed.inject(Router).url;
      await openFromTheMap(harness, { ...knowltonBeach, zoom: 15 });
      const written = fields(elementOf(harness)).map(
        (control) => (control as HTMLInputElement).value,
      );
      await sendSomething(harness);

      expect(left).toBe('/en');
      expect(written).toEqual(['', '', '', '']);
      expect(box.sent.map(({ coordinates }) => coordinates)).toEqual([
        douglassBeach,
        knowltonBeach,
      ]);
    },
  );

  /** The browser's Back, which the router follows as the app's does. */
  async function goBack(harness: RouterTestingHarness) {
    TestBed.inject(Router).setUpLocationChangeListener();
    const before = TestBed.inject(Router).url;
    TestBed.inject(Location).back();
    // The router follows it on a later turn, when the address changes.
    await vi.waitFor(() => expect(TestBed.inject(Router).url).not.toBe(before));
    await harness.fixture.whenStable();
  }

  it('on a phone, leaving the thanks by the browser’s Back starts the next visit afresh, at the view the pill brings', async () => {
    const harness = await render('/en', { on: 'phone' });
    await openFromTheMap(harness, { ...douglassBeach, zoom: 15 });
    await press(harness, button(elementOf(harness), 'Next'));
    await sendSomething(harness);

    await goBack(harness);
    const left = TestBed.inject(Router).url;
    await openFromTheMap(harness, { ...knowltonBeach, zoom: 15 });
    const step = headings(elementOf(harness));
    await press(harness, button(elementOf(harness), 'Next'));
    const written = fields(elementOf(harness)).map(
      (control) => (control as HTMLInputElement).value,
    );
    await sendSomething(harness);

    expect(left).toBe('/en');
    expect(step).toEqual(['Where is it?']);
    expect(written).toEqual(['', '', '', '']);
    expect(box.sent.map(({ coordinates }) => coordinates)).toEqual([
      douglassBeach,
      knowltonBeach,
    ]);
  });

  it('on a phone, "Suggest another place" leaves no extra step in the history: Back then leaves the page', async () => {
    const harness = await render('/en', { on: 'phone' });
    await openFromTheMap(harness, { ...douglassBeach, zoom: 15 });
    await press(harness, button(elementOf(harness), 'Next'));
    await sendSomething(harness);
    await press(harness, button(elementOf(harness), 'Suggest another place'));

    await goBack(harness);

    expect(TestBed.inject(Router).url).toBe('/en');
  });

  it('leaving while the suggestion is on its way starts the next visit afresh once it is sent', async () => {
    class SlowBox extends InMemorySuggestionBox {
      answer = () => undefined as void;
      private readonly answered = new Promise<void>((resolve) => {
        this.answer = resolve;
      });

      override async send(suggestion: Suggestion): Promise<void> {
        await this.answered;
        return super.send(suggestion);
      }
    }
    const slowBox = new SlowBox();
    box = slowBox;
    const harness = await render('/en');
    await openFromTheMap(harness, { ...douglassBeach, zoom: 15 });
    await sendSomething(harness);

    await press(harness, elementOf(harness).querySelector('a') as HTMLElement);
    slowBox.answer();
    await harness.fixture.whenStable();
    await openFromTheMap(harness, { ...knowltonBeach, zoom: 15 });
    const written = fields(elementOf(harness)).map(
      (control) => (control as HTMLInputElement).value,
    );
    await sendSomething(harness);

    expect(written).toEqual(['', '', '', '']);
    expect(box.sent.map(({ coordinates }) => coordinates)).toEqual([
      douglassBeach,
      knowltonBeach,
    ]);
  });

  it('follows the screen live, between one screen and the phone’s steps', async () => {
    let wide = false;
    const listeners: (() => void)[] = [];
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          get matches() {
            return query === '(min-width: 48rem)' && wide;
          },
          media: query,
          addEventListener: (_type: string, listener: () => void) =>
            listeners.push(listener),
          removeEventListener: () => undefined,
        }) as unknown as MediaQueryList,
    );
    const harness = await render('/en/suggest', { on: 'phone' });
    const turn = async (toWide: boolean) => {
      wide = toWide;
      for (const listener of listeners) listener();
      await harness.fixture.whenStable();
      return headings(elementOf(harness));
    };

    const phone = headings(elementOf(harness));
    const computer = await turn(true);
    const phoneAgain = await turn(false);

    expect(phone).toEqual(['Where is it?']);
    expect(computer).toEqual(['Where is it?', 'Tell us more']);
    expect(phoneAgain).toEqual(['Where is it?']);
  });

  describe('on a phone', () => {
    /** The line the button sits in, read whole, as the browser shows it. */
    const lineOf = (target: HTMLElement) =>
      textOf(target.parentElement)?.replace(/\s+/g, ' ');

    it('starts with "Where is it?" and "Next", then "Tell us more" with "Pin placed · Change" once the pin is placed', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      const element = elementOf(harness);
      const first = [headings(element), buttons(element), fields(element)];

      placePin(douglassBeach);
      await press(harness, button(element, 'Next'));
      const second = [
        headings(element),
        fields(element).length,
        buttons(element),
        lineOf(button(element, 'Change')),
      ];
      await press(harness, button(element, 'Change'));

      expect(first).toEqual([['Where is it?'], ['Next'], []]);
      expect(second).toEqual([
        ['Tell us more'],
        4,
        ['Change', 'Send'],
        'Pin placed · Change',
      ]);
      expect(headings(element)).toEqual(['Where is it?']);
    });

    it('says to zoom in when "Next" has no pin, and stays on the map', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      const element = elementOf(harness);

      await press(harness, button(element, 'Next'));

      expect(headings(element)).toEqual(['Where is it?']);
      expect(textOf(element.querySelector('[role="alert"]'))).toBe(
        'Zoom in to put the pin on the place',
      );
    });

    it('says Détour covers Québec only when "Next" has a pin outside it, and stays on the map', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      const element = elementOf(harness);
      placePin(burlington);

      await press(harness, button(element, 'Next'));

      expect(headings(element)).toEqual(['Where is it?']);
      expect(textOf(element.querySelector('[role="alert"]'))).toBe(
        'Détour covers Québec only: move the pin into Québec',
      );
    });

    it('keeps the step the visitor is on through a language switch', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      placePin(douglassBeach);
      await press(harness, button(elementOf(harness), 'Next'));

      await harness.navigateByUrl('/fr/suggerer');
      await harness.fixture.whenStable();

      expect(headings(elementOf(harness))).toEqual(['Parlez-nous-en']);
    });

    it('places the pin once the map is zoomed in close enough, then "Next" goes on', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });

      await zoomInCloseEnough(harness);
      await press(harness, button(elementOf(harness), 'Next'));

      expect(headings(elementOf(harness))).toEqual(['Tell us more']);
    });

    it('the browser’s back button goes from "Tell us more" back to the map', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      placePin(douglassBeach);
      await press(harness, button(elementOf(harness), 'Next'));

      TestBed.inject(Location).back();
      await harness.fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/en/suggest');
      expect(headings(elementOf(harness))).toEqual(['Where is it?']);
    });

    it('"Change" takes the step back out of the history, so forward goes to the form again', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      placePin(douglassBeach);
      await press(harness, button(elementOf(harness), 'Next'));
      await press(harness, button(elementOf(harness), 'Change'));
      const afterChange = headings(elementOf(harness));

      TestBed.inject(Location).forward();
      await harness.fixture.whenStable();

      expect(afterChange).toEqual(['Where is it?']);
      expect(headings(elementOf(harness))).toEqual(['Tell us more']);
    });

    it('"Change" still goes back to the map after a language switch', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      placePin(douglassBeach);
      await press(harness, button(elementOf(harness), 'Next'));
      await harness.navigateByUrl('/fr/suggerer');
      await harness.fixture.whenStable();

      await press(harness, button(elementOf(harness), 'Modifier'));

      expect(TestBed.inject(Router).url).toBe('/fr/suggerer');
      expect(headings(elementOf(harness))).toEqual(['Où est-ce\u00a0?']);
    });

    it('"Suggest another place" leaves the phone on the map step, with the pin kept', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      placePin(douglassBeach);
      await press(harness, button(elementOf(harness), 'Next'));
      await sendSomething(harness);

      await press(harness, button(elementOf(harness), 'Suggest another place'));
      const step = headings(elementOf(harness));
      await press(harness, button(elementOf(harness), 'Next'));

      expect(step).toEqual(['Where is it?']);
      expect(headings(elementOf(harness))).toEqual(['Tell us more']);
    });

    it.each([
      [
        '"Change"',
        (harness: RouterTestingHarness) =>
          press(harness, button(elementOf(harness), 'Change')),
      ],
      [
        'the browser’s Back',
        async (harness: RouterTestingHarness) => {
          TestBed.inject(Location).back();
          await harness.fixture.whenStable();
        },
      ],
    ])(
      'after "Suggest another place", %s goes from the form back to the map',
      async (_way, goBack) => {
        const harness = await render('/en/suggest', { on: 'phone' });
        placePin(douglassBeach);
        await press(harness, button(elementOf(harness), 'Next'));
        await sendSomething(harness);
        await press(
          harness,
          button(elementOf(harness), 'Suggest another place'),
        );
        await press(harness, button(elementOf(harness), 'Next'));

        await goBack(harness);

        expect(headings(elementOf(harness))).toEqual(['Where is it?']);
      },
    );

    it('"Back to the map" leaves the phone on the map step and forgets the pin, so the pill’s view counts next time', async () => {
      const harness = await render('/en/suggest', { on: 'phone' });
      placePin(douglassBeach);
      await press(harness, button(elementOf(harness), 'Next'));
      await sendSomething(harness);
      const backToTheMap = thanksLink(elementOf(harness));
      if (!backToTheMap) throw new Error('No way back to the map');
      await press(harness, backToTheMap);

      await openFromTheMap(harness, { ...knowltonBeach, zoom: 15 });
      const step = headings(elementOf(harness));
      await press(harness, button(elementOf(harness), 'Next'));
      await sendSomething(harness);

      expect(step).toEqual(['Where is it?']);
      expect(box.sent.map(({ coordinates }) => coordinates)).toEqual([
        douglassBeach,
        knowltonBeach,
      ]);
    });
  });
});
