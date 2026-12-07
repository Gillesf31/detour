import { TestBed } from '@angular/core/testing';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { PhotoCarousel, type PhotoView } from './photo-carousel';

describe('PhotoCarousel', () => {
  const photos: PhotoView[] = [
    { src: 'places/round-top.webp', alt: 'The summit' },
    { src: 'places/round-top-2.webp', alt: 'The fields below' },
    { src: 'places/round-top-3.webp', alt: 'The lake' },
  ];

  async function render(language: Language = 'en') {
    await TestBed.configureTestingModule({
      imports: [PhotoCarousel],
      providers: [provideI18nTesting(language)],
    }).compileComponents();
    const fixture = TestBed.createComponent(PhotoCarousel);
    fixture.componentRef.setInput('photos', photos);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, element };
  }

  /** The alternative text of the photo people see. */
  function shown(element: HTMLElement): string[] {
    return [...element.querySelectorAll('[aria-roledescription="slide"]')]
      .filter((slide) => slide.getAttribute('aria-hidden') !== 'true')
      .map((slide) => slide.querySelector('img')?.alt ?? '');
  }

  function button(element: HTMLElement, name: string): HTMLButtonElement {
    const found = [...element.querySelectorAll('button')].find(
      (candidate) => candidate.getAttribute('aria-label') === name,
    );
    if (!found) throw new Error(`No button named ${name}`);
    return found;
  }

  function swipe(element: HTMLElement, fromX: number, toX: number, y = 0) {
    const track = element.querySelector('[aria-live]') as HTMLElement;
    track.dispatchEvent(
      new PointerEvent('pointerdown', { clientX: fromX, clientY: 100 }),
    );
    track.dispatchEvent(
      new PointerEvent('pointermove', { clientX: toX, clientY: 100 + y }),
    );
    track.dispatchEvent(
      new PointerEvent('pointerup', { clientX: toX, clientY: 100 + y }),
    );
  }

  it('stays on the photo when a second finger lands, to pinch it', async () => {
    const { fixture, element } = await render();
    const track = element.querySelector('[aria-live]') as HTMLElement;
    const finger = (type: string, pointerId: number, clientX: number) =>
      track.dispatchEvent(
        new PointerEvent(type, { pointerId, clientX, clientY: 100 }),
      );

    finger('pointerdown', 1, 180);
    finger('pointerdown', 2, 220);
    finger('pointermove', 1, 60);
    finger('pointerup', 1, 60);
    finger('pointerup', 2, 340);
    await fixture.whenStable();

    expect(shown(element)).toEqual(['The summit']);
  });

  it('is a carousel named "Photos"', async () => {
    const { element } = await render();

    const region = element.querySelector('[role="region"]');
    expect(region?.getAttribute('aria-roledescription')).toBe('carousel');
    expect(region?.getAttribute('aria-label')).toBe('Photos');
  });

  it('shows the first photo only', async () => {
    const { element } = await render();

    expect(shown(element)).toEqual(['The summit']);
  });

  it('keeps the photos out of sight out of reach', async () => {
    const { element } = await render();

    const slides = element.querySelectorAll('[aria-roledescription="slide"]');
    expect([...slides].map((slide) => slide.hasAttribute('inert'))).toEqual([
      false,
      true,
      true,
    ]);
  });

  it('numbers each photo', async () => {
    const { element } = await render();

    const slides = element.querySelectorAll('[aria-roledescription="slide"]');
    expect(
      [...slides].map((slide) => slide.getAttribute('aria-label')),
    ).toEqual(['1 of 3', '2 of 3', '3 of 3']);
  });

  it('loads the first photo straight away and the others when needed', async () => {
    const { element } = await render();

    const images = element.querySelectorAll('img');
    expect([...images].map((image) => image.getAttribute('loading'))).toEqual([
      'eager',
      'lazy',
      'lazy',
    ]);
  });

  it('shows the next photo', async () => {
    const { fixture, element } = await render();

    button(element, 'Next photo').click();
    await fixture.whenStable();

    expect(shown(element)).toEqual(['The fields below']);
  });

  it('goes from the last photo to the first, and back', async () => {
    const { fixture, element } = await render();

    button(element, 'Previous photo').click();
    await fixture.whenStable();
    expect(shown(element)).toEqual(['The lake']);

    button(element, 'Next photo').click();
    await fixture.whenStable();
    expect(shown(element)).toEqual(['The summit']);
  });

  it('names its buttons in French', async () => {
    const { element } = await render('fr');

    expect(button(element, 'Photo suivante')).toBeTruthy();
    expect(button(element, 'Photo précédente')).toBeTruthy();
    expect(
      element
        .querySelector('[aria-roledescription="slide"]')
        ?.getAttribute('aria-label'),
    ).toBe('1 sur 3');
  });

  it('shows the next photo on a swipe to the left', async () => {
    const { fixture, element } = await render();

    swipe(element, 300, 100);
    await fixture.whenStable();

    expect(shown(element)).toEqual(['The fields below']);
  });

  it('shows the previous photo on a swipe to the right', async () => {
    const { fixture, element } = await render();

    swipe(element, 100, 300);
    await fixture.whenStable();

    expect(shown(element)).toEqual(['The lake']);
  });

  it('stays on the photo after a short or mostly upward move', async () => {
    const { fixture, element } = await render();

    swipe(element, 300, 280);
    swipe(element, 300, 200, 200);
    await fixture.whenStable();

    expect(shown(element)).toEqual(['The summit']);
  });

  it('starts again from the first photo of other photos', async () => {
    const { fixture, element } = await render();
    button(element, 'Next photo').click();
    await fixture.whenStable();

    fixture.componentRef.setInput('photos', [...photos].reverse());
    await fixture.whenStable();

    expect(shown(element)).toEqual(['The lake']);
  });
});
