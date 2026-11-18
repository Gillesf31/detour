import { TestBed } from '@angular/core/testing';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import type { PhotoView } from '../photo-carousel/photo-carousel';
import { stubModalDialogs } from '../../testing/modal-dialogs';
import { PhotoViewer } from './photo-viewer';

describe('PhotoViewer', () => {
  const photos: PhotoView[] = [
    { src: 'places/round-top.webp', alt: 'The summit' },
    { src: 'places/round-top-2.webp', alt: 'The fields below' },
    { src: 'places/round-top-3.webp', alt: 'The lake' },
  ];

  beforeEach(() => stubModalDialogs());

  async function render(
    options: { photos?: PhotoView[]; start?: number; language?: Language } = {},
  ) {
    await TestBed.configureTestingModule({
      imports: [PhotoViewer],
      providers: [provideI18nTesting(options.language ?? 'en')],
    }).compileComponents();
    const fixture = TestBed.createComponent(PhotoViewer);
    fixture.componentRef.setInput('photos', options.photos ?? photos);
    fixture.componentRef.setInput('start', options.start ?? 0);
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const dialog = element.querySelector('dialog') as HTMLDialogElement;
    return { fixture, element, dialog, closed: () => closed };
  }

  function shown(element: HTMLElement): string | undefined {
    return element.querySelector('img')?.alt;
  }

  function button(element: HTMLElement, name: string): HTMLButtonElement {
    const found = [...element.querySelectorAll('button')].find(
      (candidate) => candidate.getAttribute('aria-label') === name,
    );
    if (!found) throw new Error(`No button named ${name}`);
    return found;
  }

  function press(dialog: HTMLDialogElement, key: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
    });
    dialog.dispatchEvent(event);
    return event;
  }

  it('opens over the whole page, named "Full-screen photos"', async () => {
    const { dialog } = await render();

    expect(dialog.open).toBe(true);
    expect(dialog.showModal).toHaveBeenCalled();
    expect(dialog.getAttribute('aria-label')).toBe('Full-screen photos');
  });

  it('takes the focus itself, so a key press does not change photo by surprise', async () => {
    const { dialog } = await render();

    expect(document.activeElement).toBe(dialog);
  });

  it('shows the photo it was opened on, with its alternative text', async () => {
    const { element } = await render({ start: 1 });

    const image = element.querySelector('img');
    expect(image?.getAttribute('src')).toBe('places/round-top-2.webp');
    expect(shown(element)).toBe('The fields below');
  });

  it('says which photo shows, out of how many', async () => {
    const { element } = await render({ start: 1 });

    expect(element.querySelector('dialog p')?.textContent?.trim()).toBe(
      '2 of 3',
    );
  });

  it('goes from the last photo to the first, and back', async () => {
    const { fixture, element } = await render({ start: 2 });

    button(element, 'Next photo').click();
    await fixture.whenStable();
    expect(shown(element)).toBe('The summit');

    button(element, 'Previous photo').click();
    await fixture.whenStable();
    expect(shown(element)).toBe('The lake');
  });

  it('changes photo with the arrow keys', async () => {
    const { fixture, element, dialog } = await render();

    press(dialog, 'ArrowRight');
    await fixture.whenStable();
    expect(shown(element)).toBe('The fields below');

    press(dialog, 'ArrowLeft');
    press(dialog, 'ArrowLeft');
    await fixture.whenStable();
    expect(shown(element)).toBe('The lake');
  });

  it('shows a single photo without arrows or count', async () => {
    const { element } = await render({ photos: [photos[0]] });

    expect(element.querySelector('button[aria-label="Next photo"]')).toBeNull();
    expect(element.querySelector('dialog p')).toBeNull();
  });

  it('closes with its close button', async () => {
    const { fixture, element, dialog, closed } = await render();

    button(element, 'Close full screen').click();
    await fixture.whenStable();

    expect(dialog.open).toBe(false);
    expect(closed()).toBe(1);
  });

  it('closes on Escape, and keeps the key from closing what is under it', async () => {
    const { fixture, dialog, closed } = await render();
    const underneath = vi.fn();
    document.addEventListener('keydown', underneath);

    press(dialog, 'Escape');
    await fixture.whenStable();
    document.removeEventListener('keydown', underneath);

    expect(closed()).toBe(1);
    expect(underneath).not.toHaveBeenCalled();
  });

  it('says it closed when the browser closes it', async () => {
    const { dialog, closed } = await render();

    dialog.close();

    expect(closed()).toBe(1);
  });

  it('names its buttons in French', async () => {
    const { element } = await render({ language: 'fr' });

    expect(button(element, 'Photo suivante')).toBeTruthy();
    expect(button(element, 'Photo précédente')).toBeTruthy();
    expect(button(element, 'Quitter le plein écran')).toBeTruthy();
    expect(element.querySelector('dialog')?.getAttribute('aria-label')).toBe(
      'Photos en plein écran',
    );
  });
});
