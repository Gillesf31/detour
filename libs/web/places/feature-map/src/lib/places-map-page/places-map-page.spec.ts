import { TestBed } from '@angular/core/testing';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import {
  InMemoryPlaceRepository,
  placeFixtures,
} from '@detour/web/places/adapters/testing';
import { Theme } from '@detour/shared/theme';
import { PLACE_REPOSITORY } from '@detour/web/places/data-access';
import { BASE_MAP } from '@detour/web/places/ui-web';
import { TranslocoService } from '@jsverse/transloco';
import { tileLayer } from 'leaflet';
import { PlacesMapPage } from './places-map-page';

describe('PlacesMapPage', () => {
  // Room for the region, so pins far apart stand on their own, not grouped.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset['theme'];
    localStorage.clear();
  });

  async function render(language: Language = 'en') {
    await TestBed.configureTestingModule({
      imports: [PlacesMapPage],
      providers: [
        provideI18nTesting(language),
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
    }).compileComponents();
    const fixture = TestBed.createComponent(PlacesMapPage);
    await fixture.whenStable();
    return fixture;
  }

  function pins(element: HTMLElement): HTMLElement[] {
    return [
      ...element.querySelectorAll<HTMLElement>(
        '.leaflet-marker-pane [role="button"]',
      ),
    ];
  }

  it.each([
    ['en', 'Pick a pin to see a place worth the trip.'],
    ['fr', 'Choisissez une épingle pour découvrir un lieu.'],
  ] as const)(
    'tells first-time visitors what to do, in %s',
    async (language, hint) => {
      const element = (await render(language)).nativeElement as HTMLElement;

      expect(element.querySelector('p')?.textContent?.trim()).toBe(hint);
    },
  );

  it('shows a pin for each place, named in English', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(pins(element).map((pin) => pin.textContent?.trim())).toEqual([
      'Test lookout',
      'Test beach',
    ]);
  });

  it('labels the areas around the region on the map, each by its kind', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    const labels = [
      ...element.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon'),
    ].map((label) => label.textContent?.trim());
    expect(labels).toEqual(
      expect.arrayContaining([
        'La Haute-Yamaska · Coming soon to Détour',
        'Coaticook · No places here yet',
        'Vermont · Détour stays in Québec',
      ]),
    );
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
    const fixture = await render();
    // The matchMedia stub never matches: a device set to light.
    expect(painted[0]).toBe('light');

    TestBed.inject(Theme).toggle();
    await fixture.whenStable();

    expect(painted.at(-1)).toBe('dark');
  });

  it('shows no place card until a pin is picked', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(element.querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows the picked place in English on its card', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;

    pins(element)[1].click();
    await fixture.whenStable();

    const card = element.querySelector('[role="dialog"]');
    expect(card?.querySelector('h2')?.textContent?.trim()).toBe('Test beach');
    expect(card?.textContent).toContain('A test beach.');
    expect(card?.textContent).toContain('Sand for testing.');
    expect(card?.querySelector('dl')?.textContent).toContain('Summer');
    expect(card?.querySelector('li')?.textContent).toContain('Test early.');
    expect(card?.querySelector('img')?.getAttribute('src')).toBe(
      'places/test-beach.webp',
    );
    expect(card?.querySelector('img')?.getAttribute('alt')).toBe('Test beach');
    expect(pins(element)[1].classList).toContain('text-accent');
  });

  it('closes the card and clears the selected pin', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    pins(element)[1].click();
    await fixture.whenStable();

    element
      .querySelector<HTMLButtonElement>('button[aria-label="Close"]')
      ?.click();
    await fixture.whenStable();

    expect(element.querySelector('[role="dialog"]')).toBeNull();
    expect(pins(element)[1].classList).not.toContain('text-accent');
  });

  it('closes the card when the map around it is clicked', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    pins(element)[1].click();
    await fixture.whenStable();

    element.querySelector<HTMLElement>('.leaflet-container')?.click();
    await fixture.whenStable();

    expect(element.querySelector('[role="dialog"]')).toBeNull();
    expect(pins(element)[1].classList).not.toContain('text-accent');
  });

  it('shows the pins and the card in French on the French page', async () => {
    const fixture = await render('fr');
    const element = fixture.nativeElement as HTMLElement;

    expect(pins(element).map((pin) => pin.textContent?.trim())).toEqual([
      'Belvédère test',
      'Plage test',
    ]);

    pins(element)[1].click();
    await fixture.whenStable();

    const card = element.querySelector('[role="dialog"]');
    expect(card?.querySelector('h2')?.textContent?.trim()).toBe('Plage test');
    expect(card?.textContent).toContain('Une plage de test.');
    expect(card?.textContent).toContain('Du sable pour tester.');
    expect(card?.querySelector('dl')?.textContent).toContain('Été');
    expect(card?.querySelector('li')?.textContent).toContain('Testez tôt.');
    expect(card?.querySelector('img')?.getAttribute('alt')).toBe(
      'Plage de test',
    );
  });

  it('keeps the card open in the new language when the language changes', async () => {
    const fixture = await render('en');
    const element = fixture.nativeElement as HTMLElement;
    pins(element)[1].click();
    await fixture.whenStable();

    TestBed.inject(TranslocoService).setActiveLang('fr');
    await fixture.whenStable();

    expect(pins(element).map((pin) => pin.textContent?.trim())).toEqual([
      'Belvédère test',
      'Plage test',
    ]);
    const card = element.querySelector('[role="dialog"]');
    expect(card?.querySelector('h2')?.textContent?.trim()).toBe('Plage test');
    expect(pins(element)[1].classList).toContain('text-accent');
  });
});
