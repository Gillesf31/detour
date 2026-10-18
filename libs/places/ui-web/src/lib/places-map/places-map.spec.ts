import { TestBed } from '@angular/core/testing';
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

  it('removes the map when it is destroyed', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;

    fixture.destroy();

    expect(element.querySelector('.leaflet-control-attribution')).toBeNull();
  });
});
