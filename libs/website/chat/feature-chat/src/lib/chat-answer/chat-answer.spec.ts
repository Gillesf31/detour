import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { placeFixtures } from '@detour/website/places/adapters/testing';
import { ChatAnswer, type ChatAnswerView } from './chat-answer';

async function render(answer: ChatAnswerView, language: Language = 'en') {
  await TestBed.configureTestingModule({
    imports: [ChatAnswer],
    providers: [provideI18nTesting(language), provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(ChatAnswer);
  fixture.componentRef.setInput('answer', answer);
  fixture.componentRef.setInput('places', placeFixtures);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

function textOf(element: Element | null | undefined): string {
  return element?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

/** Each card's texts, one space apart, in the order the page shows them. */
function cards(element: HTMLElement): string[] {
  return [...element.querySelectorAll('li')].map((card) => {
    const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    while (walker.nextNode()) texts.push(textOf(walker.currentNode as Element));
    return texts.filter(Boolean).join(' ');
  });
}

describe('ChatAnswer', () => {
  it("shows the AI's sentence, then the places as cards numbered in the answer's order", async () => {
    const element = await render({
      sentence: 'Start on the sand, then the view.',
      stops: ['test-beach', 'test-lookout'],
    });

    expect(textOf(element.querySelector('p'))).toBe(
      'Start on the sand, then the view.',
    );
    const first = element.querySelector('li');
    expect(first?.querySelector('img')?.getAttribute('src')).toBe(
      'places/test-beach.webp',
    );
    expect(first?.querySelector('img')?.alt).toBe('Test beach');
    expect(first?.querySelector('h2')?.textContent?.trim()).toBe('Test beach');
    expect(
      [...element.querySelectorAll('li:first-child dd')].map((fact) =>
        fact.textContent?.trim(),
      ),
    ).toEqual(['Half a day', 'Summer', 'Paid']);
    expect(cards(element)).toEqual([
      '1 Beach Test beach Sand for testing. Time to plan Half a day Best seasons Summer Cost Paid',
      '2 Lookout Test lookout A view to test.',
    ]);
  });

  it('shows the cards alone when the answer has no sentence', async () => {
    const element = await render({ stops: ['test-lookout'] });

    expect(element.querySelectorAll('section > p')).toHaveLength(0);
    expect(cards(element)).toEqual(['1 Lookout Test lookout A view to test.']);
  });

  it('shows our own French name and why go on a French page', async () => {
    const element = await render({ stops: ['test-lookout'] }, 'fr');

    expect(cards(element)).toEqual([
      '1 Belvédère Belvédère test Une vue à tester.',
    ]);
  });

  it.each([
    ['en', ['/en/places/test-beach', '/en/places/test-lookout']],
    ['fr', ['/fr/lieux/test-beach', '/fr/lieux/test-lookout']],
  ] as const)(
    "links each card to its place's own page, in the page's language (%s)",
    async (language, paths) => {
      const element = await render(
        { stops: ['test-beach', 'test-lookout'] },
        language,
      );

      expect(
        [...element.querySelectorAll('li a')].map((link) =>
          link.getAttribute('href'),
        ),
      ).toEqual(paths);
    },
  );

  it('drops a place the page does not know and numbers the others from 1', async () => {
    const element = await render({
      sentence: 'Climb for the view.',
      stops: ['published-since-the-last-publish', 'test-lookout'],
    });

    expect(cards(element)).toEqual(['1 Lookout Test lookout A view to test.']);
  });

  it.each([
    ['no place', { stops: [] }],
    [
      'only places the page does not know',
      {
        sentence: 'Have a coffee there.',
        stops: ['published-since-the-last-publish'],
      },
    ],
  ])('says in fixed words that no place fits, with %s', async (_, answer) => {
    const element = await render(answer);

    expect(cards(element)).toEqual([]);
    expect(textOf(element)).toBe(
      'No place on Détour fits that yet. Try asking another way.',
    );
  });

  it('says in French that no place fits on a French page', async () => {
    const element = await render({ stops: [] }, 'fr');

    expect(textOf(element)).toBe(
      'Aucun lieu de Détour ne correspond encore. Essayez de demander autrement.',
    );
  });
});
