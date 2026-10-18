import { TestBed } from '@angular/core/testing';
import { PlacesMap } from './places-map';

describe('PlacesMap', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [PlacesMap],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlacesMap);
    await fixture.whenStable();
    return fixture;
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

  it('removes the map when it is destroyed', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;

    fixture.destroy();

    expect(element.querySelector('.leaflet-control-attribution')).toBeNull();
  });
});
