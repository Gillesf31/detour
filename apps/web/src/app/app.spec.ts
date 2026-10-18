import { TestBed } from '@angular/core/testing';
import {
  InMemoryPlaceRepository,
  placeFixtures,
} from '@bm-map/places/adapters/testing';
import { App } from './app';
import { PLACE_REPOSITORY } from './place-repository';

describe('App', () => {
  async function render() {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: PLACE_REPOSITORY,
          useValue: new InMemoryPlaceRepository(placeFixtures),
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('renders the site title', async () => {
    const element = await render();

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(
      'Discover Places in Brome-Missisquoi',
    );
  });

  it('shows a pin for each place, named in English', async () => {
    const element = await render();

    const pins = [
      ...element.querySelectorAll('.leaflet-marker-pane [role="button"]'),
    ].map((pin) => pin.textContent?.trim());
    expect(pins).toEqual(['Test lookout', 'Test beach']);
  });
});
