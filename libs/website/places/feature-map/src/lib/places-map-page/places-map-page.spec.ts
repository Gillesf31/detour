import {
  makeStateKey,
  signal,
  type Signal,
  TransferState,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { languageRoutes } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { PageHead, SITE_URL } from '@detour/shared/page-head';
import {
  InMemoryPlaceRepository,
  placeFixtures,
} from '@detour/website/places/adapters/testing';
import { Theme } from '@detour/shared/theme';
import {
  CARRIED_UNLOCKED_AREAS,
  CARRIED_UNLOCKED_BORDERS,
  OFFERS_SUGGESTIONS,
  PLACE_REPOSITORY,
  unlockedAreasTag,
} from '@detour/website/places/data-access';
import { createPlace } from '@detour/website/places/domain';
import { BASE_MAP } from '@detour/website/places/ui-web';
import { tileLayer } from 'leaflet';
import { placesRoutes } from '../places.routes';

describe('PlacesMapPage', () => {
  // Room for the region, so pins far apart stand on their own, not grouped.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (navigator as { maxTouchPoints?: number }).maxTouchPoints;
    delete document.documentElement.dataset['theme'];
    localStorage.clear();
  });

  /** The page at `url`, through the site's routes, on a phone by default. */
  async function render(url = '/en') {
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting('en'),
        provideRouter(languageRoutes(placesRoutes)),
        { provide: SITE_URL, useValue: 'https://detour.test' },
        {
          provide: PLACE_REPOSITORY,
          useValue: new InMemoryPlaceRepository(placeFixtures),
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

  /** What the browser says about its device. */
  function onADevice(userAgent: string, maxTouchPoints = 0) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
    Object.defineProperty(navigator, 'maxTouchPoints', {
      configurable: true,
      value: maxTouchPoints,
    });
  }

  // Real browser descriptions.
  const MAC_SAFARI =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
  const IPHONE_SAFARI =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const ANDROID_CHROME =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

  const elementOf = (harness: RouterTestingHarness) =>
    harness.fixture.nativeElement as HTMLElement;
  const url = () => TestBed.inject(Router).url;
  const dialogs = (element: HTMLElement) => [
    ...element.querySelectorAll<HTMLElement>('[role="dialog"]'),
  ];

  function pins(element: HTMLElement): HTMLElement[] {
    return [
      ...element.querySelectorAll<HTMLElement>(
        '.leaflet-marker-pane [role="button"]',
      ),
    ];
  }

  async function click(harness: RouterTestingHarness, target?: HTMLElement) {
    target?.click();
    await harness.fixture.whenStable();
  }

  /**
   * The line at the bottom of the map when it holds a button: the count, or
   * the notice that the places could not be loaded. The map has a status
   * line of its own, without one, while its base map loads.
   */
  const bottomLine = (element: HTMLElement) =>
    [...element.querySelectorAll<HTMLElement>('[role="status"]')].find(
      (status) => status.querySelector('button'),
    ) ?? null;

  const closeButton = (element: HTMLElement) =>
    element.querySelector<HTMLButtonElement>('button[aria-label="Close"]') ??
    undefined;

  it.each([
    ['en', 'Pick a pin to see a place worth the trip.'],
    ['fr', 'Choisissez une épingle pour découvrir un lieu.'],
  ] as const)(
    'tells first-time visitors what to do, in %s',
    async (language, hint) => {
      const element = elementOf(await render(`/${language}`));

      expect(element.querySelector('p')?.textContent?.trim()).toBe(hint);
    },
  );

  /**
   * A repository that fails `failures` times, then answers: at once, or
   * when `answer` resolves.
   */
  function unreliablePlaces(failures: number, answer = Promise.resolve()) {
    const places = new InMemoryPlaceRepository(placeFixtures);
    let left = failures;
    TestBed.overrideProvider(PLACE_REPOSITORY, {
      useValue: {
        findAll: async () => {
          if (left-- > 0) throw new Error('data/places.json: 503');
          await answer;
          return places.findAll();
        },
        findById: (id: string) => places.findById(id),
      },
    });
  }
  const retry = (element: HTMLElement) =>
    [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Try again',
    );

  describe('suggesting a place', () => {
    /** The page, on a site that takes suggestions or not. */
    async function renderOffering(
      offered: boolean | Signal<boolean>,
      url = '/en',
    ) {
      TestBed.overrideProvider(OFFERS_SUGGESTIONS, {
        useValue: typeof offered === 'boolean' ? signal(offered) : offered,
      });
      return render(url);
    }

    const pill = (element: HTMLElement) =>
      [...element.querySelectorAll<HTMLAnchorElement>('a')].find((link) =>
        /^(Suggest a place|Suggérer un lieu)$/.test(
          link.textContent?.trim() ?? '',
        ),
      );

    it.each([
      ['/en', 'Suggest a place', '/en/suggest'],
      ['/fr', 'Suggérer un lieu', '/fr/suggerer'],
    ])(
      'offers to suggest a place, at the page’s word in its language, carrying where the map looks (%s)',
      async (url, name, address) => {
        const harness = await renderOffering(true, url);
        const element = elementOf(harness);
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, 'navigateByUrl');
        await click(
          harness,
          element.querySelector<HTMLElement>(
            `button[aria-label="${url === '/en' ? 'Zoom in' : 'Zoom avant'}"]`,
          ) ?? undefined,
        );

        const link = pill(element);
        const shown = [link?.textContent?.trim(), link?.getAttribute('href')];
        await click(harness, link);

        expect(shown).toEqual([name, address]);
        const [, extras] = navigate.mock.calls.at(-1) ?? [];
        expect(extras?.state).toEqual({
          mapView: {
            latitude: expect.any(Number),
            longitude: expect.any(Number),
            zoom: expect.any(Number),
          },
        });
      },
    );

    it('offers no suggestion over a place’s own page', async () => {
      const element = elementOf(
        await renderOffering(true, '/en/places/test-beach'),
      );

      expect(pill(element)).toBeUndefined();
    });

    // The shell turns suggestions on once flags.json says so.
    it('offers to suggest a place as soon as the site starts taking them', async () => {
      const offered = signal(false);
      const harness = await renderOffering(offered);

      offered.set(true);
      harness.detectChanges();

      expect(pill(elementOf(harness))?.textContent?.trim()).toBe(
        'Suggest a place',
      );
    });

    it('offers no suggestion when the site does not take them', async () => {
      const element = elementOf(await renderOffering(false));

      expect(pill(element)).toBeUndefined();
    });
  });

  describe('when the places cannot be read', () => {
    it('says so in place of the hint, with a way to try again', async () => {
      unreliablePlaces(1);

      const element = elementOf(await render());

      expect(bottomLine(element)?.querySelector('p')?.textContent?.trim()).toBe(
        'The places could not be loaded.',
      );
      expect(retry(element)).toBeDefined();
      expect(element.textContent).not.toContain('Pick a pin');
      expect(pins(element)).toEqual([]);
    });

    it('says so in French on the French page', async () => {
      unreliablePlaces(1);

      const element = elementOf(await render('/fr'));

      expect(bottomLine(element)?.textContent).toContain(
        'Les lieux n’ont pas pu être chargés.',
      );
      expect(
        bottomLine(element)?.querySelector('button')?.textContent?.trim(),
      ).toBe('Réessayer');
    });

    it('shows the places once trying again works', async () => {
      unreliablePlaces(1);
      const harness = await render();
      const element = elementOf(harness);

      await click(harness, retry(element));

      expect(pins(element).map((pin) => pin.textContent?.trim())).toEqual([
        'Test lookout',
        'Test beach',
      ]);
      expect(bottomLine(element)).toBeNull();
      expect(element.textContent).toContain('Pick a pin');
    });

    it('still says so when trying again fails, and can try once more', async () => {
      unreliablePlaces(2);
      const harness = await render();
      const element = elementOf(harness);

      await click(harness, retry(element));

      expect(bottomLine(element)?.textContent).toContain(
        'The places could not be loaded.',
      );
      expect(pins(element)).toEqual([]);

      await click(harness, retry(element));

      expect(pins(element)).toHaveLength(2);
    });

    it('keeps saying so while it tries again, on a slow connection', async () => {
      let arrive = () => undefined as void;
      unreliablePlaces(1, new Promise<void>((resolve) => (arrive = resolve)));
      const harness = await render();
      const element = elementOf(harness);

      retry(element)?.click();
      harness.detectChanges();

      expect(bottomLine(element)?.textContent).toContain(
        'The places could not be loaded.',
      );
      expect(element.textContent).not.toContain('Pick a pin');

      arrive();
      await harness.fixture.whenStable();
      expect(pins(element)).toHaveLength(2);
    });
  });

  it('shows a pin for each place, named in English', async () => {
    const element = elementOf(await render());

    expect(pins(element).map((pin) => pin.textContent?.trim())).toEqual([
      'Test lookout',
      'Test beach',
    ]);
  });

  it("draws each pin in the colour of its place's family", async () => {
    const element = elementOf(await render());

    expect(pins(element)[0].classList).toContain('text-pin-nature');
  });

  it('labels the areas around the region on the map, each by its kind', async () => {
    const element = elementOf(await render());

    const labels = [
      ...element.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon'),
    ].map((label) => label.textContent?.trim());
    expect(labels).toEqual(
      expect.arrayContaining([
        'La Haute-Yamaska · Coming soon to Détour',
        'Coaticook · No places here yet',
      ]),
    );
  });

  describe('unlocked areas (docs/unlocking-areas.md)', () => {
    const abbey = createPlace({
      ...placeFixtures[0],
      id: 'test-abbey',
      coordinates: { latitude: 45.13, longitude: -72.26 },
      area: 'Memphrémagog',
    });

    function areaLabels(element: HTMLElement) {
      return [
        ...element.querySelectorAll(
          '.leaflet-marker-pane .leaflet-marker-icon',
        ),
      ].map((label) => label.textContent?.trim());
    }

    function screenReaderSentence(element: HTMLElement) {
      const region = element.querySelector('[role="region"]');
      const id = region?.getAttribute('aria-describedby');
      return element.querySelector(`[id="${id}"]`)?.textContent?.trim();
    }

    it('unlocks an area once it has a place: its label goes, and its neighbours are coming soon', async () => {
      TestBed.overrideProvider(PLACE_REPOSITORY, {
        useValue: new InMemoryPlaceRepository([...placeFixtures, abbey]),
      });

      const element = elementOf(await render());

      const labels = areaLabels(element);
      expect(labels).toContain('Coaticook · Coming soon to Détour');
      expect(labels.some((label) => label?.startsWith('Memphrémagog'))).toBe(
        false,
      );
      expect(screenReaderSentence(element)).toContain('Coaticook');
      expect(screenReaderSentence(element)).toMatch(
        /^Places cover Brome-Missisquoi and Memphrémagog\./,
      );
    });

    it('keeps the areas the page arrived with when the places cannot be read', async () => {
      const offline = async () => {
        throw new Error('data/places.json: 503');
      };
      TestBed.overrideProvider(PLACE_REPOSITORY, {
        useValue: { findAll: offline, findById: offline },
      });
      TestBed.overrideProvider(CARRIED_UNLOCKED_AREAS, {
        useValue: ['Brome-Missisquoi', 'Memphrémagog'],
      });

      const element = elementOf(await render());

      expect(areaLabels(element)).toContain(
        'Coaticook · Coming soon to Détour',
      );
      expect(screenReaderSentence(element)).toContain('Coaticook');
    });

    it('outlines the unlocked areas the page arrived with, even when the places cannot be read', async () => {
      const offline = async () => {
        throw new Error('data/places.json: 503');
      };
      TestBed.overrideProvider(PLACE_REPOSITORY, {
        useValue: { findAll: offline, findById: offline },
      });
      TestBed.overrideProvider(CARRIED_UNLOCKED_BORDERS, {
        useValue: [
          {
            name: 'Brome-Missisquoi',
            polygons: [
              [
                [
                  [-72.9, 45.0],
                  [-72.4, 45.0],
                  [-72.4, 45.3],
                  [-72.9, 45.0],
                ],
              ],
            ],
          },
        ],
      });

      const element = elementOf(await render());

      expect(
        element.querySelectorAll(
          '.leaflet-overlay-pane [data-testid="region-border"]',
        ),
      ).toHaveLength(1);
      expect(
        element.querySelector(
          '.leaflet-overlay-pane [data-testid="outside-region"]',
        ),
      ).not.toBeNull();
    });

    describe('read from the tag the page arrived with', () => {
      afterEach(() =>
        document.head
          .querySelectorAll(
            'meta[name="detour:unlocked-areas"], #detour-unlocked-borders',
          )
          .forEach((tag) => tag.remove()),
      );

      function arrivingWith(tag: string) {
        document.head.insertAdjacentHTML('beforeend', tag);
        const offline = async () => {
          throw new Error('data/places.json: 503');
        };
        TestBed.overrideProvider(PLACE_REPOSITORY, {
          useValue: { findAll: offline, findById: offline },
        });
      }

      it('reads the names the publish wrote, escaped or not', async () => {
        arrivingWith(
          unlockedAreasTag([
            { ...abbey, id: 'odd', area: 'A & "B"' },
            abbey,
            createPlace({ ...placeFixtures[0], area: 'Brome-Missisquoi' }),
          ]),
        );

        const element = elementOf(await render());

        expect(TestBed.inject(CARRIED_UNLOCKED_AREAS)).toEqual([
          'A & "B"',
          'Brome-Missisquoi',
          'Memphrémagog',
        ]);
        expect(areaLabels(element)).toContain(
          'Coaticook · Coming soon to Détour',
        );
      });

      it('reads an empty tag as no area unlocked', async () => {
        arrivingWith(unlockedAreasTag([]));

        expect(TestBed.inject(CARRIED_UNLOCKED_AREAS)).toEqual([]);
      });

      it('reads the light borders the publish wrote, a name with < in it too', async () => {
        const ring = [
          [-72.9, 45.0],
          [-72.4, 45.0],
          [-72.4, 45.3],
          [-72.9, 45.0],
        ];
        arrivingWith(
          unlockedAreasTag([{ ...abbey, area: 'A <b>' }, abbey], {
            'A <b>': [[ring]],
            Memphrémagog: [[ring]],
          }),
        );

        const element = elementOf(await render());

        expect(TestBed.inject(CARRIED_UNLOCKED_BORDERS)).toEqual([
          { name: 'A <b>', polygons: [[ring]] },
          { name: 'Memphrémagog', polygons: [[ring]] },
        ]);
        expect(
          element.querySelectorAll(
            '.leaflet-overlay-pane [data-testid="region-border"]',
          ),
        ).toHaveLength(2);
      });

      it('reads no tag as none carried, so the places decide', () => {
        expect(TestBed.inject(CARRIED_UNLOCKED_AREAS)).toBeNull();
        expect(TestBed.inject(CARRIED_UNLOCKED_BORDERS)).toBeNull();
      });
    });

    it('goes by the areas the page arrived with, not by places loaded after the publish', async () => {
      TestBed.overrideProvider(PLACE_REPOSITORY, {
        useValue: new InMemoryPlaceRepository([...placeFixtures, abbey]),
      });
      TestBed.overrideProvider(CARRIED_UNLOCKED_AREAS, {
        useValue: ['Brome-Missisquoi'],
      });

      const element = elementOf(await render());

      expect(areaLabels(element)).toContain(
        'Memphrémagog · Coming soon to Détour',
      );
    });
  });

  it('draws the map in the theme the visitor picks', async () => {
    const painted: string[] = [];
    TestBed.overrideProvider(BASE_MAP, {
      useValue: async (scheme: string) => {
        painted.push(scheme);
        return Object.assign(tileLayer('https://tiles.test/{z}/{x}/{y}.png'), {
          paint: (next: string) => painted.push(next),
        });
      },
    });
    const harness = await render();
    // The matchMedia stub never matches: a device set to light.
    expect(painted[0]).toBe('light');

    TestBed.inject(Theme).toggle();
    await harness.fixture.whenStable();

    expect(painted.at(-1)).toBe('dark');
  });

  it('shows no place until a pin is picked', async () => {
    expect(dialogs(elementOf(await render()))).toEqual([]);
  });

  describe("a place's own page", () => {
    it('opens from its address, with the place in English', async () => {
      const element = elementOf(await render('/en/places/test-beach'));

      const [page] = dialogs(element);
      expect(page.querySelector('h2')?.textContent?.trim()).toBe('Test beach');
      expect(page.querySelector('hgroup p')?.textContent?.trim()).toBe('Beach');
      expect(page.textContent).toContain('A test beach.');
      expect(page.textContent).toContain('Sand for testing.');
      expect(page.querySelector('dl')?.textContent).toContain('Summer');
      expect(page.querySelector('li')?.textContent).toContain('Test early.');
      expect(page.querySelector('img')?.getAttribute('src')).toBe(
        'places/test-beach.webp',
      );
      expect(page.querySelector('img')?.getAttribute('alt')).toBe('Test beach');
      expect(pins(element)[1].classList).toContain('text-accent');
    });

    it('keeps the place its page was rendered with, when the browser cannot read the places', async () => {
      // On the server: the page carries its place to the browser.
      await render('/en/places/test-beach');
      const carried = JSON.parse(TestBed.inject(TransferState).toJson());
      TestBed.resetTestingModule();
      // In the browser: the places file does not come.
      const state = new TransferState();
      for (const [key, value] of Object.entries(carried)) {
        state.set(makeStateKey(key), value);
      }
      const offline = async () => {
        throw new Error('data/places.json: 503');
      };
      TestBed.overrideProvider(TransferState, { useValue: state });
      TestBed.overrideProvider(PLACE_REPOSITORY, {
        useValue: { findAll: offline, findById: offline },
      });

      const element = elementOf(await render('/en/places/test-beach'));

      const [page] = dialogs(element);
      expect(page.querySelector('h2')?.textContent?.trim()).toBe('Test beach');
      expect(page.textContent).toContain('A test beach.');
    });

    it('opens from its French address, in French', async () => {
      const element = elementOf(await render('/fr/lieux/test-beach'));

      const [page] = dialogs(element);
      expect(page.querySelector('h2')?.textContent?.trim()).toBe('Plage test');
      expect(page.querySelector('hgroup p')?.textContent?.trim()).toBe('Plage');
      expect(page.textContent).toContain('Une plage de test.');
      expect(page.textContent).toContain('Du sable pour tester.');
      expect(page.querySelector('dl')?.textContent).toContain('Été');
      expect(page.querySelector('li')?.textContent).toContain('Testez tôt.');
      expect(page.querySelector('img')?.getAttribute('alt')).toBe(
        'Plage de test',
      );
    });

    it('fills the screen on computers too', async () => {
      onAComputer();
      const [page] = dialogs(elementOf(await render('/en/places/test-beach')));

      expect(page.classList).toContain('md:pt-20');
    });

    it('hides the hint under it', async () => {
      const element = elementOf(await render('/en/places/test-beach'));

      expect(element.textContent).not.toContain('Pick a pin');
    });

    it("gives the place's name, why go and first photo to the page head", async () => {
      await render('/en/places/test-beach');

      expect(TestBed.inject(PageHead).page()).toEqual({
        title: 'Test beach',
        description: 'Sand for testing.',
        image: 'places/test-beach.webp',
      });
    });

    it('sends an unknown place to the map', async () => {
      const element = elementOf(await render('/en/places/nowhere'));

      expect(url()).toBe('/en');
      expect(dialogs(element)).toEqual([]);
    });

    it('stays open in the other language', async () => {
      const harness = await render('/en/places/test-beach');

      await harness.navigateByUrl('/fr/lieux/test-beach');
      await harness.fixture.whenStable();

      const element = elementOf(harness);
      expect(pins(element).map((pin) => pin.textContent?.trim())).toEqual([
        'Belvédère test',
        'Plage test',
      ]);
      expect(dialogs(element)[0].querySelector('h2')?.textContent?.trim()).toBe(
        'Plage test',
      );
      expect(TestBed.inject(PageHead).page()?.title).toBe('Plage test');
    });

    it("goes back to the site's page head once closed", async () => {
      const harness = await render('/en/places/test-beach');

      await click(harness, closeButton(elementOf(harness)));

      expect(TestBed.inject(PageHead).page()).toBeUndefined();
    });
  });

  describe('on a phone', () => {
    it("opens the picked place's own page", async () => {
      const harness = await render();
      const element = elementOf(harness);

      await click(harness, pins(element)[1]);

      expect(url()).toBe('/en/places/test-beach');
      expect(dialogs(element)).toHaveLength(1);
      expect(dialogs(element)[0].querySelector('h2')?.textContent?.trim()).toBe(
        'Test beach',
      );
    });

    it('opens it at its French address on the French page', async () => {
      const harness = await render('/fr');

      await click(harness, pins(elementOf(harness))[1]);

      expect(url()).toBe('/fr/lieux/test-beach');
    });

    it('goes back to the map and clears the pin on close', async () => {
      const harness = await render('/en/places/test-beach');
      const element = elementOf(harness);

      await click(harness, closeButton(element));

      expect(url()).toBe('/en');
      expect(dialogs(element)).toEqual([]);
      expect(pins(element)[1].classList).not.toContain('text-accent');
    });
  });

  describe('on a computer', () => {
    beforeEach(onAComputer);

    it('shows the picked place in a popup, on the same page', async () => {
      const harness = await render();
      const element = elementOf(harness);

      await click(harness, pins(element)[1]);

      expect(url()).toBe('/en');
      const [popup] = dialogs(element);
      expect(popup.querySelector('h2')?.textContent?.trim()).toBe('Test beach');
      expect(popup.classList).toContain('md:w-80');
      expect(pins(element)[1].classList).toContain('text-accent');
    });

    it("links the popup to the place's own page", async () => {
      const harness = await render('/fr');
      const element = elementOf(harness);
      await click(harness, pins(element)[1]);

      await click(
        harness,
        element.querySelector<HTMLElement>(
          'a[aria-label="Ouvrir en pleine page"]',
        ) ?? undefined,
      );

      expect(url()).toBe('/fr/lieux/test-beach');
      expect(dialogs(element)).toHaveLength(1);
      expect(dialogs(element)[0].classList).toContain('md:pt-20');
    });

    it('goes back to the bare map when the full page closes', async () => {
      const harness = await render('/en/places/test-beach');
      const element = elementOf(harness);

      await click(harness, closeButton(element));

      expect(url()).toBe('/en');
      expect(dialogs(element)).toEqual([]);
      expect(pins(element)[1].classList).not.toContain('text-accent');
    });

    it('closes the popup and clears the pin', async () => {
      const harness = await render();
      const element = elementOf(harness);
      await click(harness, pins(element)[1]);

      await click(harness, closeButton(element));

      expect(dialogs(element)).toEqual([]);
      expect(pins(element)[1].classList).not.toContain('text-accent');
    });

    it('closes the popup when the map around it is clicked', async () => {
      const harness = await render();
      const element = elementOf(harness);
      await click(harness, pins(element)[1]);

      await click(
        harness,
        element.querySelector<HTMLElement>('.leaflet-container') ?? undefined,
      );

      expect(dialogs(element)).toEqual([]);
      expect(pins(element)[1].classList).not.toContain('text-accent');
    });

    it('keeps the popup open in the new language', async () => {
      const harness = await render('/en');
      const element = elementOf(harness);
      await click(harness, pins(element)[1]);

      await harness.navigateByUrl('/fr');
      await harness.fixture.whenStable();

      expect(pins(element).map((pin) => pin.textContent?.trim())).toEqual([
        'Belvédère test',
        'Plage test',
      ]);
      expect(dialogs(element)[0].querySelector('h2')?.textContent?.trim()).toBe(
        'Plage test',
      );
      expect(pins(element)[1].classList).toContain('text-accent');
    });
  });

  // A third place, of another family than the two fixtures.
  const museum = createPlace({
    id: 'test-museum',
    coordinates: { latitude: 45.13, longitude: -72.95 },
    name: { fr: 'Musée test', en: 'Test museum' },
    highlight: { fr: 'Une collection à tester.', en: 'A test collection.' },
    description: { fr: 'Un musée de test.', en: 'A test museum.' },
    category: 'museum',
    photos: [
      {
        src: 'places/test-museum.webp',
        alt: { fr: 'Musée de test', en: 'Test museum' },
      },
    ],
  });

  async function renderWithMuseum(url = '/en') {
    TestBed.overrideProvider(PLACE_REPOSITORY, {
      useValue: new InMemoryPlaceRepository([...placeFixtures, museum]),
    });
    return render(url);
  }

  const pinNames = (element: HTMLElement) =>
    pins(element).map((pin) => pin.textContent?.trim());
  const row = (element: HTMLElement) =>
    element.querySelector<HTMLElement>(
      '[role="group"][aria-label="Kinds of places shown"]',
    );
  const rowButton = (element: HTMLElement, name: string) =>
    [...(row(element)?.querySelectorAll('button') ?? [])].find((button) =>
      button.textContent?.trim().startsWith(name),
    );

  describe('hiding kinds of places', () => {
    const listButton = (element: HTMLElement, name: string) =>
      [
        ...(dialogs(element)
          .find((dialog) => dialog.querySelector('fieldset'))
          ?.querySelectorAll('button') ?? []),
      ].find((button) => button.textContent?.trim() === name);
    // The count, apart from the map's own loading message.
    it('offers the families on the map, after a Filters button', async () => {
      const element = elementOf(await renderWithMuseum());

      expect(
        [...(row(element)?.querySelectorAll('button') ?? [])].map((button) =>
          button.textContent?.trim(),
        ),
      ).toEqual(['Filters', 'Nature', 'Culture']);
    });

    it("hides a family's places when its button is pressed", async () => {
      const harness = await renderWithMuseum();
      const element = elementOf(harness);

      await click(harness, rowButton(element, 'Culture'));

      expect(pinNames(element)).toEqual(['Test lookout', 'Test beach']);
      expect(rowButton(element, 'Culture')?.getAttribute('aria-pressed')).toBe(
        'false',
      );
    });

    it('shows them again when it is pressed again', async () => {
      const harness = await renderWithMuseum();
      const element = elementOf(harness);

      await click(harness, rowButton(element, 'Culture'));
      await click(harness, rowButton(element, 'Culture'));

      expect(pinNames(element)).toEqual([
        'Test lookout',
        'Test beach',
        'Test museum',
      ]);
    });

    it('hides a single category from the list', async () => {
      const harness = await renderWithMuseum();
      const element = elementOf(harness);

      await click(harness, rowButton(element, 'Filters'));
      await click(harness, listButton(element, 'Beach'));

      expect(pinNames(element)).toEqual(['Test lookout', 'Test museum']);
      expect(rowButton(element, 'Nature')?.getAttribute('aria-pressed')).toBe(
        'mixed',
      );
      expect(rowButton(element, 'Filters')?.textContent?.trim()).toBe(
        'Filters 1 kind hidden',
      );
      expect(listButton(element, 'See 2 places')).toBeDefined();
    });

    it('gives the count in place of the hint, with a way back', async () => {
      const harness = await renderWithMuseum();
      const element = elementOf(harness);

      await click(harness, rowButton(element, 'Culture'));

      expect(bottomLine(element)?.querySelector('p')?.textContent?.trim()).toBe(
        '2 of 3 places',
      );
      await click(
        harness,
        bottomLine(element)?.querySelector('button') ?? undefined,
      );

      expect(pinNames(element)).toHaveLength(3);
      expect(bottomLine(element)).toBeNull();
      expect(element.querySelector('p')?.textContent?.trim()).toBe(
        'Pick a pin to see a place worth the trip.',
      );
    });

    it("leaves them out of a place's own page", async () => {
      onAComputer();
      const element = elementOf(
        await renderWithMuseum('/en/places/test-beach'),
      );

      expect(row(element)).toBeNull();
    });

    it('says when nothing is left to show', async () => {
      const harness = await renderWithMuseum();
      const element = elementOf(harness);

      await click(harness, rowButton(element, 'Nature'));
      await click(harness, rowButton(element, 'Culture'));

      expect(pinNames(element)).toEqual([]);
      expect(bottomLine(element)?.querySelector('p')?.textContent?.trim()).toBe(
        'No places to show.',
      );
    });

    it('keeps the open place on the map while its kind is hidden', async () => {
      onAComputer();
      const harness = await renderWithMuseum();
      const element = elementOf(harness);
      await click(
        harness,
        pins(element).find((pin) => pin.textContent?.trim() === 'Test museum'),
      );

      await click(harness, rowButton(element, 'Culture'));

      expect(pinNames(element)).toContain('Test museum');
      expect(dialogs(element)[0].querySelector('h2')?.textContent?.trim()).toBe(
        'Test museum',
      );
    });

    it('keeps what is hidden in the other language', async () => {
      const harness = await renderWithMuseum();
      await click(harness, rowButton(elementOf(harness), 'Culture'));

      await harness.navigateByUrl('/fr');
      await harness.fixture.whenStable();

      expect(pinNames(elementOf(harness))).toEqual([
        'Belvédère test',
        'Plage test',
      ]);
    });
  });

  describe('directions', () => {
    const googleMaps =
      'https://www.google.com/maps/dir/?api=1&destination=45.22,-72.52';

    const directionsIn = (element: HTMLElement) =>
      [
        ...element.querySelectorAll<HTMLAnchorElement>(
          '[role="dialog"] a[aria-label^="Directions"]',
        ),
      ].map((link) => ({
        name: link.getAttribute('aria-label'),
        href: link.getAttribute('href'),
        target: link.getAttribute('target'),
      }));

    it.each([
      [
        "on a place's own page",
        async () => elementOf(await render('/en/places/test-beach')),
      ],
      [
        'in the popup on a computer',
        async () => {
          onAComputer();
          const harness = await render();
          await click(harness, pins(elementOf(harness))[1]);
          return elementOf(harness);
        },
      ],
    ])(
      "gives a device it does not recognise the Google Maps link, on a place's own page and in the popup on a computer: %s",
      async (_where, open) => {
        onADevice('SomeDevice/1.0');

        expect(directionsIn(await open())).toEqual([
          {
            name: 'Directions to Test beach in Google Maps',
            href: googleMaps,
            target: '_blank',
          },
        ]);
      },
    );

    const twoLinks = [
      {
        name: 'Directions to Test beach in Apple Maps',
        href: 'https://maps.apple.com/?daddr=45.22,-72.52',
        target: null,
      },
      {
        name: 'Directions to Test beach in Google Maps',
        href: googleMaps,
        target: null,
      },
    ];

    it.each([
      ['an iPhone in the phone layout', IPHONE_SAFARI, 5, false, twoLinks],
      [
        'an iPad passing for a Mac in the computer layout',
        MAC_SAFARI,
        5,
        true,
        twoLinks,
      ],
      [
        'Android in the phone layout',
        ANDROID_CHROME,
        5,
        false,
        [
          {
            name: 'Directions to Test beach',
            href: 'geo:45.22,-72.52?q=45.22,-72.52',
            target: null,
          },
        ],
      ],
      [
        'a Mac in the phone layout',
        MAC_SAFARI,
        0,
        false,
        [
          {
            name: 'Directions to Test beach in Google Maps',
            href: googleMaps,
            target: '_blank',
          },
        ],
      ],
    ])(
      'gives each device the links of its system, whatever the width of its screen: %s',
      async (_device, userAgent, maxTouchPoints, wide, links) => {
        onADevice(userAgent, maxTouchPoints);
        if (wide) onAComputer();

        const element = elementOf(await render('/en/places/test-beach'));

        expect(directionsIn(element)).toEqual(links);
      },
    );
  });

  describe('sharing', () => {
    // What the device copied, ready to paste.
    const copied: string[] = [];
    beforeEach(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            copied.push(text);
          },
        },
      });
    });
    afterEach(() => {
      delete (navigator as { clipboard?: unknown }).clipboard;
      copied.length = 0;
    });

    async function share(harness: RouterTestingHarness) {
      await click(
        harness,
        elementOf(harness).querySelector<HTMLElement>(
          '[role="dialog"] :is(button[aria-label^="Share "], button[aria-label^="Partager "])',
        ) ?? undefined,
      );
      await vi.waitFor(() => expect(copied).toHaveLength(1));
      return copied[0];
    }

    const inFrench =
      'Plage test: Du sable pour tester.\nhttps://detour.test/fr/lieux/test-beach';
    const inEnglish =
      'Test beach: Sand for testing.\nhttps://detour.test/en/places/test-beach';

    it.each([
      [
        'Marie, on its French page',
        async () => render('/fr/lieux/test-beach'),
        inFrench,
      ],
      [
        'Paul, from a link Facebook marked, who then reads it in English',
        async () => {
          const harness = await render('/fr/lieux/test-beach?fbclid=IwAR3x');
          await harness.navigateByUrl('/en/places/test-beach');
          await harness.fixture.whenStable();
          return harness;
        },
        inEnglish,
      ],
      [
        "from the French page under the English word, which shares the French one's",
        async () => render('/fr/places/test-beach'),
        inFrench,
      ],
      [
        'from the popup picked on a computer, where the address is the map',
        async () => {
          onAComputer();
          const harness = await render('/en');
          await click(harness, pins(elementOf(harness))[1]);
          return harness;
        },
        inEnglish,
      ],
    ])(
      "shares the place's clean address and text in the language now showing, however the page was opened: %s",
      async (_visitor, open, text) => {
        expect(await share(await open())).toBe(text);
      },
    );

    describe('on each device', () => {
      // What the device's share menu was given.
      const shared: ShareData[] = [];
      afterEach(() => {
        delete (navigator as { share?: unknown }).share;
        shared.length = 0;
      });

      it.each([
        ['an iPhone with a share menu', IPHONE_SAFARI, 5, true, false, 'menu'],
        [
          'an iPad passing for a Mac, in the computer layout',
          MAC_SAFARI,
          5,
          true,
          true,
          'menu',
        ],
        [
          'an iPhone without a share menu',
          IPHONE_SAFARI,
          5,
          false,
          false,
          'copy',
        ],
        [
          'Safari on a Mac with a share menu, in the computer layout',
          MAC_SAFARI,
          0,
          true,
          true,
          'copy',
        ],
      ] as const)(
        'opens the share menu on an iPhone or iPad that has one, and copies on a phone without one and on a computer, whatever the width of the screen: %s',
        async (_device, userAgent, maxTouchPoints, shareMenu, wide, way) => {
          onADevice(userAgent, maxTouchPoints);
          if (shareMenu) {
            Object.defineProperty(navigator, 'share', {
              configurable: true,
              value: async (data: ShareData) => {
                shared.push(data);
              },
            });
          }
          if (wide) onAComputer();
          const harness = await render('/en/places/test-beach');

          await click(
            harness,
            elementOf(harness).querySelector<HTMLElement>(
              '[role="dialog"] button[aria-label="Share Test beach"]',
            ) ?? undefined,
          );

          await vi.waitFor(() => expect(shared.length + copied.length).toBe(1));
          expect({ shared, copied }).toEqual(
            way === 'menu'
              ? { shared: [{ text: inEnglish }], copied: [] }
              : { shared: [], copied: [inEnglish] },
          );
        },
      );
    });
  });

  describe('your position', () => {
    const sutton = { latitude: 45.1053, longitude: -72.615 };
    let asked = 0;

    beforeEach(() => (asked = 0));
    afterEach(() => {
      delete (navigator as { geolocation?: unknown }).geolocation;
    });

    /** A browser that finds the visitor in Sutton, counting each time it is asked. */
    function inSutton(): void {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition(found: PositionCallback) {
            asked++;
            found({ coords: sutton } as GeolocationPosition);
          },
        },
      });
    }

    const positionButton = (element: HTMLElement) =>
      element.querySelector<HTMLElement>(
        'button[aria-label="My position"], button[aria-label="Ma position"]',
      ) ?? undefined;
    const dot = (element: HTMLElement) =>
      element.querySelector('[data-testid="visitor-position"]');

    it.each([
      ['/fr', '/fr/sorties', 'Guide IA'],
      ['/en', '/en/day-trips', 'AI guide'],
    ])(
      'puts an icon-only guide link just below the location control on %s',
      async (url, path, label) => {
        const harness = await render(url);
        const link = positionButton(elementOf(harness))?.nextElementSibling;
        expect(link?.getAttribute('href')).toBe(path);
        expect(link?.getAttribute('aria-label')).toBe(label);
        expect(link?.textContent?.trim()).toBe('');
        expect(link?.querySelector('.ai-guide-mark')).toBeTruthy();
      },
    );

    it("asks the browser for the visitor's position only once they tap my position, then shows their dot", async () => {
      inSutton();
      const harness = await render();
      const element = elementOf(harness);
      expect(asked).toBe(0);

      await click(harness, positionButton(element));

      expect(asked).toBe(1);
      expect(dot(element)).not.toBeNull();
      expect(url()).toBe('/en');
    });

    it('shows that it is finding your position until the browser answers', async () => {
      let answer = () => undefined as void;
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition(found: PositionCallback) {
            answer = () => found({ coords: sutton } as GeolocationPosition);
          },
        },
      });
      const harness = await render();
      const element = elementOf(harness);
      const finding = () =>
        [...element.querySelectorAll('[role="status"]')].some(
          (status) => status.textContent?.trim() === 'Finding your position',
        );

      await click(harness, positionButton(element));
      expect(finding()).toBe(true);

      answer();
      await harness.fixture.whenStable();
      expect(finding()).toBe(false);
      expect(dot(element)).not.toBeNull();
    });

    /** A browser that answers with no position, for the reason `code` gives. */
    function withNoPosition(code: number): void {
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition(
            _found: PositionCallback,
            failed: PositionErrorCallback,
          ) {
            failed({ code } as GeolocationPositionError);
          },
        },
      });
    }

    /** The line at the bottom of the map, when it says `text`. */
    const lineSaying = (element: HTMLElement, text: string) =>
      [...element.querySelectorAll<HTMLElement>('[role="status"]')].find(
        (status) => status.textContent?.trim() === text,
      ) ?? null;

    it.each([
      [
        'en',
        'refused',
        1,
        'Your position isn’t available.',
        'Pick a pin to see a place worth the trip.',
      ],
      [
        'en',
        'no position found',
        2,
        'Your position isn’t available.',
        'Pick a pin to see a place worth the trip.',
      ],
      [
        'en',
        'the browser gave up',
        3,
        'Your position isn’t available.',
        'Pick a pin to see a place worth the trip.',
      ],
      [
        'fr',
        'refused',
        1,
        'Votre position n’est pas disponible.',
        'Choisissez une épingle pour découvrir un lieu.',
      ],
    ] as const)(
      "says your position isn't available in place of the hint, with no button, and leaves the map as it was, when the visitor refuses or no position is found (%s, %s)",
      async (language, _why, code, unavailable, hint) => {
        withNoPosition(code);
        const harness = await render(`/${language}`);
        const element = elementOf(harness);

        await click(harness, positionButton(element));

        const line = lineSaying(element, unavailable);
        expect(line).not.toBeNull();
        expect(line?.querySelector('button')).toBeNull();
        expect(dot(element)).toBeNull();
        expect(element.textContent).not.toContain(hint);
      },
    );

    it("says your position isn't available when the browser can't give a position at all, as inside Messenger", async () => {
      expect('geolocation' in navigator).toBe(false);
      const harness = await render();
      const element = elementOf(harness);

      await click(harness, positionButton(element));

      expect(
        lineSaying(element, 'Your position isn’t available.'),
      ).not.toBeNull();
      expect(dot(element)).toBeNull();
    });

    it("gives up and says your position isn't available when no position comes within 10 seconds", async () => {
      // Like a browser that finds nothing: it gives up only after the
      // timeout it is given, and waits forever without one.
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition(
            _found: PositionCallback,
            failed: PositionErrorCallback,
            options?: PositionOptions,
          ) {
            if (options?.timeout !== undefined) {
              setTimeout(
                () => failed({ code: 3 } as GeolocationPositionError),
                options.timeout,
              );
            }
          },
        },
      });
      const harness = await render();
      const element = elementOf(harness);
      vi.useFakeTimers();
      try {
        positionButton(element)?.click();
        harness.fixture.detectChanges();

        await vi.advanceTimersByTimeAsync(10_000);
        harness.fixture.detectChanges();

        expect(
          lineSaying(element, 'Your position isn’t available.'),
        ).not.toBeNull();
        expect(
          positionButton(element)?.querySelector('svg')?.classList,
        ).not.toContain('motion-safe:animate-pulse');
      } finally {
        vi.useRealTimers();
      }
    });

    it("shows the dot and the hint again when a tap finds the visitor after one that didn't", async () => {
      withNoPosition(2);
      const harness = await render();
      const element = elementOf(harness);
      await click(harness, positionButton(element));

      inSutton();
      await click(harness, positionButton(element));

      expect(dot(element)).not.toBeNull();
      expect(lineSaying(element, 'Your position isn’t available.')).toBeNull();
      expect(element.textContent).toContain(
        'Pick a pin to see a place worth the trip.',
      );
    });

    it("still says how many places show, with show all, when kinds are hidden after a position that wasn't found", async () => {
      withNoPosition(1);
      const harness = await render();
      const element = elementOf(harness);
      await click(harness, positionButton(element));

      const nature = [
        ...element.querySelectorAll<HTMLElement>(
          '[role="group"][aria-label="Kinds of places shown"] button',
        ),
      ].find((button) => button.textContent?.trim().startsWith('Nature'));
      await click(harness, nature);

      expect(bottomLine(element)?.textContent).toContain('Show all');
    });

    it('keeps the dot while the visitor switches language and opens and closes a place', async () => {
      inSutton();
      const harness = await render();
      await click(harness, positionButton(elementOf(harness)));

      await harness.navigateByUrl('/fr/lieux/test-beach');
      await harness.fixture.whenStable();
      await harness.navigateByUrl('/fr');
      await harness.fixture.whenStable();

      const element = elementOf(harness);
      expect(
        element.querySelectorAll('[data-testid="visitor-position"]'),
      ).toHaveLength(1);
      expect(asked).toBe(1);
    });

    it.each(['phone', 'computer'])(
      "leaves the my position button out of a place's own page (%s)",
      async (device) => {
        if (device === 'computer') onAComputer();
        const element = elementOf(await render('/en/places/test-beach'));

        expect(dialogs(element)).toHaveLength(1);
        expect(positionButton(element)).toBeUndefined();
      },
    );
  });

  describe('searching', () => {
    const searchBar = (element: HTMLElement) =>
      element.querySelector<HTMLInputElement>(
        'input[role="combobox"][aria-label="Search a place"]',
      );

    const suggestions = (element: HTMLElement) =>
      [...element.querySelectorAll<HTMLElement>('[role="option"]')].map(
        (option) => option.textContent?.replace(/\s+/g, ' ').trim(),
      );

    const suggestion = (element: HTMLElement, name: string) =>
      [...element.querySelectorAll<HTMLElement>('[role="option"]')].find(
        (option) => option.textContent?.replace(/\s+/g, ' ').trim() === name,
      );

    /** What the bar says when it found nothing, if it says so. */
    const nothingMatches = (element: HTMLElement) =>
      [...element.querySelectorAll<HTMLElement>('[role="status"]')]
        .map((status) => status.textContent?.replace(/\s+/g, ' ').trim())
        .filter((said) => said?.startsWith('Nothing matches'));

    /** Types in the bar as a visitor does: the bar then holds `typed`. */
    async function typeInBar(
      harness: RouterTestingHarness,
      typed: string,
      name = 'Search a place',
    ) {
      const bar = elementOf(harness).querySelector<HTMLInputElement>(
        `input[role="combobox"][aria-label="${name}"]`,
      );
      if (!bar) throw new Error('There is no search bar');
      bar.value = typed;
      bar.dispatchEvent(new Event('input', { bubbles: true }));
      await harness.fixture.whenStable();
    }

    it('offers the search bar on the map, before the family buttons', async () => {
      const element = elementOf(await render('/en'));

      const bar = searchBar(element);
      const kinds = row(element);
      expect(bar).not.toBeNull();
      expect(kinds).not.toBeNull();
      expect(
        bar &&
          kinds &&
          bar.compareDocumentPosition(kinds) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it.each([
      ['/en', 'bea', 'Search a place', 'Test beach · Beach'],
      ['/fr', 'beach', 'Chercher un lieu', 'Plage test · Plage'],
    ])(
      "suggests the places whose name matches what the visitor types, each with its category, in the page's language (%s, %s)",
      async (address, typed, barName, suggested) => {
        const harness = await render(address);

        await typeInBar(harness, typed, barName);

        expect(suggestions(elementOf(harness))).toEqual([suggested]);
      },
    );

    it.each([
      ['/en', 'bea', 'Search a place', 'bea'],
      // Found by its English name, which the French site doesn't show.
      ['/fr', 'beach', 'Chercher un lieu', undefined],
    ])(
      'marks the letters of the name shown that match what the visitor typed (%s, %s)',
      async (address, typed, barName, letters) => {
        const harness = await render(address);

        await typeInBar(harness, typed, barName);

        const [option] = elementOf(harness).querySelectorAll('[role="option"]');
        expect(option.querySelector('mark')?.textContent).toBe(letters);
      },
    );

    it.each([
      ['phone', '/en/places/test-beach'],
      ['computer', '/en'],
    ])(
      'opens the place picked from the bar as tapping its pin does: its own page on a phone, a popup on a computer (%s)',
      async (device, address) => {
        if (device === 'computer') onAComputer();
        const harness = await render('/en');
        const element = elementOf(harness);
        await typeInBar(harness, 'bea');

        await click(harness, suggestion(element, 'Test beach · Beach'));

        expect(url()).toBe(address);
        expect(dialogs(element)).toHaveLength(1);
        expect(
          dialogs(element)[0].querySelector('h2')?.textContent?.trim(),
        ).toBe('Test beach');
        expect(pins(element)[1].classList).toContain('text-accent');
      },
    );

    it("leaves the search bar out of a place's own page", async () => {
      onAComputer();
      const element = elementOf(await render('/en/places/test-beach'));

      expect(dialogs(element)).toHaveLength(1);
      expect(element.querySelector('[role="combobox"]')).toBeNull();
    });

    it('still suggests a place whose kind is hidden, and opens it with its pin while the filters stay as they were', async () => {
      onAComputer();
      const harness = await renderWithMuseum();
      const element = elementOf(harness);
      await click(harness, rowButton(element, 'Culture'));

      await typeInBar(harness, 'mus');
      expect(suggestions(element)).toEqual(['Test museum · Museum']);
      await click(harness, suggestion(element, 'Test museum · Museum'));

      expect(dialogs(element)[0].querySelector('h2')?.textContent?.trim()).toBe(
        'Test museum',
      );
      expect(pinNames(element)).toContain('Test museum');
      expect(rowButton(element, 'Culture')?.getAttribute('aria-pressed')).toBe(
        'false',
      );
      expect(bottomLine(element)?.querySelector('p')?.textContent?.trim()).toBe(
        '2 of 3 places',
      );
    });

    it('says nothing matches only once enough letters are typed to search', async () => {
      const harness = await render('/en');
      const element = elementOf(harness);

      await typeInBar(harness, 'p');
      expect(nothingMatches(element)).toEqual([]);
      await typeInBar(harness, 'poutine');

      expect(nothingMatches(element)).toEqual(['Nothing matches “poutine”']);
      expect(dialogs(element)).toEqual([]);
      expect(url()).toBe('/en');
    });

    it("keeps the picked name in the bar when the visitor comes back from the place's page on a phone", async () => {
      const harness = await render('/en');
      const element = elementOf(harness);
      await typeInBar(harness, 'bea');
      await click(harness, suggestion(element, 'Test beach · Beach'));
      expect(searchBar(element)).toBeNull();

      await click(harness, closeButton(element));

      expect(url()).toBe('/en');
      expect(searchBar(element)?.value).toBe('Test beach');
      expect(
        element.querySelector('button[aria-label="Clear the search"]'),
      ).not.toBeNull();
      expect(suggestions(element)).toEqual([]);
      expect(element.querySelector('[role="listbox"]')).toBeNull();
    });

    it.each(['could not be loaded', 'are still loading'])(
      'says nothing, rather than "nothing matches", while the places %s',
      async (state) => {
        let arrive = () => undefined as void;
        unreliablePlaces(1, new Promise<void>((resolve) => (arrive = resolve)));
        const harness = await render('/en');
        const element = elementOf(harness);
        if (state === 'are still loading') {
          retry(element)?.click();
          harness.detectChanges();
        }

        // Typed without waiting for the page to settle: the places never come.
        const bar = searchBar(element) as HTMLInputElement;
        bar.value = 'beach';
        bar.dispatchEvent(new Event('input', { bubbles: true }));
        harness.detectChanges();

        expect(nothingMatches(element)).toEqual([]);
        expect(suggestions(element)).toEqual([]);
        expect(element.querySelector('[role="listbox"]')).toBeNull();

        arrive();
        await harness.fixture.whenStable();
      },
    );

    it('closes the list of filters when the visitor types in the bar, so the suggestions show over the map', async () => {
      onAComputer();
      const harness = await renderWithMuseum();
      const element = elementOf(harness);
      const filtersList = () =>
        dialogs(element).find((dialog) => dialog.querySelector('fieldset'));
      await click(harness, rowButton(element, 'Filters'));
      expect(filtersList()).toBeDefined();
      const bar = searchBar(element);
      bar?.focus();

      await typeInBar(harness, 'mus');

      expect(filtersList()).toBeUndefined();
      expect(rowButton(element, 'Filters')?.getAttribute('aria-expanded')).toBe(
        'false',
      );
      expect(suggestions(element)).toEqual(['Test museum · Museum']);
      expect(document.activeElement).toBe(bar);
    });
  });
});
