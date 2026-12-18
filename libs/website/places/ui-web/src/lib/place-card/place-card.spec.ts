import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { FakeResizeObserver } from '../../testing/fake-resize-observer';
import { stubModalDialogs } from '../../testing/modal-dialogs';
import type { ScreenArea } from '../screen-area';
import { PlaceCard, type PlaceCardView } from './place-card';

describe('PlaceCard', () => {
  const lookout: PlaceCardView = {
    name: 'Mont Pinacle lookout',
    highlight: 'The whole valley at your feet.',
    description: 'A short, steep trail to a view over the valley.',
    facts: {
      visitLength: 'hour',
      seasons: ['summer', 'fall'],
      cost: 'free',
      effort: 'hard',
    },
    tips: ['Park by the road.', 'Best at sunset.'],
    photos: [
      {
        src: 'places/mont-pinacle-lookout.webp',
        alt: 'The valley seen from the top',
      },
    ],
    directions: [
      {
        app: 'googleMaps',
        href: 'https://www.google.com/maps/dir/?api=1&destination=45.0384,-72.7867',
        newTab: true,
      },
    ],
    share: {
      text: 'Mont Pinacle lookout: The whole valley at your feet.\nhttps://detour.test/en/places/mont-pinacle-lookout',
      link: 'https://detour.test/en/places/mont-pinacle-lookout',
      way: 'copy',
    },
  };

  async function render(
    place: PlaceCardView = lookout,
    language: Language = 'en',
  ) {
    await TestBed.configureTestingModule({
      imports: [PlaceCard],
      providers: [
        provideI18nTesting(language),
        // Any address, for the link to the full page.
        provideRouter([{ path: '**', children: [] }]),
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlaceCard);
    fixture.componentRef.setInput('place', place);
    await fixture.whenStable();
    return fixture;
  }

  it('is a dialog named after the place', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    const dialog = element.querySelector('[role="dialog"]');
    const labelId = dialog?.getAttribute('aria-labelledby') ?? '';
    expect(element.querySelector(`#${labelId}`)?.textContent?.trim()).toBe(
      'Mont Pinacle lookout',
    );
  });

  it('shows the name as a heading', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(element.querySelector('h2')?.textContent?.trim()).toBe(
      'Mont Pinacle lookout',
    );
  });

  describe('category', () => {
    const category = (element: HTMLElement) =>
      element.querySelector('hgroup p')?.textContent?.trim();

    it.each([
      ['en', 'Lookout'],
      ['fr', 'Belvédère'],
    ] as const)(
      'says what kind of place it is, above its name, in %s',
      async (language, label) => {
        const element = (
          await render({ ...lookout, category: 'lookout' }, language)
        ).nativeElement as HTMLElement;

        expect(category(element)).toBe(label);
        expect(element.querySelector('hgroup h2')?.textContent?.trim()).toBe(
          'Mont Pinacle lookout',
        );
      },
    );

    it('writes it in the colour of its family, like its pin', async () => {
      const element = (await render({ ...lookout, category: 'vineyard' }))
        .nativeElement as HTMLElement;

      expect(element.querySelector('hgroup p')?.classList).toContain(
        'text-pin-food-and-drink',
      );
    });

    it('says nothing when nobody has picked one yet', async () => {
      const element = (await render()).nativeElement as HTMLElement;

      expect(category(element)).toBeUndefined();
    });
  });

  it('shows the description', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(element.textContent).toContain(
      'A short, steep trail to a view over the valley.',
    );
  });

  it('says why to go', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(element.textContent).toContain('The whole valley at your feet.');
  });

  describe('quick facts', () => {
    function facts(element: HTMLElement) {
      return [...element.querySelectorAll('dl > div')].map((fact) => [
        fact.querySelector('dt')?.textContent?.trim(),
        fact.querySelector('dd')?.textContent?.trim(),
      ]);
    }

    it('names each fact and its value', async () => {
      const element = (await render()).nativeElement as HTMLElement;

      expect(facts(element)).toEqual([
        ['Time to plan', 'About 1 h'],
        ['Best seasons', 'Summer, fall'],
        ['Cost', 'Free'],
        ['Effort', 'Demanding'],
      ]);
    });

    it('says all year when every season is good', async () => {
      const element = (
        await render({
          ...lookout,
          facts: { seasons: ['spring', 'summer', 'fall', 'winter'] },
        })
      ).nativeElement as HTMLElement;

      expect(facts(element)).toEqual([['Best seasons', 'All year']]);
    });

    it('leaves out the facts it does not have', async () => {
      const element = (await render({ ...lookout, facts: { cost: 'paid' } }))
        .nativeElement as HTMLElement;

      expect(facts(element)).toEqual([['Cost', 'Paid']]);
    });

    it('says free with some fees apart from paid', async () => {
      const element = (
        await render({ ...lookout, facts: { cost: 'someFees' } })
      ).nativeElement as HTMLElement;

      expect(facts(element)).toEqual([['Cost', 'Free, some fees']]);
    });

    it('shows no fact list without facts', async () => {
      const element = (await render({ ...lookout, facts: {} }))
        .nativeElement as HTMLElement;

      expect(element.querySelector('dl')).toBeNull();
    });

    it('speaks the language of the page', async () => {
      const element = (await render(lookout, 'fr'))
        .nativeElement as HTMLElement;

      expect(facts(element)).toEqual([
        ['Temps à prévoir', 'Environ 1 h'],
        ['Meilleures saisons', 'Été, automne'],
        ['Coût', 'Gratuit'],
        ['Effort', 'Exigeant'],
      ]);
    });
  });

  describe('tips', () => {
    it('lists them under good to know', async () => {
      const element = (await render()).nativeElement as HTMLElement;

      expect(element.querySelector('h3')?.textContent?.trim()).toBe(
        'Good to know',
      );
      expect(
        [...element.querySelectorAll('li')].map((tip) =>
          tip.textContent?.trim(),
        ),
      ).toEqual(['Park by the road.', 'Best at sunset.']);
    });

    it('shows no good to know without tips', async () => {
      const element = (await render({ ...lookout, tips: [] }))
        .nativeElement as HTMLElement;

      expect(element.querySelector('h3')).toBeNull();
      expect(element.querySelector('ul')).toBeNull();
    });
  });

  it('shows the photo with its alternative text', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    const photo = element.querySelector('img');
    expect(photo?.getAttribute('src')).toBe('places/mont-pinacle-lookout.webp');
    expect(photo?.getAttribute('alt')).toBe('The valley seen from the top');
  });

  it('shows a single photo without a carousel', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(
      element.querySelector('[aria-roledescription="carousel"]'),
    ).toBeNull();
    expect(element.querySelector('button[aria-label="Next photo"]')).toBeNull();
  });

  it('shows several photos in a carousel, the first one first', async () => {
    const element = (
      await render({
        ...lookout,
        photos: [
          ...lookout.photos,
          { src: 'places/mont-pinacle-lookout-2.webp', alt: 'The orchards' },
        ],
      })
    ).nativeElement as HTMLElement;

    const carousel = element.querySelector('[aria-roledescription="carousel"]');
    expect(carousel?.querySelectorAll('img')).toHaveLength(2);
    expect(carousel?.querySelector('img')?.alt).toBe(
      'The valley seen from the top',
    );
  });

  describe('full screen', () => {
    const twoPhotos: PlaceCardView = {
      ...lookout,
      photos: [
        ...lookout.photos,
        { src: 'places/mont-pinacle-lookout-2.webp', alt: 'The orchards' },
      ],
    };

    beforeEach(() => stubModalDialogs());

    function enlarge(element: HTMLElement): HTMLButtonElement {
      const found = element.querySelector<HTMLButtonElement>(
        'button[aria-label="Show the photo full screen"]',
      );
      if (!found) throw new Error('No full-screen button');
      return found;
    }

    const viewer = (element: HTMLElement) =>
      element.querySelector<HTMLDialogElement>('dt-photo-viewer dialog');

    it('offers it on computers only', async () => {
      const element = (await render()).nativeElement as HTMLElement;

      expect(enlarge(element).classList).toContain('hidden');
      expect(enlarge(element).classList).toContain('md:flex');
      expect(viewer(element)).toBeNull();
    });

    it('shows the single photo full screen', async () => {
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;

      enlarge(element).click();
      await fixture.whenStable();

      expect(viewer(element)?.open).toBe(true);
      expect(viewer(element)?.querySelector('img')?.alt).toBe(
        'The valley seen from the top',
      );
    });

    it('opens on the photo the carousel shows', async () => {
      const fixture = await render(twoPhotos);
      const element = fixture.nativeElement as HTMLElement;
      element
        .querySelector<HTMLButtonElement>('button[aria-label="Next photo"]')
        ?.click();
      await fixture.whenStable();

      enlarge(element).click();
      await fixture.whenStable();

      expect(viewer(element)?.querySelector('img')?.alt).toBe('The orchards');
    });

    it('closes the photos when the card moves to another place', async () => {
      const fixture = await render(twoPhotos);
      const element = fixture.nativeElement as HTMLElement;
      enlarge(element).click();
      await fixture.whenStable();

      fixture.componentRef.setInput('place', lookout);
      await fixture.whenStable();

      expect(viewer(element)).toBeNull();
    });

    it('leaves the place open when Escape closes the photos', async () => {
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;
      let closed = 0;
      fixture.componentInstance.closed.subscribe(() => closed++);
      enlarge(element).click();
      await fixture.whenStable();

      viewer(element)?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      await fixture.whenStable();

      expect(viewer(element)).toBeNull();
      expect(closed).toBe(0);
    });
  });

  it('gives each card its own heading id', async () => {
    const first = (await render()).nativeElement as HTMLElement;
    const second = TestBed.createComponent(PlaceCard);
    second.componentRef.setInput('place', lookout);
    await second.whenStable();

    expect(first.querySelector('h2')?.id).not.toBe(
      (second.nativeElement as HTMLElement).querySelector('h2')?.id,
    );
  });

  describe('as a popup', () => {
    const fullPageLink = (element: HTMLElement) =>
      element.querySelector<HTMLAnchorElement>(
        'a[aria-label="Open full page"]',
      );

    it('links to the full page of the place, on computers', async () => {
      const fixture = await render();
      fixture.componentRef.setInput('fullPage', '/en/places/mont-pinacle');
      await fixture.whenStable();

      const link = fullPageLink(fixture.nativeElement);
      expect(link?.getAttribute('href')).toBe('/en/places/mont-pinacle');
      // A phone's card already fills the screen.
      expect(link?.classList).toContain('hidden');
      expect(link?.classList).toContain('md:flex');
    });

    it('follows the link inside the site', async () => {
      const fixture = await render();
      fixture.componentRef.setInput('fullPage', '/en/places/mont-pinacle');
      await fixture.whenStable();

      fullPageLink(fixture.nativeElement)?.click();
      await fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/en/places/mont-pinacle');
    });

    it('has no link when there is no full page', async () => {
      expect(fullPageLink((await render()).nativeElement)).toBeNull();
    });

    it('names the link in the language of the page', async () => {
      const fixture = await render(lookout, 'fr');
      fixture.componentRef.setInput('fullPage', '/fr/lieux/mont-pinacle');
      await fixture.whenStable();

      expect(
        (fixture.nativeElement as HTMLElement).querySelector(
          'a[aria-label="Ouvrir en pleine page"]',
        ),
      ).not.toBeNull();
    });

    it('sits over its pin on computers', async () => {
      const dialog = (
        (await render()).nativeElement as HTMLElement
      ).querySelector('[role="dialog"]');

      expect(dialog?.classList).toContain('md:w-80');
    });
  });

  describe('as a full page', () => {
    async function renderFull() {
      const fixture = await render();
      fixture.componentRef.setInput('full', true);
      await fixture.whenStable();
      return fixture.nativeElement as HTMLElement;
    }

    it('fills the screen on computers too, under the header', async () => {
      const dialog = (await renderFull()).querySelector('[role="dialog"]');

      expect(dialog?.classList).toContain('fixed');
      expect(dialog?.classList).toContain('inset-0');
      expect(dialog?.classList).not.toContain('md:w-80');
      expect(dialog?.classList).toContain('md:pt-20');
    });

    it('puts the photos beside the text on computers', async () => {
      const element = await renderFull();

      expect(
        element.querySelector('img')?.closest('.md\\:grid-cols-2'),
      ).not.toBeNull();
    });

    it('has no link to itself', async () => {
      const fixture = await render();
      fixture.componentRef.setInput('fullPage', '/en/places/mont-pinacle');
      fixture.componentRef.setInput('full', true);
      await fixture.whenStable();

      expect(
        (fixture.nativeElement as HTMLElement).querySelector(
          'a[aria-label="Open full page"]',
        ),
      ).toBeNull();
    });
  });

  describe('directions', () => {
    // Without a full page to link to, the card's only links are the directions.
    const links = (element: HTMLElement) => [
      ...element.querySelectorAll<HTMLAnchorElement>('a'),
    ];

    it.each([
      ['en', 'Directions'],
      ['fr', 'Itinéraire'],
    ] as const)(
      "shows one way to go as a button reading Directions, or Itinéraire in French, that leads to the place's link: %s",
      async (language, label) => {
        const href = 'geo:45.0384,-72.7867?q=45.0384,-72.7867';
        const element = (
          await render(
            {
              ...lookout,
              directions: [{ app: 'system', href, newTab: false }],
            },
            language,
          )
        ).nativeElement as HTMLElement;

        const [link, ...others] = links(element);
        expect(others).toEqual([]);
        expect(link?.textContent?.trim()).toBe(label);
        expect(link?.getAttribute('href')).toBe(href);
      },
    );

    it.each([
      [true, '_blank', 'noopener'],
      [false, null, null],
    ])(
      'opens a link in a new tab, leaving Détour open, only when the link asks for it: %s',
      async (newTab, target, rel) => {
        const element = (
          await render({
            ...lookout,
            directions: [
              { app: 'googleMaps', href: 'https://maps.test/', newTab },
            ],
          })
        ).nativeElement as HTMLElement;

        const [link] = links(element);
        expect(link?.getAttribute('target')).toBe(target);
        expect(link?.getAttribute('rel')).toBe(rel);
      },
    );

    describe('with two ways to go', () => {
      const twoWays: PlaceCardView = {
        ...lookout,
        directions: [
          {
            app: 'appleMaps',
            href: 'https://maps.apple.com/?daddr=45.0384,-72.7867',
            newTab: false,
          },
          {
            app: 'googleMaps',
            href: 'https://www.google.com/maps/dir/?api=1&destination=45.0384,-72.7867',
            newTab: false,
          },
        ],
      };

      it.each([
        ['fr', ['Plans', 'Google Maps']],
        ['en', ['Apple Maps', 'Google Maps']],
      ] as const)(
        'shows two ways to go as links reading Plans and Google Maps in French, Apple Maps and Google Maps in English: %s',
        async (language, labels) => {
          const element = (await render(twoWays, language))
            .nativeElement as HTMLElement;

          expect(
            links(element).map((link) => link.textContent?.trim()),
          ).toEqual(labels);
        },
      );

      it.each([
        [
          'fr',
          'Sommet Rond',
          [
            'Itinéraire vers Sommet Rond dans Plans',
            'Itinéraire vers Sommet Rond dans Google Maps',
          ],
        ],
        [
          'en',
          'Round Top',
          [
            'Directions to Round Top in Apple Maps',
            'Directions to Round Top in Google Maps',
          ],
        ],
      ] as const)(
        'tells screen readers the place and the app each link leads to, in the language of the page: %s',
        async (language, name, spoken) => {
          const element = (await render({ ...twoWays, name }, language))
            .nativeElement as HTMLElement;

          expect(
            links(element).map((link) => link.getAttribute('aria-label')),
          ).toEqual(spoken);
        },
      );
    });

    it.each([
      [
        'en',
        'googleMaps',
        'Round Top',
        'Directions to Round Top in Google Maps',
      ],
      [
        'fr',
        'googleMaps',
        'Sommet Rond',
        'Itinéraire vers Sommet Rond dans Google Maps',
      ],
      // Détour doesn't know which app will open.
      ['en', 'system', 'Round Top', 'Directions to Round Top'],
      ['fr', 'system', 'Sommet Rond', 'Itinéraire vers Sommet Rond'],
    ] as const)(
      'tells screen readers the place and the app each link leads to, in the language of the page, with one way to go: %s, %s',
      async (language, app, name, spoken) => {
        const element = (
          await render(
            {
              ...lookout,
              name,
              directions: [{ app, href: 'https://maps.test/', newTab: false }],
            },
            language,
          )
        ).nativeElement as HTMLElement;

        expect(links(element)[0]?.getAttribute('aria-label')).toBe(spoken);
      },
    );

    it.each([
      ['in the popup, with quick facts', false, lookout.facts],
      ['in the popup, with no quick facts', false, {}],
      ['on the full page, with quick facts', true, lookout.facts],
      ['on the full page, with no quick facts', true, {}],
    ])(
      'comes right after the quick facts, or right after why go when a place has no quick facts, in the popup and on the full page: %s',
      async (_where, full, facts) => {
        const fixture = await render({ ...lookout, facts });
        fixture.componentRef.setInput('full', full);
        await fixture.whenStable();
        const element = fixture.nativeElement as HTMLElement;

        const before =
          element.querySelector('dl') ??
          [...element.querySelectorAll('p')].find((paragraph) =>
            paragraph.textContent?.includes(lookout.highlight),
          );
        expect(before?.parentElement?.lastElementChild).toBe(before);
        expect(
          before?.parentElement?.nextElementSibling?.contains(
            links(element)[0],
          ),
        ).toBe(true);
      },
    );
  });

  it('asks to close when the close button is pressed', async () => {
    const fixture = await render();
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);

    const close = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLButtonElement>('button[aria-label="Close"]');
    close?.click();
    await fixture.whenStable();

    expect(closed).toBe(1);
  });

  it('asks to close when Escape is pressed', async () => {
    const fixture = await render();
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    await vi.waitFor(() => expect(closed).toBe(1));
  });

  it('ignores other keys', async () => {
    const fixture = await render();
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();

    expect(closed).toBe(0);
  });

  describe('closing', () => {
    function dialogOf(fixture: { nativeElement: unknown }) {
      return (fixture.nativeElement as HTMLElement).querySelector(
        '[role="dialog"]',
      ) as HTMLElement;
    }

    function pressClose(fixture: { nativeElement: unknown }) {
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('button[aria-label="Close"]')
        ?.click();
    }

    it('eases out before asking to close', async () => {
      const fixture = await render();
      let closed = 0;
      fixture.componentInstance.closed.subscribe(() => closed++);
      let finish = () => undefined as void;
      const finished = new Promise<void>((resolve) => (finish = resolve));
      dialogOf(fixture).getAnimations = () =>
        [{ finished }] as unknown as Animation[];

      pressClose(fixture);
      await fixture.whenStable();

      expect(dialogOf(fixture).dataset['leaving']).toBe('true');
      expect(closed).toBe(0);
      finish();
      await vi.waitFor(() => expect(closed).toBe(1));
    });

    it('asks to close only once, however often the button is pressed', async () => {
      const fixture = await render();
      let closed = 0;
      fixture.componentInstance.closed.subscribe(() => closed++);

      pressClose(fixture);
      await fixture.whenStable();
      pressClose(fixture);
      await fixture.whenStable();

      expect(closed).toBe(1);
    });
  });

  it('names the close button in the language of the page', async () => {
    const element = (await render(lookout, 'fr')).nativeElement as HTMLElement;

    // The last button of the top row, beside the name.
    const close = [
      ...(element
        .querySelector('hgroup')
        ?.parentElement?.querySelectorAll('button') ?? []),
    ].at(-1);
    expect(close?.getAttribute('aria-label')).toBe('Fermer');
  });

  describe('sharing', () => {
    // What the device's share menu was given.
    const shared: ShareData[] = [];

    function withAShareMenu() {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          shared.push(data);
        },
      });
    }

    // What the device copied, ready to paste.
    const copied: string[] = [];

    function withAClipboard() {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            copied.push(text);
          },
        },
      });
    }

    function withAClipboardThatRefuses(): void {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new DOMException(
              'Write permission denied',
              'NotAllowedError',
            );
          },
        },
      });
    }

    // jsdom has none.
    function withoutAClipboard(): void {
      delete (navigator as { clipboard?: unknown }).clipboard;
    }

    // The name, then its buttons: share first, close last.
    const topRow = (element: HTMLElement) =>
      element.querySelector('hgroup')?.parentElement;

    async function pressShare(fixture: {
      nativeElement: unknown;
      whenStable(): Promise<unknown>;
    }) {
      topRow(fixture.nativeElement as HTMLElement)
        ?.querySelector('button')
        ?.click();
      await fixture.whenStable();
    }

    afterEach(() => {
      delete (navigator as { share?: unknown }).share;
      delete (navigator as { clipboard?: unknown }).clipboard;
      shared.length = 0;
      copied.length = 0;
    });

    it("opens the share menu with the place's whole text, and nothing more, on a device that shares through it", async () => {
      withAShareMenu();
      const fixture = await render({
        ...lookout,
        share: { ...lookout.share, way: 'menu' },
      });

      await pressShare(fixture);

      expect(shared).toEqual([{ text: lookout.share.text }]);
    });

    it.each([
      ['en', 'Link copied'],
      ['fr', 'Lien copié'],
    ] as const)(
      "copies the place's whole text on a device that copies, and says Link copied next to the button, for screen readers too, in the language of the page: %s",
      async (language, message) => {
        withAShareMenu();
        withAClipboard();
        const fixture = await render(lookout, language);

        await pressShare(fixture);

        const element = fixture.nativeElement as HTMLElement;
        await vi.waitFor(() =>
          expect(
            topRow(element)
              ?.querySelector('[role="status"]')
              ?.textContent?.trim(),
          ).toBe(message),
        );
        expect(copied).toEqual([lookout.share.text]);
        expect(shared).toEqual([]);
      },
    );

    it.each([
      [
        'the copy is refused',
        'en',
        withAClipboardThatRefuses,
        'Could not copy the link',
        'Link copied',
      ],
      [
        'the browser has no clipboard',
        'fr',
        withoutAClipboard,
        'Impossible de copier le lien',
        'Lien copié',
      ],
    ] as const)(
      'says Could not copy the link and shows the link to copy by hand, in the language of the page, never Link copied, when the browser refuses the copy or cannot copy: %s',
      async (_, language, clipboard, message, copiedMessage) => {
        clipboard();
        const fixture = await render(lookout, language);

        await pressShare(fixture);

        const status = () =>
          topRow(fixture.nativeElement as HTMLElement)?.querySelector(
            '[role="status"]',
          )?.textContent ?? '';
        await vi.waitFor(() => expect(status()).toContain(message));
        expect(status()).toContain(lookout.share.link);
        expect(status()).not.toContain(copiedMessage);
      },
    );

    it('does nothing when the visitor closes the share menu without picking an app: no copy, no message, the card stays open', async () => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async () => {
          throw new DOMException('Share canceled', 'AbortError');
        },
      });
      withAClipboard();
      const fixture = await render({
        ...lookout,
        share: { ...lookout.share, way: 'menu' },
      });
      let closed = 0;
      fixture.componentInstance.closed.subscribe(() => closed++);

      await pressShare(fixture);
      // Lets the share menu's refusal settle.
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(copied).toEqual([]);
      expect(
        topRow(element)?.querySelector('[role="status"]')?.textContent?.trim(),
      ).toBe('');
      expect(closed).toBe(0);
      expect(
        element.querySelector<HTMLElement>('[role="dialog"]')?.dataset[
          'leaving'
        ],
      ).toBeUndefined();
    });

    describe('once copied', () => {
      afterEach(() => vi.useRealTimers());

      // Under fake timers, a bare whenStable can wait forever, and the
      // scheduled render may not have run yet: each test renders itself.
      function pressShareAt(element: HTMLElement) {
        topRow(element)?.querySelector('button')?.click();
      }

      const said = (element: HTMLElement) =>
        topRow(element)?.querySelector('[role="status"]')?.textContent?.trim();

      it('takes Link copied away after about 3 seconds', async () => {
        withAClipboard();
        const fixture = await render();
        const element = fixture.nativeElement as HTMLElement;
        vi.useFakeTimers();

        pressShareAt(element);
        await vi.advanceTimersByTimeAsync(2999);
        fixture.detectChanges();
        expect(said(element)).toBe('Link copied');
        await vi.advanceTimersByTimeAsync(1);
        fixture.detectChanges();

        expect(said(element)).toBe('');
      });

      it('shows a single Link copied when shared twice within 3 seconds, and keeps it 3 seconds from the last click', async () => {
        withAClipboard();
        const fixture = await render();
        const element = fixture.nativeElement as HTMLElement;
        vi.useFakeTimers();

        pressShareAt(element);
        await vi.advanceTimersByTimeAsync(2000);
        pressShareAt(element);
        await vi.advanceTimersByTimeAsync(2999);
        fixture.detectChanges();
        expect(said(element)).toBe('Link copied');
        await vi.advanceTimersByTimeAsync(1);
        fixture.detectChanges();

        expect(said(element)).toBe('');
      });

      it('keeps Could not copy the link when a copy fails within 3 seconds of one that worked', async () => {
        withAClipboard();
        const fixture = await render();
        const element = fixture.nativeElement as HTMLElement;
        vi.useFakeTimers();

        pressShareAt(element);
        await vi.advanceTimersByTimeAsync(2000);
        withAClipboardThatRefuses();
        pressShareAt(element);
        await vi.advanceTimersByTimeAsync(1000);
        fixture.detectChanges();

        expect(said(element)).toContain('Could not copy the link');
      });
    });

    it.each([
      ['en', 'Round Top', 'Share Round Top', 'Close'],
      ['fr', 'Sommet Rond', 'Partager Sommet Rond', 'Fermer'],
    ] as const)(
      'shows a share button beside the close button, named after the place in the language of the page: %s',
      async (language, name, spoken, close) => {
        const element = (await render({ ...lookout, name }, language))
          .nativeElement as HTMLElement;

        const share = element.querySelector(`button[aria-label="${spoken}"]`);
        const topRow = element.querySelector('hgroup')?.parentElement;
        expect(share).toBeInstanceOf(HTMLButtonElement);
        expect(topRow?.contains(share)).toBe(true);
        expect(
          topRow?.querySelector(`button[aria-label="${close}"]`),
        ).toBeInstanceOf(HTMLButtonElement);
      },
    );
  });

  describe('telling where it sits on screen', () => {
    function placeDialogAt(area: ScreenArea) {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        ...area,
        x: area.left,
        y: area.top,
      } as DOMRect);
    }

    afterEach(() => vi.restoreAllMocks());

    it('tells its area once shown', async () => {
      placeDialogAt({ top: 400, right: 412, bottom: 839, left: 0 });
      await TestBed.configureTestingModule({
        imports: [PlaceCard],
        providers: [provideI18nTesting('en')],
      }).compileComponents();
      const fixture = TestBed.createComponent(PlaceCard);
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );
      fixture.componentRef.setInput('place', lookout);
      await fixture.whenStable();

      expect(areas).toEqual([{ top: 400, right: 412, bottom: 839, left: 0 }]);
    });

    it('tells its new area when it changes size', async () => {
      placeDialogAt({ top: 400, right: 412, bottom: 839, left: 0 });
      const fixture = await render();
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );

      placeDialogAt({ top: 300, right: 412, bottom: 839, left: 0 });
      FakeResizeObserver.resize(
        (fixture.nativeElement as HTMLElement).querySelector(
          '[role="dialog"]',
        ) as Element,
      );

      expect(areas).toEqual([{ top: 300, right: 412, bottom: 839, left: 0 }]);
    });

    it('tells its area again once it has eased in', async () => {
      placeDialogAt({ top: 400, right: 412, bottom: 839, left: 0 });
      const fixture = await render();
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );

      placeDialogAt({ top: 380, right: 412, bottom: 819, left: 0 });
      (fixture.nativeElement as HTMLElement)
        .querySelector('[role="dialog"]')
        ?.dispatchEvent(new Event('transitionend'));

      expect(areas).toEqual([{ top: 380, right: 412, bottom: 819, left: 0 }]);
    });

    it('tells its area again when it shows another place', async () => {
      placeDialogAt({ top: 400, right: 412, bottom: 839, left: 0 });
      const fixture = await render();
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );

      placeDialogAt({ top: 200, right: 700, bottom: 500, left: 380 });
      fixture.componentRef.setInput('place', {
        ...lookout,
        name: 'Douglass Beach',
      });
      await fixture.whenStable();

      expect(areas).toEqual([{ top: 200, right: 700, bottom: 500, left: 380 }]);
    });

    it('stops watching its size once closed', async () => {
      const fixture = await render();
      const dialog = (fixture.nativeElement as HTMLElement).querySelector(
        '[role="dialog"]',
      ) as Element;
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );

      fixture.destroy();
      FakeResizeObserver.resize(dialog);

      expect(areas).toEqual([]);
    });
  });
});
