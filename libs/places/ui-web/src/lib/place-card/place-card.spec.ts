import { TestBed } from '@angular/core/testing';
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

  async function render(place: PlaceCardView = lookout) {
    await TestBed.configureTestingModule({
      imports: [PlaceCard],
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
});
