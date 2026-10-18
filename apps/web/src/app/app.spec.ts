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
    return fixture;
  }

  function pins(element: HTMLElement): HTMLElement[] {
    return [
      ...element.querySelectorAll<HTMLElement>(
        '.leaflet-marker-pane [role="button"]',
      ),
    ];
  }

  it('renders the site title', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(element.querySelector('h1')?.textContent?.trim()).toBe(
      'Discover Places in Brome-Missisquoi',
    );
  });

  it('shows a pin for each place, named in English', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(pins(element).map((pin) => pin.textContent?.trim())).toEqual([
      'Test lookout',
      'Test beach',
    ]);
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
});
