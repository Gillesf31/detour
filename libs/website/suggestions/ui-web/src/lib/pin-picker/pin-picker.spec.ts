import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ColorScheme } from '@detour/shared/theme';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import {
  BASE_MAP,
  BROME_MISSISQUOI,
  type AreaOutline,
  type BaseMapLayer,
} from '@detour/website/places/ui-web';
import { tileLayer } from 'leaflet';
import { FakeResizeObserver } from '../../testing/fake-resize-observer';
import { PinPicker, type MapView, type PinPlacement } from './pin-picker';

/** Image tiles stand in for the vector base map, recording its colours. */
function baseMapStandIn(painted: string[]) {
  return {
    provide: BASE_MAP,
    useValue: async (scheme: ColorScheme) => {
      painted.push(scheme);
      return Object.assign(tileLayer('https://tiles.test/{z}/{x}/{y}.png'), {
        paint: (next: ColorScheme) => painted.push(next),
      }) as BaseMapLayer;
    },
  };
}

@Component({
  imports: [PinPicker],
  template: `<dt-pin-picker
    [start]="start()"
    [unlockedBorders]="unlockedBorders()"
    [colorScheme]="scheme()"
    (moved)="moves.push($event)"
  />`,
})
class PageWithPicker {
  readonly start = signal<MapView | null>(null);
  readonly unlockedBorders = signal<readonly AreaOutline[] | null>(null);
  readonly scheme = signal<ColorScheme>('light');
  /** What the picker said, each time the map stopped moving. */
  readonly moves: PinPlacement[] = [];
}

describe('PinPicker', () => {
  let painted: string[];

  beforeEach(() => {
    painted = [];
    sizeMapTo(412, 500);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete (navigator as { geolocation?: Geolocation }).geolocation;
  });

  function sizeMapTo(width: number, height: number) {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
      width,
    );
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
      height,
    );
  }

  async function render(
    start: MapView | null = null,
    unlockedBorders: readonly AreaOutline[] | null = null,
  ) {
    TestBed.configureTestingModule({
      imports: [PageWithPicker],
      providers: [provideI18nTesting('en'), baseMapStandIn(painted)],
    });
    const fixture = TestBed.createComponent(PageWithPicker);
    fixture.componentInstance.start.set(start);
    fixture.componentInstance.unlockedBorders.set(unlockedBorders);
    await fixture.whenStable();
    return fixture;
  }

  const textOf = (element: Element | null | undefined) =>
    element?.textContent?.trim();

  function regionOf(element: HTMLElement): HTMLElement {
    const region = element.querySelector<HTMLElement>('[role="region"]');
    if (!region) throw new Error('No map region');
    return region;
  }

  /** A button of the map, by its accessible name. */
  function button(element: HTMLElement, name: string): HTMLButtonElement {
    const found = [
      ...regionOf(element).querySelectorAll<HTMLButtonElement>('button'),
    ].find(
      (candidate) =>
        (candidate.getAttribute('aria-label') ?? textOf(candidate)) === name,
    );
    if (!found) throw new Error(`No button named ${name}`);
    return found;
  }

  it('is the region "Map to place the pin", with its zoom buttons, "Use my position" and the credits inside it, and a pin fixed in the middle that screen readers skip', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    const region = regionOf(element);
    expect(region.getAttribute('aria-label')).toBe('Map to place the pin');
    expect(region.querySelector('.leaflet-map-pane')).not.toBeNull();
    for (const name of ['Zoom in', 'Zoom out', 'Use my position']) {
      expect(button(element, name)).toBeDefined();
    }
    expect(
      [...region.querySelectorAll('a')].map((link) => textOf(link)),
    ).toContain('OpenStreetMap');
    const pin = region.querySelector<HTMLElement>('[data-testid="fixed-pin"]');
    expect(pin?.getAttribute('aria-hidden')).toBe('true');
    expect(pin?.classList).toContain('pointer-events-none');
  });

  /** Where the middle of Brome-Missisquoi's border box is. */
  const regionCentre = BROME_MISSISQUOI.getCenter();

  it('starts on the whole region when given no view, too far out to place the pin', async () => {
    const fixture = await render();

    const [first] = fixture.componentInstance.moves;
    expect(first.latitude).toBeCloseTo(regionCentre.lat, 2);
    expect(first.longitude).toBeCloseTo(regionCentre.lng, 2);
    expect(first.zoom).toBeGreaterThan(8);
    expect(first.zoom).toBeLessThan(11);
    expect(first.closeEnough).toBe(false);
  });

  /** A square area, from its south-west corner to its north-east one. */
  const squareArea = (
    name: string,
    [west, south]: readonly number[],
    [east, north]: readonly number[],
  ): AreaOutline => ({
    name,
    polygons: [
      [
        [
          [west, south],
          [east, south],
          [east, north],
          [west, north],
          [west, south],
        ],
      ],
    ],
  });

  it('starts on all the unlocked areas together when given no view', async () => {
    const fixture = await render(null, [
      squareArea('Brome-Missisquoi', [-73.1, 45.0], [-72.4, 45.3]),
      squareArea('Memphrémagog', [-72.4, 45.0], [-71.9, 45.4]),
    ]);

    const [first] = fixture.componentInstance.moves;
    expect(first.latitude).toBeCloseTo(45.2, 1);
    expect(first.longitude).toBeCloseTo(-72.5, 1);
    expect(first.closeEnough).toBe(false);
  });

  /** Close to Douglass beach, at the end of Lac Brome. */
  const douglassBeach: MapView = {
    latitude: 45.2262,
    longitude: -72.5171,
    zoom: 15,
  };

  it('starts at the view it is given', async () => {
    const fixture = await render(douglassBeach);

    expect(fixture.componentInstance.moves).toEqual([
      { ...douglassBeach, closeEnough: true },
    ]);
  });

  async function press(
    fixture: { whenStable(): Promise<unknown> },
    target: HTMLElement,
  ) {
    target.click();
    await fixture.whenStable();
  }

  it.each([
    ['a phone', 380, 420],
    ['a computer', 760, 640],
  ])(
    'says where the pin is as the map moves: close enough after six taps on "Zoom in" from the region, on %s',
    async (_device, width, height) => {
      sizeMapTo(width, height);
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;

      for (let tap = 0; tap < 6; tap++) {
        await press(fixture, button(element, 'Zoom in'));
      }

      const { moves } = fixture.componentInstance;
      const [first] = moves;
      const last = moves.at(-1);
      expect(moves).toHaveLength(7);
      expect(last?.zoom).toBeCloseTo(first.zoom + 6, 5);
      expect(last?.latitude).toBeCloseTo(first.latitude, 5);
      expect(last?.longitude).toBeCloseTo(first.longitude, 5);
      expect(last?.closeEnough).toBe(true);
    },
  );

  it('says where the pin is again when its box changes size, the pin still in the middle', async () => {
    const fixture = await render(douglassBeach);
    const element = fixture.nativeElement as HTMLElement;

    sizeMapTo(760, 640);
    const container = element.querySelector('.leaflet-container');
    if (container) FakeResizeObserver.resize(container);
    await fixture.whenStable();

    const { moves } = fixture.componentInstance;
    expect(moves).toHaveLength(2);
    expect(moves[1].latitude).toBeCloseTo(douglassBeach.latitude, 5);
    expect(moves[1].longitude).toBeCloseTo(douglassBeach.longitude, 5);
  });

  it('draws the base map under the region’s border, in the page’s theme, and repaints it when the theme changes', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.scheme.set('dark');
    await fixture.whenStable();

    expect(element.querySelector('img.leaflet-tile')).not.toBeNull();
    expect(
      element.querySelector('[data-testid="region-border"]'),
    ).not.toBeNull();
    expect([painted[0], painted.at(-1)]).toEqual(['light', 'dark']);
  });

  it('gives its zoom on the region, for the tests that drive it', async () => {
    const fixture = await render(douglassBeach);
    const element = fixture.nativeElement as HTMLElement;
    const before = regionOf(element).dataset['zoom'];

    await press(fixture, button(element, 'Zoom in'));

    expect([before, regionOf(element).dataset['zoom']]).toEqual(['15', '16']);
  });

  it('reports where the pin is with its longitude wrapped onto the globe, after the map is dragged round it', async () => {
    // Where Leaflet ends up after a drag a whole turn westwards.
    const fixture = await render({
      ...douglassBeach,
      longitude: douglassBeach.longitude - 360,
    });

    const [first] = fixture.componentInstance.moves;
    expect(first.longitude).toBeCloseTo(douglassBeach.longitude, 6);
    expect(first.latitude).toBeCloseTo(douglassBeach.latitude, 6);
  });

  describe('"Use my position"', () => {
    /** Sutton, where the visitor is. */
    const sutton = { latitude: 45.1053, longitude: -72.615 };

    /**
     * A browser that knows where the visitor is, or says it can't, once
     * asked; `asked` counts the times. `answer: false` never answers.
     */
    function browserThatFinds(answer: 'found' | 'unavailable' | false) {
      const asked: PositionOptions[] = [];
      Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
          getCurrentPosition(
            found: PositionCallback,
            failed: PositionErrorCallback,
            options: PositionOptions,
          ) {
            asked.push(options);
            if (answer === 'found') {
              found({ coords: sutton } as GeolocationPosition);
            } else if (answer === 'unavailable') {
              failed({ code: 1 } as GeolocationPositionError);
            }
          },
        },
      });
      return asked;
    }

    it('asks the browser only after the tap, then moves the map to the visitor and zooms in to the streets', async () => {
      const asked = browserThatFinds('found');
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;
      const before = asked.length;

      await press(fixture, button(element, 'Use my position'));

      expect([before, asked.length]).toEqual([0, 1]);
      expect(fixture.componentInstance.moves.at(-1)).toEqual({
        ...sutton,
        zoom: 16,
        closeEnough: true,
      });
    });

    it('says "Your position isn’t available" when no position comes, and the map stays where it was', async () => {
      browserThatFinds('unavailable');
      const fixture = await render(douglassBeach);
      const element = fixture.nativeElement as HTMLElement;

      await press(fixture, button(element, 'Use my position'));

      expect(textOf(regionOf(element).querySelector('[role="status"]'))).toBe(
        'Your position isn’t available.',
      );
      expect(fixture.componentInstance.moves).toEqual([
        { ...douglassBeach, closeEnough: true },
      ]);
    });

    it('pulses and says it is finding the position while the browser answers, and ignores taps meanwhile', async () => {
      const asked = browserThatFinds(false);
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;
      const usePosition = button(element, 'Use my position');

      await press(fixture, usePosition);
      await press(fixture, usePosition);

      expect(asked).toHaveLength(1);
      expect(asked[0].timeout).toBe(10_000);
      expect(usePosition.querySelector('svg')?.classList).toContain(
        'motion-safe:animate-pulse',
      );
      expect(textOf(regionOf(element).querySelector('[role="status"]'))).toBe(
        'Finding your position',
      );
    });
  });
});
