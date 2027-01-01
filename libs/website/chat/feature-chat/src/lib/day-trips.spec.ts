import { TestBed, DeferBlockBehavior } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { LAUNCH_SIGNUP } from '@detour/website/chat/data-access';
import { placeFixtures } from '@detour/website/places/adapters/testing';
import { DayTrips } from './day-trips';

async function render(language: 'fr' | 'en' = 'fr', missing?: string) {
  const signup = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(true);
  const places = [
    'orpailleur-vineyard',
    'la-colline-aux-bleuets',
    'douglass-beach',
    'brome-county-museum',
  ]
    .filter((id) => id !== missing)
    .map((id) => ({ ...placeFixtures[0], id }));
  TestBed.configureTestingModule({
    deferBlockBehavior: DeferBlockBehavior.Playthrough,
    providers: [
      provideI18nTesting(language),
      provideRouter([]),
      { provide: ActivatedRoute, useValue: { snapshot: { data: { places } } } },
      { provide: LAUNCH_SIGNUP, useValue: signup },
    ],
  });
  const fixture = TestBed.createComponent(DayTrips);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  return { fixture, page, signup };
}
describe('DayTrips', () => {
  it.each([
    ['fr', 'marie@detour.quebec', 'sur mesure', 'Premium', 'une seule fois'],
    ['en', 'alex@example.com', 'personalized', 'Premium', 'just once'],
  ] as const)(
    'introduces the Premium guide and shows an example email in %s',
    async (language, example, benefit, price, promise) => {
      const { fixture, page } = await render(language);
      const header = page.querySelector('header')?.textContent;
      expect(header).toContain(benefit);
      expect(header).toContain(price);
      expect(page.textContent).toContain(promise);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(page.querySelector('input')?.placeholder).toBe(example);
        expect(page.querySelector('input')?.value).toBe('');
      });
    },
  );
  it('introduces the AI guide and illustrates the family day with a published photo', async () => {
    const { page } = await render();
    expect(page.querySelector('h1')?.textContent).toContain('IA');
    expect(page.querySelector('header .ai-guide-mark')).toBeTruthy();
    expect(
      page.querySelector('button[aria-pressed=true] img')?.getAttribute('src'),
    ).toBe(placeFixtures[0].photos[0].src);
  });
  it.each([
    ['default family beach day', null, 'brome-county-museum', 'douglass-beach'],
    ['food and wine', 2, 'la-colline-aux-bleuets', 'orpailleur-vineyard'],
  ] as const)(
    'numbers the %s stops in visit order without signing up',
    async (_, index, first, second) => {
      const { fixture, page, signup } = await render();
      if (index !== null)
        page
          .querySelectorAll<HTMLButtonElement>('button[aria-pressed]')
          [index].click();
      await fixture.whenStable();
      expect(
        [...page.querySelectorAll('li a')].map((a) => [
          a.getAttribute('href'),
          a.querySelector('img + span')?.textContent?.trim(),
        ]),
      ).toEqual([
        ['/fr/lieux/' + first, '1'],
        ['/fr/lieux/' + second, '2'],
      ]);
      expect(signup).not.toHaveBeenCalled();
    },
  );
  it('shows no numbered cards when the first stop is unpublished', async () => {
    const { fixture, page } = await render('en', 'la-colline-aux-bleuets');
    page.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')[2].click();
    await fixture.whenStable();
    expect(page.textContent).toContain(
      'The stops for this example are currently unavailable.',
    );
    expect(page.querySelector('li a')).toBeNull();
  });
  it('allows correction and retry and confirms only a saved request', async () => {
    const { fixture, page, signup } = await render();
    const submit = async (value: string) => {
      const input = page.querySelector('input');
      if (!input) throw new Error('Missing launch form');
      input.value = value;
      input.dispatchEvent(new Event('input'));
      page.querySelector('form')?.requestSubmit();
      await fixture.whenStable();
    };
    await submit('marie@');
    const field = page.querySelector('input');
    if (!field) throw new Error('Missing email input');
    expect(field.getAttribute('aria-describedby')).toBe('launch-email-error');
    expect(document.activeElement).toBe(field);
    const error = page.querySelector('#launch-email-error[role=alert]');
    expect(error?.textContent).toContain('marie@detour.quebec');
    expect(error?.querySelector('svg')).toBeTruthy();
    for (const value of ['marie@d', 'marie@detour.quebec']) {
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(field.getAttribute('aria-invalid')).toBe(
        String(value === 'marie@d'),
      );
    }
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(field.hasAttribute('aria-describedby')).toBe(false);
    expect(signup).not.toHaveBeenCalled();
    await submit('Marie@example.ca');
    expect(signup).toHaveBeenCalledWith('marie@example.ca', 'fr');
    expect(page.querySelector('[role=alert]')?.textContent).toContain(
      'Réessayez',
    );
    expect(page.querySelector('[role=status]')).toBeNull();
    await submit('Marie@example.ca');
    expect(page.querySelector('[role=status]')?.textContent).toContain(
      'enregistrée',
    );
  });
});
