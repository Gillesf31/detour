import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { TranslocoService } from '@jsverse/transloco';
import {
  Browser,
  CRS,
  latLng,
  layerGroup,
  Map as LeafletMap,
  tileLayer,
  type LatLngTuple,
  type Layer,
} from 'leaflet';
import { FakeResizeObserver } from '../../testing/fake-resize-observer';
import region from './brome-missisquoi.json';
import { BASE_MAP, type BaseMapLayer } from './base-map';
import type { AreaLabel, AreaOutline, MapView, PlacePin } from './map-types';
import { PlacesMap } from './places-map';
import { fadeRingsOf } from './region';

/** A layer standing in for the base map, recording how it is painted. */
function baseMapLayer(layer: Layer = layerGroup()): BaseMapLayer & {
  painted: string[];
} {
  const painted: string[] = [];
  return Object.assign(layer, {
    painted,
    paint: (scheme: string) => painted.push(scheme),
  });
}

// jsdom has no WebGL for the vector base map: image tiles stand in for it.
const baseMapStandIn = {
  provide: BASE_MAP,
  useValue: async () =>
    baseMapLayer(tileLayer('https://tiles.test/{z}/{x}/{y}.png')),
};

const holder: PlacePin = {
  id: 'holder',
  latitude: 45.2,
  longitude: -72.75,
  title: 'Holder',
};
const other: PlacePin = {
  id: 'other',
  latitude: 45.1,
  longitude: -72.6,
  title: 'Other',
};

@Component({
  imports: [PlacesMap],
  template: `<dt-places-map [pins]="pins()" [selectedId]="selectedId()">
    <p id="details">Details</p>
  </dt-places-map>`,
})
class MapWithDetails {
  readonly pins = signal([holder, other]);
  readonly selectedId = signal<string | null>(null);
}

/** Brome-Missisquoi, the only unlocked area today: points [longitude, latitude]. */
const bromeMissisquoi: AreaOutline = {
  name: 'Brome-Missisquoi',
  polygons: [
    [region.border.map(([latitude, longitude]) => [longitude, latitude])],
  ],
};

describe('PlacesMap', () => {
  const lookout: PlacePin = {
    id: 'lookout',
    latitude: 45.0384,
    longitude: -72.7867,
    title: 'Mont Pinacle lookout',
  };
  const beach: PlacePin = {
    id: 'beach',
    latitude: 45.2265,
    longitude: -72.524,
    title: 'Douglass Beach',
  };

  // Room for the region at zoom 10, where pins of different towns stand apart.
  beforeEach(() => sizeMapTo(800, 600));
  afterEach(() => vi.restoreAllMocks());

  async function render(
    pins: PlacePin[] = [],
    language: Language = 'en',
    unlocked: readonly AreaOutline[] | null = [bromeMissisquoi],
  ) {
    await TestBed.configureTestingModule({
      imports: [PlacesMap],
      providers: [provideI18nTesting(language), baseMapStandIn],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlacesMap);
    fixture.componentRef.setInput('pins', pins);
    fixture.componentRef.setInput('unlockedBorders', unlocked);
    await fixture.whenStable();
    return fixture;
  }

  function pinNamed(element: HTMLElement, name: string): HTMLElement {
    const pin = [
      ...element.querySelectorAll<HTMLElement>(
        '.leaflet-marker-pane [role="button"]',
      ),
    ].find((candidate) => candidate.textContent?.trim() === name);
    if (!pin) throw new Error(`No pin named ${name}`);
    return pin;
  }

  /** The map itself, under its pins. */
  function mapPane(element: HTMLElement): HTMLElement {
    const pane = element.querySelector<HTMLElement>('.leaflet-container');
    if (!pane) throw new Error('No map');
    return pane;
  }

  // Without 3D transforms, as in jsdom, Leaflet zooms by whole levels only,
  // and at once. Browsers have them, so the region can fill the map more
  // closely, and a zoom eases in.
  function withBrowser3d() {
    const any3d = Browser.any3d;
    Object.assign(Browser, { any3d: true });
    onTestFinished(() => {
      Object.assign(Browser, { any3d });
    });
  }

  /** Where a marker is on the map, in pixels from its top left corner. */
  function onScreen(element: HTMLElement, marker: HTMLElement) {
    const pane = element.querySelector<HTMLElement>('.leaflet-map-pane');
    return {
      x: parseFloat(marker.style.left) + parseFloat(pane?.style.left || '0'),
      y: parseFloat(marker.style.top) + parseFloat(pane?.style.top || '0'),
    };
  }

  function pinNames(element: HTMLElement): string[] {
    return [
      ...element.querySelectorAll('.leaflet-marker-pane [role="button"]'),
    ].map((pin) => pin.textContent?.trim() ?? '');
  }

  function described(element: HTMLElement) {
    const region = element.querySelector('[role="region"]');
    const descriptionId = region?.getAttribute('aria-describedby');
    return element
      .querySelector(`[id="${descriptionId}"]`)
      ?.textContent?.trim();
  }

  it.each([
    [
      'en',
      'Brome-Missisquoi and Memphrémagog',
      'Map of Brome-Missisquoi and Memphrémagog',
    ],
    [
      'fr',
      'Brome-Missisquoi et Memphrémagog',
      'Carte : Brome-Missisquoi et Memphrémagog',
    ],
  ] as const)(
    'is a region named after the unlocked areas, in the language of the page (%s)',
    async (language, text, name) => {
      const fixture = await render([], language);
      fixture.componentRef.setInput('unlockedText', text);
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;

      const region = element.querySelector('[role="region"]');
      expect(region?.getAttribute('aria-label')).toBe(name);
    },
  );

  it.each([
    ['en', 'Map of Québec', 'Places cover Québec.'],
    ['fr', 'Carte du Québec', 'Les lieux couvrent le Québec.'],
  ] as const)(
    'is named after Québec while no area is unlocked (%s)',
    async (language, name, sentence) => {
      const element = (await render([], language)).nativeElement as HTMLElement;

      const region = element.querySelector('[role="region"]');
      expect(region?.getAttribute('aria-label')).toBe(name);
      expect(described(element)).toMatch(new RegExp(`^${sentence}`));
    },
  );

  it.each([
    [
      'en',
      'Places cover Brome-Missisquoi. Coming soon to Détour: La Haute-Yamaska, Le Haut-Richelieu, Memphrémagog, Rouville.',
    ],
    [
      'fr',
      'Les lieux couvrent Brome-Missisquoi. Bientôt sur Détour : La Haute-Yamaska, Le Haut-Richelieu, Memphrémagog, Rouville.',
    ],
  ] as const)(
    'tells screen readers which areas places cover, and names the Coming soon areas it is given, in the language of the page (%s)',
    async (language, sentence) => {
      const fixture = await render([], language);
      fixture.componentRef.setInput('unlockedText', 'Brome-Missisquoi');
      fixture.componentRef.setInput('comingSoonNames', [
        'La Haute-Yamaska',
        'Le Haut-Richelieu',
        'Memphrémagog',
        'Rouville',
      ]);
      await fixture.whenStable();

      expect(described(fixture.nativeElement)).toBe(sentence);
    },
  );

  function zoomButton(element: HTMLElement, name: string): HTMLButtonElement {
    const button = element.querySelector<HTMLButtonElement>(
      `button[aria-label="${name}"]`,
    );
    if (!button) throw new Error(`No button named ${name}`);
    return button;
  }

  function tileZooms(element: HTMLElement): number[] {
    return [...element.querySelectorAll<HTMLImageElement>('img.leaflet-tile')]
      .map((tile) => new URL(tile.src).pathname.split('/')[1])
      .map(Number);
  }

  function sizeMapTo(width: number, height: number) {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
      width,
    );
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
      height,
    );
  }

  function credits(element: HTMLElement): HTMLElement | null {
    return element.querySelector('[data-testid="map-credits"]');
  }

  it('draws the base map', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(tileZooms(element)).not.toEqual([]);
  });

  it('credits the map data, its tiles, the elevation data and the area borders', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    const links = [...(credits(element)?.querySelectorAll('a') ?? [])].map(
      (link) => [link.textContent, link.getAttribute('href')],
    );
    expect(links).toEqual([
      ['OpenStreetMap', 'https://www.openstreetmap.org/copyright'],
      ['OpenFreeMap', 'https://openfreemap.org'],
      [
        'Terrain Tiles',
        'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
      ],
      [
        'Découpages administratifs',
        'https://www.donneesquebec.ca/recherche/fr/dataset/decoupages-administratifs',
      ],
    ]);
    expect(credits(element)?.textContent).toContain(
      'MRNF, Découpages administratifs (CC-BY 4.0)',
    );
  });

  it('says where the map looks each time it stops moving: its centre and zoom', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    const views: MapView[] = [];
    fixture.componentInstance.viewChange.subscribe((view) => views.push(view));

    zoomButton(element, 'Zoom in').click();
    zoomButton(element, 'Zoom in').click();
    await fixture.whenStable();

    const [first, second] = views;
    expect(views).toHaveLength(2);
    expect(second.zoom).toBeCloseTo(first.zoom + 1, 5);
    expect(second.latitude).toBeCloseTo(first.latitude, 4);
    expect(second.longitude).toBeCloseTo(first.longitude, 4);
    expect(first.latitude).toBeGreaterThan(44.9);
    expect(first.latitude).toBeLessThan(45.5);
  });

  it('says where the map looks with its longitude wrapped onto the globe, however far round it the map went', async () => {
    const fixture = await render();
    const views: MapView[] = [];
    fixture.componentInstance.viewChange.subscribe((view) => views.push(view));

    // The map centres on a position a whole turn round, as a drag can take it.
    fixture.componentRef.setInput('position', {
      latitude: 45.2262,
      longitude: -72.5171 - 360,
    });
    await fixture.whenStable();

    expect(views.at(-1)?.longitude).toBeCloseTo(-72.5171, 6);
  });

  describe('zoom buttons', () => {
    it('show the region in more detail', async () => {
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;
      const before = Math.max(...tileZooms(element));

      zoomButton(element, 'Zoom in').click();

      expect(tileZooms(element)).toContain(before + 1);
    });

    it('show more of the surroundings', async () => {
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;
      const before = Math.max(...tileZooms(element));

      zoomButton(element, 'Zoom out').click();

      expect(tileZooms(element)).toContain(before - 1);
    });

    it('are round and big enough for a thumb', async () => {
      const element = (await render()).nativeElement as HTMLElement;

      for (const name of ['Zoom in', 'Zoom out']) {
        expect(zoomButton(element, name).classList).toContain('rounded-full');
        expect(zoomButton(element, name).classList).toContain('size-11');
      }
    });
  });

  it('speaks the language of the page', async () => {
    const element = (await render([], 'fr')).nativeElement as HTMLElement;

    expect(
      element.querySelector('[role="region"]')?.getAttribute('aria-label'),
    ).toBe('Carte du Québec');
    zoomButton(element, 'Zoom avant');
    zoomButton(element, 'Zoom arrière');
    expect(credits(element)?.textContent).toContain(
      'les contributeurs d’OpenStreetMap',
    );
  });

  it('switches language without redrawing the map', async () => {
    const fixture = await render([lookout]);
    const element = fixture.nativeElement as HTMLElement;
    const pin = pinNamed(element, 'Mont Pinacle lookout');

    TestBed.inject(TranslocoService).setActiveLang('fr');
    await fixture.whenStable();

    expect(
      element.querySelector('[role="region"]')?.getAttribute('aria-label'),
    ).toBe('Carte du Québec');
    zoomButton(element, 'Zoom avant');
    expect(credits(element)?.textContent).toContain(
      'les contributeurs d’OpenStreetMap',
    );
    expect(credits(element)?.textContent).not.toContain('contributors');
    expect(pinNamed(element, 'Mont Pinacle lookout')).toBe(pin);
  });

  it('shows one pin per place, named after it', async () => {
    const fixture = await render([lookout, beach]);

    expect(pinNames(fixture.nativeElement)).toEqual([
      'Mont Pinacle lookout',
      'Douglass Beach',
    ]);
  });

  it('lets keyboard users reach each pin', async () => {
    const fixture = await render([lookout]);
    const element = fixture.nativeElement as HTMLElement;

    const pin = element.querySelector<HTMLElement>(
      '.leaflet-marker-pane [role="button"]',
    );
    expect(pin?.tabIndex).toBe(0);
  });

  it('replaces the pins when the places change', async () => {
    const fixture = await render([lookout, beach]);

    fixture.componentRef.setInput('pins', [beach]);
    await fixture.whenStable();

    expect(pinNames(fixture.nativeElement)).toEqual(['Douglass Beach']);
  });

  it('shows a title with markup as plain text', async () => {
    const fixture = await render([{ ...lookout, title: '<b>Bold</b> & co' }]);

    expect(pinNames(fixture.nativeElement)).toEqual(['<b>Bold</b> & co']);
  });

  describe('selecting a place', () => {
    it('tells which place was picked when a pin is clicked', async () => {
      const fixture = await render([lookout, beach]);
      const picked: string[] = [];
      fixture.componentInstance.pinSelected.subscribe((id) => picked.push(id));

      pinNamed(fixture.nativeElement, 'Douglass Beach').click();

      expect(picked).toEqual(['beach']);
    });

    it.each(['Enter', ' '])(
      'tells which place was picked when %j is pressed on a pin',
      async (key) => {
        const fixture = await render([lookout, beach]);
        const picked: string[] = [];
        fixture.componentInstance.pinSelected.subscribe((id) =>
          picked.push(id),
        );

        pinNamed(fixture.nativeElement, 'Mont Pinacle lookout').dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true }),
        );

        expect(picked).toEqual(['lookout']);
      },
    );

    it('tells when the map around the pins is clicked', async () => {
      const fixture = await render([lookout, beach]);
      let clicked = 0;
      fixture.componentInstance.mapClicked.subscribe(() => clicked++);

      mapPane(fixture.nativeElement).click();

      expect(clicked).toBe(1);
    });

    it('does not count a click on a pin as a click on the map', async () => {
      const fixture = await render([lookout, beach]);
      let clicked = 0;
      fixture.componentInstance.mapClicked.subscribe(() => clicked++);

      pinNamed(fixture.nativeElement, 'Douglass Beach').click();

      expect(clicked).toBe(0);
    });

    it('ignores other keys on a pin', async () => {
      const fixture = await render([lookout]);
      const picked: string[] = [];
      fixture.componentInstance.pinSelected.subscribe((id) => picked.push(id));

      pinNamed(fixture.nativeElement, 'Mont Pinacle lookout').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'a', bubbles: true }),
      );

      expect(picked).toEqual([]);
    });

    it('draws the selected pin in the accent colour, the others in primary', async () => {
      const fixture = await render([lookout, beach]);

      fixture.componentRef.setInput('selectedId', 'beach');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(pinNamed(element, 'Douglass Beach').classList).toContain(
        'text-accent',
      );
      expect(pinNamed(element, 'Douglass Beach').classList).not.toContain(
        'text-primary',
      );
      expect(pinNamed(element, 'Mont Pinacle lookout').classList).toContain(
        'text-primary',
      );
      expect(pinNamed(element, 'Mont Pinacle lookout').classList).not.toContain(
        'text-accent',
      );
    });

    it('draws the selected pin bigger, the others at their usual size', async () => {
      const fixture = await render([lookout, beach]);

      fixture.componentRef.setInput('selectedId', 'beach');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      const icon = (name: string) =>
        pinNamed(element, name).firstElementChild as HTMLElement;
      expect(icon('Douglass Beach').classList).toContain('scale-125');
      expect(icon('Mont Pinacle lookout').classList).not.toContain('scale-125');
    });

    it('keeps keyboard focus when selection supplies equivalent pins', async () => {
      const fixture = await render([lookout, beach]);
      const pin = pinNamed(fixture.nativeElement, beach.title);
      pin.focus();
      expect(document.activeElement).toBe(pin);

      fixture.componentRef.setInput('pins', [{ ...lookout }, { ...beach }]);
      fixture.componentRef.setInput('selectedId', beach.id);
      await fixture.whenStable();

      expect(pinNamed(fixture.nativeElement, beach.title)).toBe(pin);
      expect(document.activeElement).toBe(pin);
      expect(pin.classList).toContain('text-accent');
      expect(pin.classList).not.toContain('text-primary');
    });

    it('restores tab order without moving focus when a filtered pin returns', async () => {
      const fixture = await render([beach]);
      const pin = pinNamed(fixture.nativeElement, beach.title);
      pin.focus();

      fixture.componentRef.setInput('pins', [lookout, beach]);
      await fixture.whenStable();

      const first = pinNamed(fixture.nativeElement, lookout.title);
      expect(first.nextElementSibling).toBe(pin);
      expect(document.activeElement).toBe(pin);
    });

    it('moves the accent without redrawing pins, so focus stays put', async () => {
      const fixture = await render([lookout, beach]);
      const element = fixture.nativeElement as HTMLElement;
      const pin = pinNamed(element, 'Douglass Beach');
      pin.focus();

      fixture.componentRef.setInput('selectedId', 'beach');
      await fixture.whenStable();
      fixture.componentRef.setInput('selectedId', null);
      await fixture.whenStable();

      expect(pinNamed(element, 'Douglass Beach')).toBe(pin);
      expect(pin.classList).toContain('text-primary');
      expect(pin.classList).not.toContain('text-accent');
    });
  });

  describe('pins by family', () => {
    const vineyard: PlacePin = {
      id: 'vineyard',
      latitude: 45.06,
      longitude: -72.95,
      title: "L'Orpailleur vineyard",
      family: 'foodAndDrink',
    };
    const bridge: PlacePin = {
      id: 'bridge',
      latitude: 45.25,
      longitude: -72.85,
      title: 'Freeport covered bridge',
      family: 'culture',
    };

    it.each([
      [{ ...lookout, family: 'nature' as const }, 'text-pin-nature'],
      [vineyard, 'text-pin-food-and-drink'],
      [bridge, 'text-pin-culture'],
      [{ ...beach, family: 'hiddenGem' as const }, 'text-pin-hidden-gem'],
    ])('draws $title in its family colour', async (pin, colour) => {
      const fixture = await render([pin]);

      const drawn = pinNamed(fixture.nativeElement, pin.title);
      expect(drawn.classList).toContain(colour);
      expect(drawn.classList).not.toContain('text-primary');
    });

    it("marks a pin with its family's icon", async () => {
      const fixture = await render([vineyard, bridge]);
      const element = fixture.nativeElement as HTMLElement;

      const icon = (name: string) =>
        pinNamed(element, name)
          .querySelector('[data-family]')
          ?.getAttribute('data-family');
      expect(icon("L'Orpailleur vineyard")).toBe('foodAndDrink');
      expect(icon('Freeport covered bridge')).toBe('culture');
    });

    it('keeps a plain primary pin for a place with no family yet', async () => {
      const fixture = await render([lookout]);

      const drawn = pinNamed(fixture.nativeElement, 'Mont Pinacle lookout');
      expect(drawn.classList).toContain('text-primary');
      expect(drawn.querySelector('[data-family]')).toBeNull();
    });

    it('turns the selected pin to the accent, keeping its icon, and back', async () => {
      const fixture = await render([vineyard, bridge]);
      const element = fixture.nativeElement as HTMLElement;

      fixture.componentRef.setInput('selectedId', 'vineyard');
      await fixture.whenStable();
      const pin = pinNamed(element, "L'Orpailleur vineyard");
      expect(pin.classList).toContain('text-accent');
      expect(pin.classList).not.toContain('text-pin-food-and-drink');
      expect(pin.querySelector('[data-family]')).not.toBeNull();

      fixture.componentRef.setInput('selectedId', null);
      await fixture.whenStable();
      expect(pin.classList).toContain('text-pin-food-and-drink');
      expect(pin.classList).not.toContain('text-accent');
    });
  });

  describe('while the base map loads', () => {
    async function startLoading() {
      let resolve!: (layer: BaseMapLayer) => void;
      const pending = new Promise<BaseMapLayer>((done) => (resolve = done));
      const load = vi.fn(() => pending);
      await TestBed.configureTestingModule({
        imports: [PlacesMap],
        providers: [
          provideI18nTesting('en'),
          { provide: BASE_MAP, useValue: load },
        ],
      }).compileComponents();
      const fixture = TestBed.createComponent(PlacesMap);
      fixture.detectChanges();
      expect(load).toHaveBeenCalledWith('light');
      const layer = baseMapLayer();
      return { fixture, layer, load, finish: () => resolve(layer) };
    }

    it('uses one base layer for theme changes during and after loading', async () => {
      const { fixture, layer, load, finish } = await startLoading();
      fixture.componentRef.setInput('colorScheme', 'dark');
      fixture.detectChanges();
      finish();
      await fixture.whenStable();

      expect(load).toHaveBeenCalledTimes(1);
      expect(layer.painted.at(-1)).toBe('dark');
      expect(status(fixture.nativeElement)).not.toBeNull();
      layer.fire('load');
      await fixture.whenStable();
      expect(status(fixture.nativeElement)).toBeNull();

      fixture.componentRef.setInput('colorScheme', 'light');
      await fixture.whenStable();
      expect(layer.painted.at(-1)).toBe('light');
      expect(load).toHaveBeenCalledTimes(1);
    });

    it('ignores a base layer that arrives after the map is destroyed', async () => {
      const { fixture, layer, finish } = await startLoading();
      const add = vi.spyOn(layer, 'addTo');
      fixture.destroy();
      finish();
      await fixture.whenStable();

      expect(add).not.toHaveBeenCalled();
      expect(layer.painted).toEqual([]);
      expect(layer.listens('load')).toBe(false);
    });

    it('stops listening for the first draw when the map is destroyed', async () => {
      const { fixture, layer, finish } = await startLoading();
      finish();
      await fixture.whenStable();
      expect(layer.listens('load')).toBe(true);

      fixture.destroy();

      expect(layer.listens('load')).toBe(false);
    });

    async function renderLoading(language: Language = 'en') {
      const baseMap = baseMapLayer();
      TestBed.overrideProvider(BASE_MAP, { useValue: async () => baseMap });
      const fixture = await render([lookout], language);
      return { fixture, drawn: () => baseMap.fire('load') };
    }

    function status(element: HTMLElement): HTMLElement | null {
      return element.querySelector('[role="status"]');
    }

    it('says the map is loading', async () => {
      const { fixture } = await renderLoading();

      expect(status(fixture.nativeElement)?.textContent?.trim()).toBe(
        'Loading woods, roads and names…',
      );
    });

    it('says it in the language of the page', async () => {
      const { fixture } = await renderLoading('fr');

      expect(status(fixture.nativeElement)?.textContent?.trim()).toBe(
        'Chargement des bois, routes et noms…',
      );
    });

    it('shows the pins already', async () => {
      const { fixture } = await renderLoading();

      expect(pinNames(fixture.nativeElement)).toEqual(['Mont Pinacle lookout']);
    });

    it('stops saying so once the base map is drawn', async () => {
      const { fixture, drawn } = await renderLoading();

      drawn();
      await fixture.whenStable();

      expect(status(fixture.nativeElement)).toBeNull();
    });
  });

  describe('in light or dark', () => {
    async function renderIn(scheme: 'light' | 'dark') {
      const baseMap = baseMapLayer();
      const drawnIn: string[] = [];
      TestBed.overrideProvider(BASE_MAP, {
        useValue: async (start: string) => {
          drawnIn.push(start);
          return baseMap;
        },
      });
      await TestBed.configureTestingModule({
        imports: [PlacesMap],
        providers: [provideI18nTesting('en')],
      }).compileComponents();
      const fixture = TestBed.createComponent(PlacesMap);
      fixture.componentRef.setInput('colorScheme', scheme);
      await fixture.whenStable();
      return { fixture, baseMap, drawnIn };
    }

    it('draws the base map in the colours of the page', async () => {
      const { drawnIn } = await renderIn('dark');

      expect(drawnIn).toEqual(['dark']);
    });

    it('repaints the base map when the page changes theme', async () => {
      const { fixture, baseMap } = await renderIn('light');

      fixture.componentRef.setInput('colorScheme', 'dark');
      await fixture.whenStable();

      expect(baseMap.painted.at(-1)).toBe('dark');
    });
  });

  describe('the region', () => {
    function shape(element: HTMLElement, testId: string): SVGPathElement {
      const path = element.querySelector<SVGPathElement>(
        `.leaflet-overlay-pane [data-testid="${testId}"]`,
      );
      if (!path) throw new Error(`No ${testId} on the map`);
      return path;
    }

    /** The box around a path, in pixels from the map's top left corner. */
    function extent(path: SVGPathElement) {
      const numbers = (path.getAttribute('d') ?? '')
        .match(/-?\d+(\.\d+)?/g)
        ?.map(Number);
      const xs = numbers?.filter((_, index) => index % 2 === 0) ?? [];
      const ys = numbers?.filter((_, index) => index % 2 === 1) ?? [];
      return {
        left: Math.min(...xs),
        right: Math.max(...xs),
        top: Math.min(...ys),
        bottom: Math.max(...ys),
      };
    }

    it('opens on the whole region, as large as the map allows', async () => {
      withBrowser3d();
      const element = (await render()).nativeElement as HTMLElement;

      const { left, right, top, bottom } = extent(
        shape(element, 'region-border'),
      );
      // Under the header, the search bar and the filter chips, which end
      // 188px down.
      const free = { top: 188, width: 800, height: 600 - 188 };
      expect(left).toBeGreaterThanOrEqual(0);
      expect(top).toBeGreaterThanOrEqual(free.top);
      expect(right).toBeLessThanOrEqual(800);
      expect(bottom).toBeLessThanOrEqual(600);
      expect(
        Math.max((right - left) / free.width, (bottom - top) / free.height),
      ).toBeGreaterThanOrEqual(0.85);
    });

    it('fits a narrow phone screen too', async () => {
      withBrowser3d();
      sizeMapTo(360, 760);
      const element = (await render()).nativeElement as HTMLElement;

      const { left, right } = extent(shape(element, 'region-border'));
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(360);
      expect((right - left) / 360).toBeGreaterThanOrEqual(0.85);
    });

    it('draws its border in primary', async () => {
      const element = (await render()).nativeElement as HTMLElement;

      const border = shape(element, 'region-border');
      expect(border.classList).toContain('stroke-primary/60');
      expect(border.getAttribute('fill')).toBe('none');
    });

    it('fades the land outside it', async () => {
      const element = (await render()).nativeElement as HTMLElement;

      const outside = shape(element, 'outside-region');
      expect(outside.classList).toContain('fill-surface/60');
      expect(outside.getAttribute('stroke')).toBe('none');
      // The world with the region cut out: two rings, filled by winding.
      expect(outside.getAttribute('d')?.match(/M/g)).toHaveLength(2);
      expect(outside.getAttribute('fill-rule')).toBe('nonzero');
    });

    function shapes(element: HTMLElement, testId: string): SVGPathElement[] {
      return [
        ...element.querySelectorAll<SVGPathElement>(
          `.leaflet-overlay-pane [data-testid="${testId}"]`,
        ),
      ];
    }

    it('draws no fade and no border while it does not know which areas are unlocked', async () => {
      const element = (await render([], 'en', null)).nativeElement;

      expect(shapes(element, 'outside-region')).toEqual([]);
      expect(shapes(element, 'region-border')).toEqual([]);
    });

    it('fades all the land when no area is unlocked', async () => {
      const element = (await render([], 'en', [])).nativeElement;

      expect(
        shape(element, 'outside-region').getAttribute('d')?.match(/M/g),
      ).toHaveLength(1);
      expect(shapes(element, 'region-border')).toEqual([]);
    });

    it('replaces borders and shading without accumulating SVGs or moving the map', async () => {
      const fixture = await render([lookout], 'en', [bromeMissisquoi]);
      const element = fixture.nativeElement as HTMLElement;
      zoomButton(element, 'Zoom in').click();
      await fixture.whenStable();
      const view = () => ({
        pin: onScreen(element, pinNamed(element, lookout.title)),
        zoom: Math.max(...tileZooms(element)),
      });
      const chosenView = view();
      const moved = vi.fn();
      fixture.componentInstance.viewChange.subscribe(moved);

      expect(shapes(element, 'region-border')).toHaveLength(1);
      for (const [outlines, borders, fades] of [
        [[], 0, 1],
        [null, 0, 0],
        [[bromeMissisquoi], 1, 1],
        [null, 0, 0],
      ] as const) {
        fixture.componentRef.setInput('unlockedBorders', outlines);
        await fixture.whenStable();
        expect(shapes(element, 'region-border')).toHaveLength(borders);
        expect(shapes(element, 'outside-region')).toHaveLength(fades);
        expect(view()).toEqual(chosenView);
      }
      expect(
        element.querySelectorAll('.leaflet-overlay-pane svg'),
      ).toHaveLength(1);
      expect(moved).not.toHaveBeenCalled();
    });

    it('draws each unlocked area with its own line, and cuts every part of them out of the fade', async () => {
      const memphremagog: AreaOutline = {
        name: 'Memphrémagog',
        polygons: [
          [
            [
              [-72.4, 45.0],
              [-72.0, 45.0],
              [-72.0, 45.3],
              [-72.4, 45.3],
              [-72.4, 45.0],
            ],
          ],
          [
            [
              [-72.3, 45.1],
              [-72.25, 45.1],
              [-72.25, 45.15],
              [-72.3, 45.1],
            ],
          ],
        ],
      };

      const element = (await render([], 'en', [bromeMissisquoi, memphremagog]))
        .nativeElement;

      expect(shapes(element, 'region-border')).toHaveLength(2);
      // The world, then the three rings of the two areas.
      expect(
        shape(element, 'outside-region').getAttribute('d')?.match(/M/g),
      ).toHaveLength(4);
    });

    describe('which land the fade covers', () => {
      /** How many times the fade's rings wind round a point: 0 is clear. */
      function windingAt(
        rings: readonly (readonly LatLngTuple[])[],
        [latitude, longitude]: readonly [number, number],
      ): number {
        let winding = 0;
        for (const ring of rings) {
          for (let i = 0; i < ring.length; i++) {
            const [ay, ax] = ring[i];
            const [by, bx] = ring[(i + 1) % ring.length];
            const side =
              (bx - ax) * (latitude - ay) - (longitude - ax) * (by - ay);
            if (ay <= latitude && by > latitude && side > 0) winding++;
            if (ay > latitude && by <= latitude && side < 0) winding--;
          }
        }
        return winding;
      }
      const square = (west: number, south: number, side: number) => [
        [west, south],
        [west + side, south],
        [west + side, south + side],
        [west, south + side],
        [west, south],
      ];
      // A host with a hole, as Maria-Chapdelaine around part of
      // Lac-Saint-Jean-Est; the hole drawn the same way round as the host.
      const host: AreaOutline = {
        name: 'Hôte',
        polygons: [[square(0, 0, 3), square(1, 1, 1)]],
      };
      const enclave: AreaOutline = {
        name: 'Enclave',
        polygons: [[square(1, 1, 1)]],
      };

      it('leaves an unlocked area clear, and fades the land around it', () => {
        const rings = fadeRingsOf([host]);

        expect(windingAt(rings, [0.5, 0.5])).toBe(0);
        expect(windingAt(rings, [10, 10])).not.toBe(0);
      });

      it('fades a locked enclave in a hole of an unlocked area', () => {
        expect(windingAt(fadeRingsOf([host]), [1.5, 1.5])).not.toBe(0);
      });

      it('leaves an unlocked enclave clear, in a hole of an unlocked area', () => {
        const rings = fadeRingsOf([host, enclave]);

        expect(windingAt(rings, [1.5, 1.5])).toBe(0);
        expect(windingAt(rings, [0.5, 0.5])).toBe(0);
      });
    });

    it('reads each point as longitude, then latitude', async () => {
      // Three times taller than wide, on the globe.
      const tall: AreaOutline = {
        name: 'Tall',
        polygons: [
          [
            [
              [-72.6, 45.0],
              [-72.5, 45.0],
              [-72.5, 45.3],
              [-72.6, 45.3],
              [-72.6, 45.0],
            ],
          ],
        ],
      };

      const element = (await render([], 'en', [tall])).nativeElement;

      const { left, right, top, bottom } = extent(
        shape(element, 'region-border'),
      );
      expect(bottom - top).toBeGreaterThan(right - left);
    });

    it('lets taps through to the map and its pins', async () => {
      const element = (await render()).nativeElement as HTMLElement;

      for (const testId of ['region-border', 'outside-region']) {
        expect(shape(element, testId).classList).not.toContain(
          'leaflet-interactive',
        );
      }
    });
  });

  describe('grouping pins that are too close', () => {
    // A few hundred metres apart in Knowlton: 11 px apart at the region zoom.
    const museum: PlacePin = {
      id: 'museum',
      latitude: 45.2194,
      longitude: -72.5084,
      title: 'Brome County Historical Museum',
    };

    function groups(element: HTMLElement): HTMLElement[] {
      return [
        ...element.querySelectorAll<HTMLElement>(
          '.leaflet-marker-pane [role="button"][aria-label]',
        ),
      ];
    }

    function groupNamed(element: HTMLElement, name: string): HTMLElement {
      const group = groups(element).find(
        (candidate) => candidate.getAttribute('aria-label') === name,
      );
      if (!group) throw new Error(`No group named ${name}`);
      return group;
    }

    function stackList(element: HTMLElement): HTMLElement | null {
      return element.querySelector('[role="dialog"][aria-labelledby]');
    }

    const knowltonGroup =
      '2 places: Douglass Beach, Brome County Historical Museum';

    it('shows them as one group with their count instead of their pins', async () => {
      const element = (await render([lookout, beach, museum]))
        .nativeElement as HTMLElement;

      const group = groupNamed(element, knowltonGroup);
      expect(group.textContent?.trim()).toBe('2');
      expect(group.tabIndex).toBe(0);
      expect(pinNames(element)).toEqual(['Mont Pinacle lookout', '2']);
    });

    it('draws a group as a round badge in the primary colour', async () => {
      const element = (await render([beach, museum]))
        .nativeElement as HTMLElement;

      const badge = groupNamed(element, knowltonGroup)
        .firstElementChild as HTMLElement;
      expect(badge.classList).toContain('rounded-full');
      expect(badge.classList).toContain('bg-primary');
      expect(badge.classList).toContain('text-on-primary');
    });

    it('names a group in the language of the page', async () => {
      const element = (await render([beach, museum], 'fr'))
        .nativeElement as HTMLElement;

      groupNamed(
        element,
        '2 lieux : Douglass Beach, Brome County Historical Museum',
      );
    });

    it('zooms in just enough for its places to get their own pins when a group is clicked', async () => {
      const fixture = await render([beach, museum]);
      const element = fixture.nativeElement as HTMLElement;
      const before = Math.max(...tileZooms(element));

      groupNamed(element, knowltonGroup).click();
      await fixture.whenStable();

      expect(tileZooms(element)).toContain(before + 2);
      expect(tileZooms(element)).not.toContain(before + 3);
      expect(pinNames(element)).toEqual([
        'Douglass Beach',
        'Brome County Historical Museum',
      ]);
    });

    it('never zooms in so far that places of the group leave the map', async () => {
      // Cowansville on a phone: Davignon Park and Freeport covered bridge need
      // three zoom steps to part, Balthazar and Lac Bromont fit only two.
      sizeMapTo(412, 780);
      const town = [
        {
          id: 'davignon',
          latitude: 45.2075,
          longitude: -72.7385,
          title: 'Davignon Park',
        },
        {
          id: 'freeport',
          latitude: 45.2184,
          longitude: -72.7672,
          title: 'Freeport covered bridge',
        },
        {
          id: 'balthazar',
          latitude: 45.2804,
          longitude: -72.8353,
          title: 'Balthazar covered bridge',
        },
        {
          id: 'bromont',
          latitude: 45.2698,
          longitude: -72.6713,
          title: 'Lac Bromont beach',
        },
      ];
      const fixture = await render(town);
      const element = fixture.nativeElement as HTMLElement;
      const before = Math.max(...tileZooms(element));

      groupNamed(
        element,
        '4 places: Davignon Park, Freeport covered bridge, Balthazar covered bridge, Lac Bromont beach',
      ).click();
      await fixture.whenStable();

      expect(Math.max(...tileZooms(element))).toBe(before + 2);
      expect(pinNames(element)).toEqual([
        '2',
        'Balthazar covered bridge',
        'Lac Bromont beach',
      ]);
      groupNamed(element, '2 places: Davignon Park, Freeport covered bridge');
    });

    it.each(['Enter', ' '])(
      'opens a group when %j is pressed on it',
      async (key) => {
        const fixture = await render([beach, museum]);
        const element = fixture.nativeElement as HTMLElement;

        groupNamed(element, knowltonGroup).dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true }),
        );
        await fixture.whenStable();

        expect(pinNames(element)).toEqual([
          'Douglass Beach',
          'Brome County Historical Museum',
        ]);
      },
    );

    it('moves focus to the first place of a group opened with the keyboard', async () => {
      const fixture = await render([beach, museum]);
      const element = fixture.nativeElement as HTMLElement;
      document.body.append(element);

      groupNamed(element, knowltonGroup).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
      await fixture.whenStable();

      expect(document.activeElement).toBe(pinNamed(element, 'Douglass Beach'));
      element.remove();
    });

    it('brings the places back together when zooming out', async () => {
      const fixture = await render([beach, museum]);
      const element = fixture.nativeElement as HTMLElement;
      groupNamed(element, knowltonGroup).click();
      await fixture.whenStable();

      zoomButton(element, 'Zoom out').click();
      zoomButton(element, 'Zoom out').click();
      await fixture.whenStable();

      groupNamed(element, knowltonGroup);
    });

    it('keeps the selected place on its own pin', async () => {
      const fixture = await render([beach, museum]);
      const element = fixture.nativeElement as HTMLElement;

      fixture.componentRef.setInput('selectedId', 'beach');
      await fixture.whenStable();

      expect(groups(element)).toEqual([]);
      expect(pinNamed(element, 'Douglass Beach').classList).toContain(
        'text-accent',
      );
      pinNamed(element, 'Brome County Historical Museum');
    });

    it('regroups the place once it is no longer selected', async () => {
      const fixture = await render([beach, museum]);
      fixture.componentRef.setInput('selectedId', 'beach');
      await fixture.whenStable();

      fixture.componentRef.setInput('selectedId', null);
      await fixture.whenStable();

      groupNamed(fixture.nativeElement, knowltonGroup);
    });

    describe('places that share a spot', () => {
      // Two places in one building: no zoom can pull them apart.
      const shop: PlacePin = { ...beach, id: 'shop', title: 'Village shop' };
      const shared = '2 places: Douglass Beach, Village shop';

      it('lists them when their group is clicked, without zooming', async () => {
        const fixture = await render([beach, shop]);
        const element = fixture.nativeElement as HTMLElement;
        const before = tileZooms(element);

        groupNamed(element, shared).click();
        await fixture.whenStable();

        const list = stackList(element);
        expect(list?.textContent).toContain('2 places at this spot');
        expect(
          [...(list?.querySelectorAll('li button') ?? [])].map((button) =>
            button.textContent?.trim(),
          ),
        ).toEqual(['Douglass Beach', 'Village shop']);
        expect(tileZooms(element)).toEqual(before);
      });

      it('also lists places still too close at the closest zoom', async () => {
        const nextDoor: PlacePin = {
          ...shop,
          longitude: beach.longitude + 0.000001,
        };
        const fixture = await render([beach, nextDoor]);
        const element = fixture.nativeElement as HTMLElement;

        groupNamed(element, shared).click();
        await fixture.whenStable();

        expect(stackList(element)).not.toBeNull();
      });

      it('tells which place was picked from the list, and closes it', async () => {
        const fixture = await render([beach, shop]);
        const element = fixture.nativeElement as HTMLElement;
        const picked: string[] = [];
        fixture.componentInstance.pinSelected.subscribe((id) =>
          picked.push(id),
        );
        groupNamed(element, shared).click();
        await fixture.whenStable();

        [
          ...(stackList(element)?.querySelectorAll<HTMLElement>('li button') ??
            []),
        ]
          .find((button) => button.textContent?.trim() === 'Village shop')
          ?.click();
        await fixture.whenStable();

        expect(picked).toEqual(['shop']);
        expect(stackList(element)).toBeNull();
      });

      it('closes the list with its close button', async () => {
        const fixture = await render([beach, shop]);
        const element = fixture.nativeElement as HTMLElement;
        groupNamed(element, shared).click();
        await fixture.whenStable();

        stackList(element)
          ?.querySelector<HTMLElement>('button[aria-label="Close the list"]')
          ?.click();
        await fixture.whenStable();

        expect(stackList(element)).toBeNull();
      });

      it('speaks the language of the page', async () => {
        const fixture = await render([beach, shop], 'fr');
        const element = fixture.nativeElement as HTMLElement;

        groupNamed(element, '2 lieux : Douglass Beach, Village shop').click();
        await fixture.whenStable();

        expect(stackList(element)?.textContent).toContain(
          '2 lieux à cet endroit',
        );
        expect(
          stackList(element)?.querySelector(
            'button[aria-label="Fermer la liste"]',
          ),
        ).not.toBeNull();
      });
    });
  });

  describe('showing details of the selected place', () => {
    afterEach(() => vi.restoreAllMocks());

    function onScreensThatAreWide(wide: boolean) {
      vi.spyOn(window, 'matchMedia').mockImplementation(
        (query) =>
          ({
            matches: wide,
            media: query,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          }) as unknown as MediaQueryList,
      );
    }

    async function renderWithDetails() {
      await TestBed.configureTestingModule({
        imports: [MapWithDetails],
        providers: [provideI18nTesting('en'), baseMapStandIn],
      }).compileComponents();
      const fixture = TestBed.createComponent(MapWithDetails);
      await fixture.whenStable();
      return fixture;
    }

    /**
     * The box that holds the details, or a stack's list, over the map: two
     * levels up from what the page projects.
     */
    function popupOf(element: HTMLElement): HTMLElement {
      const box = element.querySelector('#details')?.parentElement
        ?.parentElement as HTMLElement | null | undefined;
      if (!box) throw new Error('No details');
      return box;
    }

    /** Where the popup's anchor is, in pixels from the map's top left. */
    function popupSpot(element: HTMLElement) {
      const popup = popupOf(element);
      return {
        x: parseFloat(popup.style.left),
        y: parseFloat(popup.style.top),
      };
    }

    /** Pans the map one step to the left, as the arrow key does. */
    function panLeft(element: HTMLElement) {
      const container = mapPane(element);
      container.dispatchEvent(new FocusEvent('focus'));
      // Leaflet reads the key's old code, which jsdom leaves at 0.
      const press = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        bubbles: true,
      });
      Object.defineProperty(press, 'keyCode', { value: 37 });
      container.dispatchEvent(press);
    }

    it('keeps them off the map on narrow screens, for a bottom sheet', async () => {
      onScreensThatAreWide(false);
      const fixture = await renderWithDetails();

      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('#details')).not.toBeNull();
      // Laid out by the page, not placed on the map.
      expect(popupSpot(element)).toEqual({ x: NaN, y: NaN });
    });

    it('pins them to the selected place on wide screens', async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();

      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(popupSpot(element)).toEqual(
        onScreen(element, pinNamed(element, 'Holder')),
      );
    });

    // Leaflet's panes stack inside the map, under whatever floats over it:
    // the page can only lift the details over its search bar and chips if
    // they are outside them.
    it("keeps them out of the map's panes on wide screens", async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();

      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('.leaflet-container #details')).toBeNull();
    });

    it('does not report a view during animated pan teardown', async () => {
      const fixture = await render();
      const emit = vi.spyOn(fixture.componentInstance.viewChange, 'emit');
      const warn = vi.spyOn(console, 'warn');
      const pan = vi.spyOn(LeafletMap.prototype, 'panBy');
      panLeft(fixture.nativeElement);
      expect(pan).toHaveBeenCalledOnce();
      fixture.destroy();

      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('NG0953'));
      expect(emit).not.toHaveBeenCalled();
    });

    it('keeps them on the selected place as the map pans', async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();
      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const before = popupSpot(element);

      panLeft(element);
      // Leaflet eases the step in.
      await vi.waitFor(() => expect(popupSpot(element)).not.toEqual(before));
      await fixture.whenStable();

      expect(popupSpot(element)).toEqual(
        onScreen(element, pinNamed(element, 'Holder')),
      );
    });

    it('keeps them on the selected place as the map zooms', async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();
      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const before = popupSpot(element);

      zoomButton(element, 'Zoom in').click();
      await fixture.whenStable();

      expect(popupSpot(element)).not.toEqual(before);
      expect(popupSpot(element)).toEqual(
        onScreen(element, pinNamed(element, 'Holder')),
      );
    });

    it('does not count a click in them as a click on the map', async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();
      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();
      const map = fixture.debugElement.query(
        (node) => node.componentInstance instanceof PlacesMap,
      ).componentInstance as PlacesMap;
      let clicked = 0;
      map.mapClicked.subscribe(() => clicked++);

      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLElement>('#details')
        ?.click();

      expect(clicked).toBe(0);
    });

    it('glides them to where the place will be while the map eases a zoom', async () => {
      withBrowser3d();
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();
      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();
      const element = fixture.nativeElement as HTMLElement;
      const popup = popupOf(element);
      const before = popupSpot(element);

      zoomButton(element, 'Zoom in').click();
      await vi.waitFor(() => expect(popup.dataset['zooming']).toBeDefined());
      const gliding = popupSpot(element);
      await vi.waitFor(() => expect(popup.dataset['zooming']).toBeUndefined());

      expect(gliding).not.toEqual(before);
      expect(popupSpot(element)).toEqual(gliding);
    });

    it('keeps the popup on a pin edited in place in a new array', async () => {
      onScreensThatAreWide(true);
      const place = { ...holder };
      const fixture = await renderWithDetails();
      fixture.componentInstance.pins.set([place]);
      fixture.componentInstance.selectedId.set(place.id);
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      const before = popupSpot(element);
      place.latitude += 0.1;
      fixture.componentInstance.pins.set([place]);
      await fixture.whenStable();

      expect(popupSpot(element)).not.toEqual(before);
      expect(popupSpot(element)).toEqual(
        onScreen(element, pinNamed(element, place.title)),
      );
    });

    it('recentres on a different place at the same coordinates with the same phone sheet', async () => {
      onScreensThatAreWide(false);
      const fixture = await render([
        holder,
        { ...holder, id: other.id, title: other.title },
      ]);
      const pan = vi.spyOn(LeafletMap.prototype, 'panBy').mockReturnThis();
      fixture.componentRef.setInput('selectedId', holder.id);
      fixture.componentRef.setInput('cardArea', {
        top: 400,
        left: 0,
        right: 800,
        bottom: 600,
      });
      await fixture.whenStable();
      pan.mockClear();

      fixture.componentRef.setInput('selectedId', other.id);
      await fixture.whenStable();

      expect(pan).toHaveBeenCalledTimes(1);
    });

    it('waits for a new desktop measurement when a card area predates the map', async () => {
      onScreensThatAreWide(true);
      await TestBed.configureTestingModule({
        imports: [PlacesMap],
        providers: [provideI18nTesting('en'), baseMapStandIn],
      }).compileComponents();
      const fixture = TestBed.createComponent(PlacesMap);
      const pan = vi.spyOn(LeafletMap.prototype, 'panBy').mockReturnThis();
      const card = { top: 0, left: 0, right: 200, bottom: 300 };
      fixture.componentRef.setInput('pins', [holder]);
      fixture.componentRef.setInput('selectedId', holder.id);
      fixture.componentRef.setInput('cardArea', card);
      await fixture.whenStable();
      expect(pan).not.toHaveBeenCalled();

      fixture.componentRef.setInput('cardArea', { ...card });
      await fixture.whenStable();
      expect(pan).toHaveBeenCalledTimes(1);
    });

    it('ignores a late desktop card measurement when there is no selected pin', async () => {
      onScreensThatAreWide(true);
      const fixture = await render([holder]);
      fixture.componentRef.setInput('selectedId', holder.id);
      await fixture.whenStable();
      const pan = vi.spyOn(LeafletMap.prototype, 'panBy');
      fixture.componentRef.setInput('selectedId', null);
      await fixture.whenStable();
      fixture.componentRef.setInput('cardArea', {
        top: 0,
        left: 0,
        right: 200,
        bottom: 300,
      });
      await fixture.whenStable();

      expect(pan).not.toHaveBeenCalled();
    });

    it('moves them to the next place picked', async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();
      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();

      fixture.componentInstance.selectedId.set('other');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(popupSpot(element)).toEqual(
        onScreen(element, pinNamed(element, 'Other')),
      );
    });

    it('takes them off the map when nothing is selected', async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();
      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();

      fixture.componentInstance.selectedId.set(null);
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('#details')).not.toBeNull();
      // Laid out by the page, not placed on the map.
      expect(popupSpot(element)).toEqual({ x: NaN, y: NaN });
    });
  });

  describe('areas around the region', () => {
    const rouville: AreaLabel = {
      name: 'Rouville',
      kind: 'comingSoon',
      latitude: 45.43,
      longitude: -73.1,
    };

    async function renderWithAreas(areas: AreaLabel[], pins: PlacePin[] = []) {
      const fixture = await render(pins);
      fixture.componentRef.setInput('areas', areas);
      await fixture.whenStable();
      return fixture;
    }

    /** The text of each area label, when the map has no pins. */
    function labelTexts(element: HTMLElement): string[] {
      return [
        ...element.querySelectorAll(
          '.leaflet-marker-pane .leaflet-marker-icon',
        ),
      ].map((label) => label.textContent?.trim() ?? '');
    }

    function areaLabel(
      element: HTMLElement,
      text: string,
    ): HTMLElement | undefined {
      return [
        ...element.querySelectorAll<HTMLElement>(
          '.leaflet-marker-pane .leaflet-marker-icon',
        ),
      ].find((marker) => marker.textContent?.trim() === text);
    }

    it('refreshes nearby labels before reporting a pan and keeps the same group', async () => {
      const north = {
        ...rouville,
        name: 'Kativik',
        latitude: 58.1,
        longitude: -68.4,
      };
      const fixture = await renderWithAreas(
        [rouville, north],
        [beach, { ...beach, id: 'shop', title: 'Shop' }],
      );
      const element = fixture.nativeElement as HTMLElement;
      const group = () =>
        element.querySelector('.leaflet-marker-pane [role="button"]');
      const original = group();
      expect(original).not.toBeNull();
      const atMoveEnd: string[][] = [];
      fixture.componentInstance.viewChange.subscribe(() => {
        atMoveEnd.push(
          labelTexts(element).filter((text) => text.includes(' · ')),
        );
      });

      fixture.componentRef.setInput('position', {
        latitude: north.latitude,
        longitude: north.longitude,
      });
      await fixture.whenStable();

      expect(atMoveEnd).toEqual([['Kativik · Coming soon to Détour']]);
      expect(group()).toBe(original);
    });

    it('shows only the labels near where the map looks, and those it reaches once it stops moving', async () => {
      const kativik: AreaLabel = {
        name: 'Administration régionale Kativik',
        kind: 'noPlacesYet',
        latitude: 58.1,
        longitude: -68.4,
      };
      const fixture = await renderWithAreas([rouville, kativik]);
      const element = fixture.nativeElement as HTMLElement;

      expect(labelTexts(element)).toEqual(['Rouville · Coming soon to Détour']);

      fixture.componentRef.setInput('position', {
        latitude: 58.1,
        longitude: -68.4,
      });
      await fixture.whenStable();

      expect(labelTexts(element)).toEqual([
        'Administration régionale Kativik · No places here yet',
      ]);
    });

    /** Where a marker's point is on the map, in pixels. */
    function spot(marker: HTMLElement | undefined) {
      return (
        marker && {
          x: parseFloat(marker.style.left),
          y: parseFloat(marker.style.top),
        }
      );
    }

    it("shows an area's name then its message on the map, centred on the point given for its area", async () => {
      const element = (await renderWithAreas([rouville], [lookout]))
        .nativeElement as HTMLElement;

      // As far from the lookout's pin as Rouville's point is from the lookout.
      const zoom = Math.max(...tileZooms(element));
      const project = ({ latitude, longitude }: AreaLabel | PlacePin) =>
        CRS.EPSG3857.latLngToPoint(latLng(latitude, longitude), zoom).round();
      const offset = project(rouville).subtract(project(lookout));
      const pin = spot(pinNamed(element, 'Mont Pinacle lookout'));
      expect(
        spot(areaLabel(element, 'Rouville · Coming soon to Détour')),
      ).toEqual({ x: (pin?.x ?? 0) + offset.x, y: (pin?.y ?? 0) + offset.y });
    });

    it("says Coming soon to Détour or No places here yet after each area's name, by its kind", async () => {
      // Near enough to the region to be in view.
      const montreal: AreaLabel = {
        name: 'Montréal',
        kind: 'noPlacesYet',
        latitude: 45.4,
        longitude: -73.6,
      };
      const element = (await renderWithAreas([rouville, montreal]))
        .nativeElement as HTMLElement;

      expect(labelTexts(element)).toEqual([
        'Rouville · Coming soon to Détour',
        'Montréal · No places here yet',
      ]);
    });

    it('hides an area label that would cover a place or a group, and shows it again once zooming in makes room', async () => {
      // jsdom lays nothing out: every label measures 100 × 20 px.
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(
        100,
      );
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(
        20,
      );
      // With the beach, one group in Knowlton at the region zoom.
      const museum: PlacePin = {
        id: 'museum',
        latitude: 45.2194,
        longitude: -72.5084,
        title: 'Brome County Historical Museum',
      };
      // 60 px east of that group at the region zoom, 120 px one zoom in:
      // half the label and half the group's tap area take 72 px.
      const memphremagog: AreaLabel = {
        name: 'Memphrémagog',
        kind: 'comingSoon',
        latitude: 45.223,
        longitude: -72.4338,
      };
      const text = 'Memphrémagog · Coming soon to Détour';
      const fixture = await renderWithAreas([memphremagog], [beach, museum]);
      const element = fixture.nativeElement as HTMLElement;
      expect(areaLabel(element, text)).toBeUndefined();

      zoomButton(element, 'Zoom in').click();
      await fixture.whenStable();

      expect(areaLabel(element, text)).toBeDefined();
    });

    it('changes the area messages to the new language when it changes, keeping the names as written and the map where it is', async () => {
      const memphremagog: AreaLabel = {
        name: 'Memphrémagog',
        kind: 'comingSoon',
        latitude: 45.15,
        longitude: -72.25,
      };
      const coaticook: AreaLabel = {
        name: 'Coaticook',
        kind: 'noPlacesYet',
        latitude: 45.1,
        longitude: -71.75,
      };
      const fixture = await renderWithAreas([memphremagog, coaticook]);
      const element = fixture.nativeElement as HTMLElement;
      const mapPosition = () => {
        const pane = element.querySelector<HTMLElement>('.leaflet-map-pane');
        return [pane?.style.left, pane?.style.top, pane?.style.transform];
      };
      const zooms = tileZooms(element);
      const position = mapPosition();

      TestBed.inject(TranslocoService).setActiveLang('fr');
      await fixture.whenStable();

      expect(labelTexts(element)).toEqual([
        'Memphrémagog · Bientôt sur Détour',
        'Coaticook · Pas encore de lieux ici',
      ]);
      expect(tileZooms(element)).toEqual(zooms);
      expect(mapPosition()).toEqual(position);
    });

    it('treats a click on an area label as a click on the map, with nothing to open', async () => {
      const fixture = await renderWithAreas([rouville], [lookout]);
      let clicked = 0;
      const picked: string[] = [];
      fixture.componentInstance.mapClicked.subscribe(() => clicked++);
      fixture.componentInstance.pinSelected.subscribe((id) => picked.push(id));

      areaLabel(
        fixture.nativeElement,
        'Rouville · Coming soon to Détour',
      )?.click();

      expect(clicked).toBe(1);
      expect(picked).toEqual([]);
    });

    it('keeps area labels out of the keyboard and out of what screen readers read', async () => {
      const element = (await renderWithAreas([rouville]))
        .nativeElement as HTMLElement;

      const label = areaLabel(element, 'Rouville · Coming soon to Détour');
      expect(label?.hasAttribute('tabindex')).toBe(false);
      expect(label?.hasAttribute('role')).toBe(false);
      expect(label?.getAttribute('aria-hidden')).toBe('true');
    });
  });

  describe('your position', () => {
    it.each([
      ['en', 'My position', 'Zoom in'],
      ['fr', 'Ma position', 'Zoom avant'],
    ] as const)(
      'offers a round, thumb-sized my position button with the zoom buttons, named in the language of the page (%s)',
      async (language, name, zoomIn) => {
        const element = (await render([], language))
          .nativeElement as HTMLElement;

        const button = zoomButton(element, name);
        expect(button.classList).toContain('rounded-full');
        expect(button.classList).toContain('size-11');
        expect(button.parentElement).toBe(
          zoomButton(element, zoomIn).parentElement,
        );
      },
    );

    it("asks for the visitor's position when the my position button is tapped", async () => {
      const fixture = await render();
      let asked = 0;
      fixture.componentInstance.positionAsked.subscribe(() => asked++);

      zoomButton(fixture.nativeElement, 'My position').click();

      expect(asked).toBe(1);
    });

    const sutton = { latitude: 45.1053, longitude: -72.615 };

    function dots(element: HTMLElement): HTMLElement[] {
      return [
        ...element.querySelectorAll<HTMLElement>(
          '[data-testid="visitor-position"]',
        ),
      ];
    }

    it('centres on a position supplied before the map opens and follows the next request', async () => {
      await TestBed.configureTestingModule({
        imports: [PlacesMap],
        providers: [provideI18nTesting('en'), baseMapStandIn],
      }).compileComponents();
      const fixture = TestBed.createComponent(PlacesMap);
      const views: MapView[] = [];
      fixture.componentInstance.viewChange.subscribe((view) =>
        views.push(view),
      );
      fixture.componentRef.setInput('position', sutton);
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      const [dot] = dots(element);
      // Leaflet rounds a short pan to whole pixels at the opening zoom.
      expect(views.at(-1)?.latitude).toBeCloseTo(sutton.latitude, 2);
      expect(views.at(-1)?.longitude).toBeCloseTo(sutton.longitude, 2);
      expect(onScreen(element, dot)).toEqual({ x: 400, y: 300 });

      const zoom = views.at(-1)?.zoom;
      const montreal = { latitude: 45.5, longitude: -73.6 };
      fixture.componentRef.setInput('position', montreal);
      await fixture.whenStable();

      expect(views.at(-1)?.latitude).toBeCloseTo(montreal.latitude, 2);
      expect(views.at(-1)?.longitude).toBeCloseTo(montreal.longitude, 2);
      expect(views.at(-1)?.zoom).toBe(zoom);
      expect(dots(element)[0]).toBe(dot);
      expect(onScreen(element, dot)).toEqual({ x: 400, y: 300 });
    });

    it('shows a dot where the visitor is and centres the map on it, keeping the zoom', async () => {
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;
      const zoom = Math.max(...tileZooms(element));

      fixture.componentRef.setInput('position', sutton);
      await fixture.whenStable();

      expect(dots(element)).toHaveLength(1);
      const { x, y } = onScreen(element, dots(element)[0]);
      expect(x).toBeCloseTo(400, 0);
      expect(y).toBeCloseTo(300, 0);
      expect(Math.max(...tileZooms(element))).toBe(zoom);
    });

    it("rings the dot in on-map, as surface-raised at night is the night land's colour", async () => {
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;

      fixture.componentRef.setInput('position', sutton);
      await fixture.whenStable();

      const [dot] = dots(element);
      expect(dot.classList).toContain('ring-on-map');
      expect(dot.classList).not.toContain('ring-surface-raised');
    });

    it("draws the dot under the pins and groups, where it can't be tapped or reached with the keyboard", async () => {
      const fixture = await render([lookout]);
      const element = fixture.nativeElement as HTMLElement;

      fixture.componentRef.setInput('position', {
        latitude: lookout.latitude,
        longitude: lookout.longitude,
      });
      await fixture.whenStable();

      const [dot] = dots(element);
      const pane = dot.closest<HTMLElement>('.leaflet-pane');
      expect(pane?.classList).not.toContain('leaflet-marker-pane');
      // Over the region's shading (the overlay pane, 400), under the pins (600).
      expect(Number(pane?.style.zIndex)).toBeGreaterThan(400);
      expect(Number(pane?.style.zIndex)).toBeLessThan(600);
      expect(dot.classList).not.toContain('leaflet-interactive');
      expect(dot.hasAttribute('tabindex')).toBe(false);
      expect(pinNames(element)).toEqual(['Mont Pinacle lookout']);
    });

    it('moves the dot and the map to where the visitor is now on the next tap, keeping a single dot', async () => {
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;
      fixture.componentRef.setInput('position', sutton);
      await fixture.whenStable();

      fixture.componentRef.setInput('position', {
        latitude: 45.218,
        longitude: -72.511,
      });
      await fixture.whenStable();

      expect(dots(element)).toHaveLength(1);
      const { x, y } = onScreen(element, dots(element)[0]);
      expect(x).toBeCloseTo(400, 0);
      expect(y).toBeCloseTo(300, 0);
    });

    it.each([
      ['en', 'My position', 'Finding your position'],
      ['fr', 'Ma position', 'Recherche de votre position'],
    ] as const)(
      "pulses the button's icon and tells screen readers it is finding your position while it searches (%s)",
      async (language, name, finding) => {
        const fixture = await render([], language);
        const element = fixture.nativeElement as HTMLElement;
        const icon = () => zoomButton(element, name).querySelector('svg');
        const statuses = () =>
          [...element.querySelectorAll('[role="status"]')].map((status) =>
            status.textContent?.trim(),
          );

        fixture.componentRef.setInput('locating', true);
        await fixture.whenStable();
        expect(icon()?.classList).toContain('motion-safe:animate-pulse');
        expect(statuses()).toContain(finding);

        fixture.componentRef.setInput('locating', false);
        await fixture.whenStable();
        expect(icon()?.classList).not.toContain('motion-safe:animate-pulse');
        expect(statuses()).not.toContain(finding);
      },
    );

    it('ignores more taps on the my position button while it searches', async () => {
      const fixture = await render();
      let asked = 0;
      fixture.componentInstance.positionAsked.subscribe(() => asked++);
      fixture.componentRef.setInput('locating', true);
      await fixture.whenStable();

      const button = zoomButton(fixture.nativeElement, 'My position');
      button.click();
      button.click();
      button.click();

      expect(asked).toBe(0);
    });
  });

  describe('the view follows the unlocked areas (docs/unlocking-areas.md, rule 5)', () => {
    // Test data only: a box east of Brome-Missisquoi standing for Memphrémagog.
    const memphremagog: AreaOutline = {
      name: 'Memphrémagog',
      polygons: [
        [
          [
            [-72.45, 45.0],
            [-72.0, 45.0],
            [-72.0, 45.4],
            [-72.45, 45.4],
            [-72.45, 45.0],
          ],
        ],
      ],
    };

    function borders(element: HTMLElement) {
      return [
        ...element.querySelectorAll<SVGPathElement>(
          '.leaflet-overlay-pane [data-testid="region-border"]',
        ),
      ].flatMap((path) => {
        const numbers =
          (path.getAttribute('d') ?? '').match(/-?\d+(\.\d+)?/g)?.map(Number) ??
          [];
        return numbers.flatMap((value, index) =>
          index % 2 === 0 ? [{ x: value, y: numbers[index + 1] }] : [],
        );
      });
    }

    it('opens on all the unlocked areas together', async () => {
      withBrowser3d();
      const element = (await render([], 'en', [bromeMissisquoi, memphremagog]))
        .nativeElement as HTMLElement;

      const points = borders(element);
      expect(Math.min(...points.map(({ x }) => x))).toBeGreaterThanOrEqual(0);
      expect(Math.max(...points.map(({ x }) => x))).toBeLessThanOrEqual(800);
      expect(Math.min(...points.map(({ y }) => y))).toBeGreaterThanOrEqual(188);
      expect(Math.max(...points.map(({ y }) => y))).toBeLessThanOrEqual(600);
    });

    it('can be zoomed out far past them, as anywhere else', async () => {
      const fit = vi.spyOn(LeafletMap.prototype, 'fitBounds');
      const fixture = await render();
      const leafletMap = fit.mock.contexts[0] as LeafletMap;
      const opening = leafletMap?.getZoom() ?? 0;

      for (let step = 0; step < 6; step++) {
        zoomButton(fixture.nativeElement, 'Zoom out').click();
        await fixture.whenStable();
      }

      expect(leafletMap?.getZoom()).toBeLessThanOrEqual(opening - 5);
    });

    it('can be dragged far from them, as anywhere else', async () => {
      const fit = vi.spyOn(LeafletMap.prototype, 'fitBounds');
      const fixture = await render();
      const leafletMap = fit.mock.contexts[0] as LeafletMap;

      leafletMap?.panTo([45.1, -80], { animate: false });
      await fixture.whenStable();

      expect(leafletMap?.getCenter().lng).toBeCloseTo(-80, 1);
    });

    it("goes to the visitor's dot far from them, in Montréal", async () => {
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;

      fixture.componentRef.setInput('position', {
        latitude: 45.5017,
        longitude: -73.5673,
      });
      await fixture.whenStable();

      const [dot] = element.querySelectorAll<HTMLElement>(
        '[data-testid="visitor-position"]',
      );
      const { x, y } = onScreen(element, dot);
      expect(x).toBeCloseTo(400, 0);
      expect(y).toBeCloseTo(300, 0);
    });
  });

  describe('a map that starts without room', () => {
    afterEach(() => vi.restoreAllMocks());

    it('fits Brome-Missisquoi once it gets room', async () => {
      sizeMapTo(0, 0);
      const fixture = await render();
      const element = fixture.nativeElement as HTMLElement;
      expect(tileZooms(element).filter((zoom) => zoom >= 9)).toEqual([]);

      sizeMapTo(800, 600);
      FakeResizeObserver.resize(
        element.querySelector('[role="region"]') as Element,
      );

      expect(tileZooms(element).filter((zoom) => zoom >= 9)).not.toEqual([]);
    });
  });

  it('removes the map when it is destroyed', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;

    fixture.destroy();

    expect(element.querySelector('.leaflet-pane')).toBeNull();
  });
});
