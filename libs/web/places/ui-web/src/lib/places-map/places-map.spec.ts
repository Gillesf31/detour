import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Language } from '@bm-map/shared/i18n';
import { provideI18nTesting } from '@bm-map/shared/i18n/testing';
import { TranslocoService } from '@jsverse/transloco';
import { tileLayer } from 'leaflet';
import { FakeResizeObserver } from '../../testing/fake-resize-observer';
import { BASE_MAP, PlacesMap, type PlacePin } from './places-map';

// jsdom has no WebGL for the vector base map: image tiles stand in for it.
const baseMapStandIn = {
  provide: BASE_MAP,
  useValue: async () => tileLayer('https://tiles.test/{z}/{x}/{y}.png'),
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
  template: `<bm-places-map [pins]="pins" [selectedId]="selectedId()">
    <p id="details">Details</p>
  </bm-places-map>`,
})
class MapWithDetails {
  readonly pins = [holder, other];
  readonly selectedId = signal<string | null>(null);
}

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

  async function render(pins: PlacePin[] = [], language: Language = 'en') {
    await TestBed.configureTestingModule({
      imports: [PlacesMap],
      providers: [provideI18nTesting(language), baseMapStandIn],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlacesMap);
    fixture.componentRef.setInput('pins', pins);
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

  function pinNames(element: HTMLElement): string[] {
    return [
      ...element.querySelectorAll('.leaflet-marker-pane [role="button"]'),
    ].map((pin) => pin.textContent?.trim() ?? '');
  }

  it('is a region named after Brome-Missisquoi', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;

    const region = element.querySelector('[role="region"]');
    expect(region?.getAttribute('aria-label')).toBe('Map of Brome-Missisquoi');
  });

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

  it('credits the map data, its tiles and the elevation data', async () => {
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
    ]);
  });

  describe('zoom buttons', () => {
    beforeEach(() => sizeMapTo(800, 600));
    afterEach(() => vi.restoreAllMocks());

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
    ).toBe('Carte de Brome-Missisquoi');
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
    ).toBe('Carte de Brome-Missisquoi');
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

    function markerOf(element: HTMLElement, selector: string): HTMLElement {
      const found = element
        .querySelector(selector)
        ?.closest<HTMLElement>('.leaflet-marker-icon');
      if (!found) throw new Error(`${selector} is not on a marker`);
      return found;
    }

    it('keeps them off the map on narrow screens, for a bottom sheet', async () => {
      onScreensThatAreWide(false);
      const fixture = await renderWithDetails();

      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(element.querySelector('#details')).not.toBeNull();
      expect(element.querySelector('.leaflet-marker-pane #details')).toBeNull();
    });

    it('pins them to the selected place on wide screens', async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();

      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(markerOf(element, '#details').style.transform).toBe(
        pinNamed(element, 'Holder').style.transform,
      );
    });

    it('moves them to the next place picked', async () => {
      onScreensThatAreWide(true);
      const fixture = await renderWithDetails();
      fixture.componentInstance.selectedId.set('holder');
      await fixture.whenStable();

      fixture.componentInstance.selectedId.set('other');
      await fixture.whenStable();

      const element = fixture.nativeElement as HTMLElement;
      expect(markerOf(element, '#details').style.transform).toBe(
        pinNamed(element, 'Other').style.transform,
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
      expect(element.querySelector('.leaflet-marker-pane #details')).toBeNull();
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
