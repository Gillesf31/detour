import { TestBed } from '@angular/core/testing';
import type { Language } from '@bm-map/shared/i18n';
import { provideI18nTesting } from '@bm-map/shared/i18n/testing';
import { FakeResizeObserver } from '../../testing/fake-resize-observer';
import type { ScreenArea } from '../screen-area';
import { PlaceCard, type PlaceCardView } from './place-card';

describe('PlaceCard', () => {
  const lookout: PlaceCardView = {
    name: 'Mont Pinacle lookout',
    description: 'A short, steep trail to a view over the valley.',
    photo: {
      src: 'places/mont-pinacle-lookout.webp',
      alt: 'The valley seen from the top',
    },
  };

  async function render(
    place: PlaceCardView = lookout,
    language: Language = 'en',
  ) {
    await TestBed.configureTestingModule({
      imports: [PlaceCard],
      providers: [provideI18nTesting(language)],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlaceCard);
    fixture.componentRef.setInput('place', place);
    await fixture.whenStable();
    return fixture;
  }

  it('is a dialog named after the place', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    const dialog = element.querySelector('[role="dialog"]');
    const labelId = dialog?.getAttribute('aria-labelledby') ?? '';
    expect(element.querySelector(`#${labelId}`)?.textContent?.trim()).toBe(
      'Mont Pinacle lookout',
    );
  });

  it('shows the name as a heading', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(element.querySelector('h2')?.textContent?.trim()).toBe(
      'Mont Pinacle lookout',
    );
  });

  it('shows the description', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    expect(element.textContent).toContain(
      'A short, steep trail to a view over the valley.',
    );
  });

  it('shows the photo with its alternative text', async () => {
    const element = (await render()).nativeElement as HTMLElement;

    const photo = element.querySelector('img');
    expect(photo?.getAttribute('src')).toBe('places/mont-pinacle-lookout.webp');
    expect(photo?.getAttribute('alt')).toBe('The valley seen from the top');
  });

  it('gives each card its own heading id', async () => {
    const first = (await render()).nativeElement as HTMLElement;
    const second = TestBed.createComponent(PlaceCard);
    second.componentRef.setInput('place', lookout);
    await second.whenStable();

    expect(first.querySelector('h2')?.id).not.toBe(
      (second.nativeElement as HTMLElement).querySelector('h2')?.id,
    );
  });

  it('asks to close when the close button is pressed', async () => {
    const fixture = await render();
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);

    const close = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLButtonElement>('button[aria-label="Close"]');
    close?.click();

    expect(closed).toBe(1);
  });

  it('names the close button in the language of the page', async () => {
    const element = (await render(lookout, 'fr')).nativeElement as HTMLElement;

    expect(element.querySelector('button')?.getAttribute('aria-label')).toBe(
      'Fermer',
    );
  });

  describe('telling where it sits on screen', () => {
    function placeDialogAt(area: ScreenArea) {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        ...area,
        x: area.left,
        y: area.top,
      } as DOMRect);
    }

    afterEach(() => vi.restoreAllMocks());

    it('tells its area once shown', async () => {
      placeDialogAt({ top: 400, right: 412, bottom: 839, left: 0 });
      await TestBed.configureTestingModule({
        imports: [PlaceCard],
        providers: [provideI18nTesting('en')],
      }).compileComponents();
      const fixture = TestBed.createComponent(PlaceCard);
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );
      fixture.componentRef.setInput('place', lookout);
      await fixture.whenStable();

      expect(areas).toEqual([{ top: 400, right: 412, bottom: 839, left: 0 }]);
    });

    it('tells its new area when it changes size', async () => {
      placeDialogAt({ top: 400, right: 412, bottom: 839, left: 0 });
      const fixture = await render();
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );

      placeDialogAt({ top: 300, right: 412, bottom: 839, left: 0 });
      FakeResizeObserver.resize(
        (fixture.nativeElement as HTMLElement).querySelector(
          '[role="dialog"]',
        ) as Element,
      );

      expect(areas).toEqual([{ top: 300, right: 412, bottom: 839, left: 0 }]);
    });

    it('tells its area again when it shows another place', async () => {
      placeDialogAt({ top: 400, right: 412, bottom: 839, left: 0 });
      const fixture = await render();
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );

      placeDialogAt({ top: 200, right: 700, bottom: 500, left: 380 });
      fixture.componentRef.setInput('place', {
        ...lookout,
        name: 'Douglass Beach',
      });
      await fixture.whenStable();

      expect(areas).toEqual([{ top: 200, right: 700, bottom: 500, left: 380 }]);
    });

    it('stops watching its size once closed', async () => {
      const fixture = await render();
      const dialog = (fixture.nativeElement as HTMLElement).querySelector(
        '[role="dialog"]',
      ) as Element;
      const areas: ScreenArea[] = [];
      fixture.componentInstance.areaChange.subscribe((area) =>
        areas.push(area),
      );

      fixture.destroy();
      FakeResizeObserver.resize(dialog);

      expect(areas).toEqual([]);
    });
  });
});
