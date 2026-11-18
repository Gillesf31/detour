import { TestBed } from '@angular/core/testing';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { PlaceFilters, type FilterKindView } from './place-filters';

describe('PlaceFilters', () => {
  const kinds: FilterKindView[] = [
    {
      family: 'nature',
      shown: 'all',
      categories: [
        { category: 'lookout', shown: true },
        { category: 'beach', shown: true },
      ],
    },
    {
      family: 'foodAndDrink',
      shown: 'some',
      categories: [
        { category: 'vineyard', shown: true },
        { category: 'restaurant', shown: false },
      ],
    },
    {
      family: 'culture',
      shown: 'none',
      categories: [{ category: 'museum', shown: false }],
    },
  ];

  async function render(
    inputs: Partial<{
      kinds: FilterKindView[];
      hiddenOneByOne: number;
      shownCount: number;
    }> = {},
    language: Language = 'en',
  ) {
    await TestBed.configureTestingModule({
      imports: [PlaceFilters],
      providers: [provideI18nTesting(language)],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlaceFilters);
    fixture.componentRef.setInput('kinds', inputs.kinds ?? kinds);
    fixture.componentRef.setInput('hiddenOneByOne', inputs.hiddenOneByOne ?? 0);
    fixture.componentRef.setInput('shownCount', inputs.shownCount ?? 3);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const settle = () => fixture.whenStable();
    return { fixture, element, settle };
  }

  const text = (element: Element | null | undefined) =>
    element?.textContent?.replace(/\s+/g, ' ').trim();
  const row = (element: HTMLElement) =>
    element.querySelector<HTMLElement>('[role="group"]');
  const familyButtons = (element: HTMLElement) => [
    ...(row(element)?.querySelectorAll<HTMLButtonElement>(
      'button[aria-pressed]',
    ) ?? []),
  ];
  const filtersButton = (element: HTMLElement) =>
    row(element)?.querySelector<HTMLButtonElement>('button[aria-expanded]');
  const dialog = (element: HTMLElement) =>
    element.querySelector<HTMLElement>('[role="dialog"]');
  const button = (scope: HTMLElement | null, name: string) =>
    [...(scope?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find(
      (candidate) =>
        (candidate.getAttribute('aria-label') ?? text(candidate)) === name,
    );

  async function openList(
    rendered: Awaited<ReturnType<typeof render>>,
  ): Promise<HTMLElement> {
    filtersButton(rendered.element)?.click();
    await rendered.settle();
    const list = dialog(rendered.element);
    if (!list) throw new Error('The filters list did not open');
    return list;
  }

  describe('row of families', () => {
    it('is named for screen readers', async () => {
      const { element } = await render();

      expect(row(element)?.getAttribute('aria-label')).toBe(
        'Kinds of places shown',
      );
    });

    it('has one button per family, by its short name', async () => {
      const { element } = await render();

      expect(familyButtons(element).map(text)).toEqual([
        'Nature',
        'Food & drink',
        'Culture',
      ]);
    });

    it('says how much of each family shows', async () => {
      const { element } = await render();

      expect(
        familyButtons(element).map((family) =>
          family.getAttribute('aria-pressed'),
        ),
      ).toEqual(['true', 'mixed', 'false']);
    });

    it('draws each family with its pin’s mark', async () => {
      const { element } = await render();

      expect(
        familyButtons(element).map(
          (family) =>
            family.querySelector('path')?.getAttribute('data-family') ?? '',
        ),
      ).toEqual(['nature', 'foodAndDrink', 'culture']);
    });

    it('toggles a family when its button is pressed', async () => {
      const { fixture, element } = await render();
      const toggled = vi.fn();
      fixture.componentInstance.familyToggled.subscribe(toggled);

      familyButtons(element)[1].click();

      expect(toggled).toHaveBeenCalledWith('foodAndDrink');
    });

    it('speaks French on the French site', async () => {
      const { element } = await render({}, 'fr');

      expect(row(element)?.getAttribute('aria-label')).toBe(
        'Types de lieux affichés',
      );
      expect(familyButtons(element).map(text)).toEqual([
        'Nature',
        'Saveurs',
        'Culture',
      ]);
    });
  });

  describe('Filters button', () => {
    it('comes first in the row', async () => {
      const { element } = await render();

      expect(row(element)?.querySelector('button')).toBe(
        filtersButton(element),
      );
    });

    it('opens the list of every kind', async () => {
      const rendered = await render();
      expect(dialog(rendered.element)).toBeNull();

      const list = await openList(rendered);

      expect(
        filtersButton(rendered.element)?.getAttribute('aria-expanded'),
      ).toBe('true');
      const title = list.getAttribute('aria-labelledby') ?? '';
      expect(text(rendered.element.querySelector(`#${title}`))).toBe('Filters');
    });

    it('says nothing more while no category is hidden one by one', async () => {
      const { element } = await render({ hiddenOneByOne: 0 });

      expect(text(filtersButton(element))).toBe('Filters');
    });

    it('counts the categories hidden one by one', async () => {
      const { element } = await render({ hiddenOneByOne: 2 });

      expect(text(filtersButton(element))).toBe('Filters 2 kinds hidden');
    });

    it('counts one in the singular', async () => {
      const { element } = await render({ hiddenOneByOne: 1 }, 'fr');

      expect(text(filtersButton(element))).toBe('Filtres 1 type masqué');
    });
  });

  describe('list', () => {
    it('names each family in full', async () => {
      const list = await openList(await render());

      expect([...list.querySelectorAll('legend h3')].map(text)).toEqual([
        'Nature and outdoors',
        'Food and drink',
        'Culture and heritage',
      ]);
    });

    it('lists each family’s categories, saying which show', async () => {
      const list = await openList(await render());

      const food = list.querySelectorAll('fieldset')[1];
      expect(
        [...food.querySelectorAll('button[aria-pressed]')].map((category) => [
          text(category),
          category.getAttribute('aria-pressed'),
        ]),
      ).toEqual([
        ['Vineyard', 'true'],
        ['Restaurant', 'false'],
      ]);
    });

    it('toggles a category when it is pressed', async () => {
      const rendered = await render();
      const toggled = vi.fn();
      rendered.fixture.componentInstance.categoryToggled.subscribe(toggled);
      const list = await openList(rendered);

      button(list, 'Restaurant')?.click();

      expect(toggled).toHaveBeenCalledWith('restaurant');
    });

    it('hides a whole family that shows, and shows one that is hidden', async () => {
      const rendered = await render();
      const toggled = vi.fn();
      rendered.fixture.componentInstance.familyToggled.subscribe(toggled);
      const list = await openList(rendered);
      const [nature, food, culture] = list.querySelectorAll('fieldset');

      expect(text(nature.querySelector('legend button'))).toBe('Hide all');
      expect(text(food.querySelector('legend button'))).toBe('Hide all');
      expect(text(culture.querySelector('legend button'))).toBe('Show all');
      culture.querySelector<HTMLButtonElement>('legend button')?.click();

      expect(toggled).toHaveBeenCalledWith('culture');
    });

    it('shows everything again', async () => {
      const rendered = await render();
      const shownAll = vi.fn();
      rendered.fixture.componentInstance.showAll.subscribe(shownAll);
      const list = await openList(rendered);

      button(list, 'Show all')?.click();

      expect(shownAll).toHaveBeenCalled();
    });

    it('closes on the button that gives the number of places left', async () => {
      const rendered = await render({ shownCount: 16 });
      const list = await openList(rendered);

      button(list, 'See 16 places')?.click();
      await rendered.settle();

      expect(dialog(rendered.element)).toBeNull();
      expect(
        filtersButton(rendered.element)?.getAttribute('aria-expanded'),
      ).toBe('false');
    });

    it('gives one place in the singular', async () => {
      const list = await openList(await render({ shownCount: 1 }, 'fr'));

      expect(button(list, 'Voir 1 lieu')).toBeDefined();
    });

    it('closes on its close button', async () => {
      const rendered = await render();
      const list = await openList(rendered);

      button(list, 'Close the filters')?.click();
      await rendered.settle();

      expect(dialog(rendered.element)).toBeNull();
    });

    it('closes on Escape', async () => {
      const rendered = await render();
      const list = await openList(rendered);

      list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await rendered.settle();

      expect(dialog(rendered.element)).toBeNull();
    });

    it('closes when the Filters button is pressed again', async () => {
      const rendered = await render();
      await openList(rendered);

      filtersButton(rendered.element)?.click();
      await rendered.settle();

      expect(dialog(rendered.element)).toBeNull();
    });

    it('closes when put away for something else the visitor turned to, leaving the cursor there', async () => {
      const rendered = await render();
      await openList(rendered);
      const elsewhere = document.body.appendChild(
        document.createElement('input'),
      );
      onTestFinished(() => elsewhere.remove());
      elsewhere.focus();

      rendered.fixture.componentInstance.putAway();
      await rendered.settle();

      expect(dialog(rendered.element)).toBeNull();
      expect(document.activeElement).toBe(elsewhere);
    });
  });
});
