import { TestBed } from '@angular/core/testing';
import { FakeResizeObserver } from '../../testing/fake-resize-observer';
import { PlacesMap, type PlacePin } from './places-map';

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

  async function render(pins: PlacePin[] = []) {
    await TestBed.configureTestingModule({
      imports: [PlacesMap],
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

  it('credits the OpenStreetMap contributors', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;

    const credit = element.querySelector<HTMLAnchorElement>(
      'a[href="https://www.openstreetmap.org/copyright"]',
    );
    expect(credit?.textContent).toBe('OpenStreetMap');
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

  describe('a map that starts without room', () => {
    afterEach(() => vi.restoreAllMocks());

    function sizeMapTo(width: number, height: number) {
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(
        width,
      );
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(
        height,
      );
    }

    function tileZooms(element: HTMLElement): number[] {
      return [...element.querySelectorAll<HTMLImageElement>('img.leaflet-tile')]
        .map((tile) => new URL(tile.src).pathname.split('/')[1])
        .map(Number);
    }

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

    expect(element.querySelector('.leaflet-control-attribution')).toBeNull();
  });
});
