import { TestBed } from '@angular/core/testing';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { PlaceSearch, type PlaceSuggestionView } from './place-search';

describe('PlaceSearch', () => {
  const roundTop: PlaceSuggestionView = {
    id: 'round-top',
    name: 'Round Top',
    category: 'summit',
  };
  const museum: PlaceSuggestionView = {
    id: 'missisquoi-museum',
    name: 'Missisquoi Museum',
    category: 'museum',
  };

  async function render(
    // `suggestions: undefined` is the bar told there is nothing to look for yet.
    inputs: { suggestions?: PlaceSuggestionView[] } = {},
    language: Language = 'en',
  ) {
    await TestBed.configureTestingModule({
      imports: [PlaceSearch],
      providers: [provideI18nTesting(language)],
    }).compileComponents();
    const fixture = TestBed.createComponent(PlaceSearch);
    fixture.componentRef.setInput(
      'suggestions',
      'suggestions' in inputs ? inputs.suggestions : [roundTop, museum],
    );
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const settle = () => fixture.whenStable();
    return { fixture, element, settle };
  }

  const bar = (element: HTMLElement) =>
    element.querySelector<HTMLInputElement>('input[role="combobox"]');
  const options = (element: HTMLElement) => [
    ...element.querySelectorAll<HTMLElement>('[role="option"]'),
  ];
  const list = (element: HTMLElement) =>
    element.querySelector<HTMLElement>('[role="listbox"]');
  const statuses = (element: HTMLElement) =>
    [...element.querySelectorAll<HTMLElement>('[role="status"]')].map(text);
  const text = (element: Element | null | undefined) =>
    element?.textContent?.replace(/\s+/g, ' ').trim();

  /** Types as a visitor does: the bar then holds `typed`. */
  async function type(
    rendered: Awaited<ReturnType<typeof render>>,
    typed: string,
  ) {
    const field = bar(rendered.element);
    if (!field) throw new Error('There is no search bar');
    field.value = typed;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await rendered.settle();
  }

  /** Presses a key while the bar has the cursor. */
  async function press(
    rendered: Awaited<ReturnType<typeof render>>,
    key: string,
  ) {
    bar(rendered.element)?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
    await rendered.settle();
  }

  /** What the bar says was picked, pick after pick. */
  function picks(rendered: Awaited<ReturnType<typeof render>>) {
    const picked = vi.fn();
    rendered.fixture.componentInstance.picked.subscribe(picked);
    return () => picked.mock.calls.map(([id]) => id);
  }

  it('hands over what the visitor types, as they type it', async () => {
    const rendered = await render();
    const heard = vi.fn();
    rendered.fixture.componentInstance.text.subscribe(heard);

    await type(rendered, 'ro');

    expect(heard.mock.calls).toEqual([['ro']]);
  });

  it.each([
    ['en', 'Search a place'],
    ['fr', 'Chercher un lieu'],
  ] as const)(
    'offers a search bar named "Search a place", in the site\'s language (%s)',
    async (language, name) => {
      const { element } = await render({}, language);

      expect(bar(element)?.getAttribute('aria-label')).toBe(name);
      expect(bar(element)?.placeholder).toBe(name);
      expect(options(element)).toEqual([]);
    },
  );

  it.each([
    [
      'en',
      roundTop,
      museum,
      ['Round Top · Summit', 'Missisquoi Museum · Museum'],
    ],
    [
      'fr',
      { ...roundTop, name: 'Sommet Rond' },
      { ...museum, name: 'Musée Missisquoi' },
      ['Sommet Rond · Sommet', 'Musée Missisquoi · Musée'],
    ],
  ] as const)(
    "lists each suggestion under the bar as its name and its category, in the site's language (%s)",
    async (language, first, second, shown) => {
      const rendered = await render({ suggestions: [first, second] }, language);
      expect(options(rendered.element)).toEqual([]);

      await type(rendered, 'ro');

      expect(options(rendered.element).map(text)).toEqual(shown);
    },
  );

  it('picks the suggestion the visitor taps', async () => {
    const rendered = await render();
    const picked = vi.fn();
    rendered.fixture.componentInstance.picked.subscribe(picked);
    await type(rendered, 'ro');

    options(rendered.element)[1].click();
    await rendered.settle();

    expect(picked.mock.calls).toEqual([['missisquoi-museum']]);
  });

  it('lists a place nobody has categorised yet by its name alone', async () => {
    const rendered = await render({
      suggestions: [{ id: 'round-top', name: 'Round Top' }],
    });

    await type(rendered, 'ro');

    expect(options(rendered.element).map(text)).toEqual(['Round Top']);
  });

  it('draws each suggestion with its family’s mark, in its colour, as on its pin', async () => {
    const rendered = await render();

    await type(rendered, 'ro');

    const marks = options(rendered.element).map((option) => ({
      family: option.querySelector('path')?.getAttribute('data-family'),
      colour: option.querySelector('svg')?.getAttribute('class'),
    }));
    expect(marks).toEqual([
      { family: 'nature', colour: expect.stringContaining('text-pin-nature') },
      {
        family: 'culture',
        colour: expect.stringContaining('text-pin-culture'),
      },
    ]);
  });

  it('writes each suggestion’s category in its family’s colour, as on the place', async () => {
    const rendered = await render();

    await type(rendered, 'ro');

    const [summit, museumKind] = options(rendered.element).map((option) =>
      option.querySelector('[data-category]'),
    );
    expect(summit?.className).toContain('text-pin-nature');
    expect(museumKind?.className).toContain('text-pin-culture');
    // By eye the category sits alone under the name: the dot that joins
    // them is for screen readers only.
    expect(text(summit?.querySelector('.sr-only'))).toBe('·');
    expect(text(summit)).toBe('· Summit');
  });

  it('marks the letters of a suggestion that match what was typed, leaving its text as it reads', async () => {
    const rendered = await render({
      suggestions: [
        { ...roundTop, match: { start: 6, end: 9 } },
        { ...museum, match: { start: 2, end: 5 } },
        { id: 'unmarked', name: 'Topaz' },
      ],
    });

    await type(rendered, 'top');

    const [lastWord, midWord, unmarked] = options(rendered.element);
    expect(text(lastWord.querySelector('mark'))).toBe('Top');
    expect(text(lastWord)).toBe('Round Top · Summit');
    // Not a space more around the letters marked inside a word.
    expect(midWord.querySelector('mark')?.textContent).toBe('ssi');
    expect(
      midWord.querySelector('mark')?.parentElement?.textContent?.trim(),
    ).toBe('Missisquoi Museum');
    expect(unmarked.querySelector('mark')).toBeNull();
  });

  it('draws a place nobody has categorised yet with a plain disc, like its plain pin', async () => {
    const rendered = await render({
      suggestions: [{ id: 'round-top', name: 'Round Top' }],
    });

    await type(rendered, 'ro');

    const [option] = options(rendered.element);
    expect(option.querySelector('svg')?.getAttribute('class')).toContain(
      'text-primary',
    );
    expect(option.querySelector('path')).toBeNull();
  });

  it('keeps the picked name in the bar and puts the suggestions away after a pick', async () => {
    const rendered = await render();
    await type(rendered, 'ro');

    options(rendered.element)[0].click();
    await rendered.settle();

    expect(bar(rendered.element)?.value).toBe('Round Top');
    expect(options(rendered.element)).toEqual([]);
    expect(list(rendered.element)).toBeNull();
  });

  it('shows the suggestions again when the visitor types after a pick', async () => {
    const rendered = await render();
    await type(rendered, 'ro');
    options(rendered.element)[0].click();
    await rendered.settle();

    await type(rendered, 'Round To');

    expect(options(rendered.element).map(text)).toEqual([
      'Round Top · Summit',
      'Missisquoi Museum · Museum',
    ]);
  });

  it('picks the first suggestion on the Enter key, which a phone\'s keyboard shows as "Go"', async () => {
    const rendered = await render();
    const picked = picks(rendered);
    await type(rendered, 'ro');

    await press(rendered, 'Enter');

    expect(picked()).toEqual(['round-top']);
    expect(bar(rendered.element)?.value).toBe('Round Top');
    expect(bar(rendered.element)?.getAttribute('enterkeyhint')).toBe('go');
  });

  it.each([
    ['en', 'Nothing matches “Poutine”'],
    ['fr', 'Rien ne correspond à « Poutine »'],
  ] as const)(
    'says nothing matches, quoting the text typed, when no place matches (%s)',
    async (language, message) => {
      const rendered = await render({ suggestions: [] }, language);

      await type(rendered, ' Poutine ');

      expect(statuses(rendered.element)).toEqual([message]);
      expect(options(rendered.element)).toEqual([]);
      expect(list(rendered.element)).toBeNull();
    },
  );

  it.each(['p', ''])(
    'says nothing at all while too few letters are typed to search ("%s")',
    async (typed) => {
      const rendered = await render({ suggestions: undefined });

      await type(rendered, typed);

      expect(statuses(rendered.element)).toEqual([]);
      expect(list(rendered.element)).toBeNull();
    },
  );

  it.each([
    ['nothing matches', [], 'poutine', false],
    ['too few letters are typed', undefined, 'p', false],
    ['a pick has put the suggestions away', [roundTop, museum], 'ro', true],
  ] as const)(
    'picks nothing on Enter when no suggestion shows: %s',
    async (_why, suggestions, typed, pickFirst) => {
      const rendered = await render({
        suggestions: suggestions && [...suggestions],
      });
      await type(rendered, typed);
      if (pickFirst) {
        options(rendered.element)[0].click();
        await rendered.settle();
      }
      const kept = bar(rendered.element)?.value;
      const picked = picks(rendered);

      await press(rendered, 'Enter');

      expect(picked()).toEqual([]);
      expect(bar(rendered.element)?.value).toBe(kept);
    },
  );

  describe('clearing', () => {
    const clearButton = (element: HTMLElement, name = 'Clear the search') =>
      element.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);

    it.each([
      ['en', 'Clear the search'],
      ['fr', 'Effacer la recherche'],
    ] as const)(
      'offers to clear the bar once it holds text, and empties it when asked (%s)',
      async (language, name) => {
        const rendered = await render({}, language);
        const { element } = rendered;
        expect(element.querySelector('button')).toBeNull();
        await type(rendered, 'ro');
        expect(clearButton(element, name)).not.toBeNull();
        options(element)[0].click();
        await rendered.settle();
        expect(clearButton(element, name)).not.toBeNull();
        const picked = picks(rendered);
        await type(rendered, 'Round To');

        clearButton(element, name)?.click();
        await rendered.settle();

        expect(bar(element)?.value).toBe('');
        expect(list(element)).toBeNull();
        expect(statuses(element)).toEqual([]);
        expect(element.querySelector('button')).toBeNull();
        expect(document.activeElement).toBe(bar(element));
        expect(picked()).toEqual([]);
      },
    );
  });

  it('tells screen readers the bar opens a list of options, and whether it shows', async () => {
    const rendered = await render();
    const field = bar(rendered.element);
    expect(field?.getAttribute('aria-autocomplete')).toBe('list');
    expect(field?.getAttribute('aria-expanded')).toBe('false');

    await type(rendered, 'ro');

    expect(field?.getAttribute('aria-expanded')).toBe('true');
    const controlled = field?.getAttribute('aria-controls');
    expect(controlled).toBeTruthy();
    expect(list(rendered.element)?.id).toBe(controlled);
    expect(
      list(rendered.element)?.querySelectorAll('[role="option"]'),
    ).toHaveLength(2);
  });

  it('moves through the suggestions with the arrow keys, and Enter picks the one reached', async () => {
    const rendered = await render();
    const { element } = rendered;
    const picked = picks(rendered);
    // The option screen readers are told the visitor is on.
    const reached = () => {
      const id = bar(element)?.getAttribute('aria-activedescendant');
      const option = options(element).find((each) => each.id === id);
      return option?.getAttribute('aria-selected') === 'true'
        ? text(option)
        : undefined;
    };
    await type(rendered, 'ro');
    expect(reached()).toBeUndefined();

    await press(rendered, 'ArrowDown');
    expect(reached()).toBe('Round Top · Summit');
    await press(rendered, 'ArrowDown');
    expect(reached()).toBe('Missisquoi Museum · Museum');
    await press(rendered, 'ArrowUp');
    expect(reached()).toBe('Round Top · Summit');
    await press(rendered, 'ArrowDown');
    await press(rendered, 'Enter');

    expect(picked()).toEqual(['missisquoi-museum']);
    expect(bar(element)?.value).toBe('Missisquoi Museum');
  });

  // A place card over its pin (z-7) may rise over the bar (z-6); the
  // suggestions the visitor asks for come over it, under the filters' list
  // (z-10).
  it('rises over a place card while it shows suggestions, and goes back under it after', async () => {
    const rendered = await render();
    // The box laid out against the page: around the field and the list.
    const layer = () => bar(rendered.element)?.parentElement?.parentElement;

    expect(layer()?.classList).toContain('z-6');
    await type(rendered, 'ro');
    expect(layer()?.classList).toContain('z-9');
    expect(layer()?.classList).not.toContain('z-6');

    await press(rendered, 'Escape');
    expect(layer()?.classList).toContain('z-6');
    expect(layer()?.classList).not.toContain('z-9');
  });

  it('rises over a place card too while it says nothing matches', async () => {
    const rendered = await render({ suggestions: [] });
    const layer = () => bar(rendered.element)?.parentElement?.parentElement;

    await type(rendered, 'poutine');

    expect(statuses(rendered.element)).toHaveLength(1);
    expect(layer()?.classList).toContain('z-9');
    expect(layer()?.classList).not.toContain('z-6');
  });

  it('puts the suggestions away on Escape, keeping the text typed', async () => {
    const rendered = await render();
    const picked = picks(rendered);
    await type(rendered, 'ro');

    await press(rendered, 'Escape');

    expect(list(rendered.element)).toBeNull();
    expect(bar(rendered.element)?.value).toBe('ro');
    expect(picked()).toEqual([]);
    await type(rendered, 'rou');
    expect(options(rendered.element)).toHaveLength(2);
  });

  it.each([
    [
      'taps outside the bar',
      () =>
        document.body.dispatchEvent(
          new Event('pointerdown', { bubbles: true }),
        ),
    ],
    ['leaves it with Tab', (field: HTMLInputElement) => field.blur()],
  ] as const)(
    'puts the suggestions away when the visitor %s, keeping the text typed',
    async (_how, leave) => {
      const rendered = await render();
      const picked = picks(rendered);
      const field = bar(rendered.element) as HTMLInputElement;
      field.focus();
      await type(rendered, 'ro');

      leave(field);
      await rendered.settle();

      expect(list(rendered.element)).toBeNull();
      expect(statuses(rendered.element)).toEqual([]);
      expect(field.value).toBe('ro');
      expect(picked()).toEqual([]);
    },
  );

  it.each([
    ['on the bar', (element: HTMLElement) => bar(element)],
    ['on a suggestion', (element: HTMLElement) => options(element)[0]],
  ] as const)(
    'lets a press %s through, so a click on a computer puts the cursor in the bar',
    async (_where, pressed) => {
      const rendered = await render();
      await type(rendered, 'ro');

      // A browser gives a pressed field the cursor unless the press is cancelled.
      const press = new Event('pointerdown', {
        bubbles: true,
        cancelable: true,
      });
      const target = pressed(rendered.element);
      if (!target) throw new Error('There is nothing to press');
      target.dispatchEvent(press);

      expect(press.defaultPrevented).toBe(false);
    },
  );

  it('keeps the cursor in the bar while a suggestion is tapped, so the tap still picks it', async () => {
    const rendered = await render();
    const picked = picks(rendered);
    const field = bar(rendered.element) as HTMLInputElement;
    field.focus();
    await type(rendered, 'ro');

    // As a browser does: pressing moves the cursor away unless told not to,
    // and the tap only lands when the finger lifts.
    const option = options(rendered.element)[1];
    const press = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    });
    option.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    option.dispatchEvent(press);
    if (!press.defaultPrevented) field.blur();
    await rendered.settle();
    options(rendered.element)[1]?.click();
    await rendered.settle();

    expect(picked()).toEqual(['missisquoi-museum']);
  });
});
