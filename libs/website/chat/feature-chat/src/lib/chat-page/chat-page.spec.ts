import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { PageHead, SITE_URL } from '@detour/shared/page-head';
import {
  AskTheChat,
  ChatLimitReached,
  type ChatReply,
  type ChatRequest,
} from '@detour/website/chat/application';
import {
  InMemoryPlaceRepository,
  placeFixtures,
} from '@detour/website/places/adapters/testing';
import {
  ListPlaces,
  type PlaceRepository,
} from '@detour/website/places/application';
import { ChatPage } from './chat-page';

const lookout: ChatReply = {
  sentence: 'Climb for the view.',
  stops: ['test-lookout'],
};
const beach: ChatReply = { sentence: 'Then cool off.', stops: ['test-beach'] };

/** /chat as the page reaches it: it answers `replies` in turn, or fails. */
class FakeChat {
  readonly asked: ChatRequest[] = [];
  private readonly waiting: {
    answer: (reply: ChatReply) => void;
    fail: (error: Error) => void;
    planning?: () => void;
    write?: (sentence: string) => void;
  }[] = [];

  constructor(private readonly replies: ChatReply[] = []) {}

  ask = (
    request: ChatRequest,
    write?: (sentence: string) => void,
    planning?: () => void,
  ): Promise<ChatReply> => {
    this.asked.push(request);
    const reply = this.replies.shift();
    if (reply) return Promise.resolve(reply);
    return new Promise((answer, fail) =>
      this.waiting.push({ answer, fail, write, planning }),
    );
  };

  plan(): void {
    this.waiting[0]?.planning?.();
  }

  /** Writes the start of an answer to the message still waiting. */
  write(sentence: string): void {
    this.waiting[0]?.write?.(sentence);
  }

  /** Answers the message still waiting. */
  answer(reply: ChatReply): void {
    this.waiting.shift()?.answer(reply);
  }

  /** Lets the message still waiting get no answer. */
  fail(error = new Error('/chat is out of reach')): void {
    this.waiting.shift()?.fail(error);
  }
}

async function setUp(
  chat: FakeChat,
  {
    language = 'en' as Language,
    places = new InMemoryPlaceRepository(placeFixtures) as PlaceRepository,
  } = {},
) {
  await TestBed.configureTestingModule({
    imports: [ChatPage],
    providers: [
      provideI18nTesting(language),
      provideRouter([]),
      { provide: SITE_URL, useValue: 'https://detour.test' },
      { provide: AskTheChat, useValue: new AskTheChat(chat) },
      { provide: ListPlaces, useValue: new ListPlaces(places) },
    ],
  }).compileComponents();
  return open();
}

/** The chat page, drawn once more in the same visit. */
async function open() {
  const fixture = TestBed.createComponent(ChatPage);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  const field = () =>
    element.querySelector<HTMLInputElement>(
      'input[type="text"]',
    ) as HTMLInputElement;
  const send = () =>
    element.querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    ) as HTMLButtonElement;
  return {
    fixture,
    element,
    field,
    send,
    /** Types `text` and sends it, as the visitor would. */
    async ask(text: string) {
      field().value = text;
      field().dispatchEvent(new Event('input'));
      // A browser draws the page between a key and Enter.
      await fixture.whenStable();
      element.querySelector('form')?.dispatchEvent(new Event('submit'));
      await settle(fixture);
    },
  };
}

/** Once every answer that has come is on the page. */
async function settle(fixture: { whenStable(): Promise<unknown> }) {
  await new Promise((resolve) => setTimeout(resolve));
  await fixture.whenStable();
}

/** The texts of `element`, one space apart, in the order the page shows them. */
function textsOf(element: Element): string {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  while (walker.nextNode()) {
    texts.push(
      walker.currentNode.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    );
  }
  return texts.filter(Boolean).join(' ');
}

/** Each exchange as the page shows it, oldest first. */
function exchanges(element: HTMLElement): string[] {
  return [...element.querySelectorAll('article')].map(textsOf);
}

describe('ChatPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it.each([
    ['en', 'Plan your day', 'Describe the day you want', 'Send'],
    [
      'fr',
      'Planifiez votre journée',
      'Décrivez la journée que vous voulez',
      'Envoyer',
    ],
  ] as const)(
    'shows its fixed words in %s',
    async (language, title, label, send) => {
      const page = await setUp(new FakeChat(), { language });

      expect(page.element.querySelector('h1')?.textContent?.trim()).toBe(title);
      const labelOfField = page.element.querySelector(
        `label[for="${page.field().id}"]`,
      );
      expect(labelOfField?.textContent?.trim()).toBe(label);
      expect(page.send().textContent?.trim()).toBe(send);
    },
  );

  it.each([
    [
      'en',
      {
        title: 'Plan your day',
        description:
          'Describe the day you want and get places of the map, in the order to visit them.',
        noindex: true,
      },
    ],
    [
      'fr',
      {
        title: 'Planifiez votre journée',
        description:
          'Décrivez la journée que vous voulez et recevez des lieux de la carte, dans l’ordre de visite.',
        noindex: true,
      },
    ],
  ] as const)(
    'names the page in its language for the browser tab, and asks search engines not to list it (%s)',
    async (language, head) => {
      await setUp(new FakeChat(), { language });

      expect(TestBed.inject(PageHead).page()).toEqual(head);
    },
  );

  it.each([
    [
      'en',
      'Answers come from Claude, an AI made by Anthropic. What you write leaves Canada. Please leave out personal details.',
    ],
    [
      'fr',
      'Les réponses viennent de Claude, une IA d’Anthropic. Ce que vous écrivez sort du Canada. N’écrivez pas de renseignements personnels.',
    ],
  ] as const)(
    'says who answers, and where what the visitor types goes (%s)',
    async (language, whoAnswers) => {
      const { element } = await setUp(new FakeChat(), { language });

      expect(textsOf(element.querySelector('form') as Element)).toContain(
        whoAnswers,
      );
    },
  );

  it('sends what the visitor typed, in the page language, and shows the answer under it', async () => {
    const chat = new FakeChat([lookout]);
    const page = await setUp(chat, { language: 'fr' });

    await page.ask('a walk');

    expect(chat.asked).toEqual([
      { locale: 'fr', conversation: [{ from: 'visitor', text: 'a walk' }] },
    ]);
    expect(exchanges(page.element)).toEqual([
      'a walk Climb for the view. 1 Belvédère Belvédère test Une vue à tester.',
    ]);
    expect(page.field().value).toBe('');
  });

  it('sends a follow-up with the whole conversation, and shows its answer below the first', async () => {
    const chat = new FakeChat([lookout, beach]);
    const page = await setUp(chat);

    await page.ask('a walk');
    await page.ask('and a swim');

    expect(chat.asked[1]?.conversation).toEqual([
      { from: 'visitor', text: 'a walk' },
      {
        from: 'chat',
        sentence: 'Climb for the view.',
        stops: ['test-lookout'],
      },
      { from: 'visitor', text: 'and a swim' },
    ]);
    expect(exchanges(page.element)).toEqual([
      'a walk Climb for the view. 1 Lookout Test lookout A view to test.',
      'and a swim Then cool off. 1 Beach Test beach Sand for testing. Time to plan Half a day Best seasons Summer Cost Paid',
    ]);
  });

  it.each([
    ['en', 'Finding places for your day…'],
    ['fr', 'Je cherche des lieux pour votre journée…'],
  ] as const)(
    'shows the message at once, then the answer as it is written, then its places (%s)',
    async (language, coming) => {
      const chat = new FakeChat();
      const page = await setUp(chat, { language });

      await page.ask('a walk');
      expect(exchanges(page.element)).toEqual([`a walk ${coming}`]);
      expect(page.element.querySelector('[role="status"] .sr-only')).toBeNull();
      expect(page.field().value).toBe('');
      expect(page.field().readOnly).toBe(true);

      chat.plan();
      await settle(page.fixture);
      expect(exchanges(page.element)).toEqual([
        language === 'fr'
          ? 'a walk Je prépare votre itinéraire…'
          : 'a walk Planning your itinerary…',
      ]);
      chat.write('Climb for');
      await settle(page.fixture);
      expect(exchanges(page.element)).toEqual(['a walk Climb for']);
      chat.write('Climb for the');
      await settle(page.fixture);
      expect(exchanges(page.element)).toEqual(['a walk Climb for the']);

      chat.answer(lookout);
      await settle(page.fixture);
      expect(exchanges(page.element)).toHaveLength(1);
      expect(exchanges(page.element)[0]).toMatch(
        /^a walk Climb for the view\. 1 /,
      );
      expect(page.field().readOnly).toBe(false);
    },
  );

  it.each([true, false])(
    'paces the words before showing cards only when motion is welcome (%s)',
    async (motion) => {
      const chat = new FakeChat();
      const page = await setUp(chat);
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches:
          query === '(prefers-reduced-motion: no-preference)'
            ? motion
            : !motion,
      }));
      await page.ask('a walk');
      chat.answer(lookout);
      await settle(page.fixture);
      const cards = () => page.element.querySelectorAll('dt-chat-answer li');
      if (motion) {
        expect(exchanges(page.element)).toEqual(['a walk Climb']);
        expect(cards()).toHaveLength(0);
        await vi.waitFor(() => expect(cards()).toHaveLength(1));
      } else {
        expect(cards()).toHaveLength(1);
      }
    },
  );

  it('still shows the answer on its way when the visitor leaves and comes back', async () => {
    const chat = new FakeChat();
    const page = await setUp(chat);
    await page.ask('a walk');
    page.fixture.destroy();

    const again = await open();
    expect(again.send().disabled).toBe(true);
    chat.write('Climb');
    await settle(again.fixture);
    expect(exchanges(again.element)).toEqual(['a walk Climb']);

    chat.answer(lookout);
    await settle(again.fixture);
    expect(exchanges(again.element)).toHaveLength(1);
    expect(again.send().disabled).toBe(false);
  });

  it('says no answer came when it fails after the visitor left and came back', async () => {
    const chat = new FakeChat();
    const page = await setUp(chat);
    await page.ask('a walk');
    page.fixture.destroy();
    const again = await open();

    chat.fail();
    await settle(again.fixture);

    expect(
      again.element.querySelector('[role="alert"]')?.textContent?.trim(),
    ).toBe('No answer for now. Try again in a moment.');
    expect(again.field().value).toBe('a walk');
  });

  it('keeps the conversation when the visitor comes back to the page, and keeps it nowhere else', async () => {
    const page = await setUp(new FakeChat([lookout]));
    await page.ask('a walk');
    page.fixture.destroy();

    const again = await open();

    expect(exchanges(again.element)).toEqual([
      'a walk Climb for the view. 1 Lookout Test lookout A view to test.',
    ]);
    expect(localStorage.length + sessionStorage.length).toBe(0);
  });

  it('sends nothing for an empty message', async () => {
    const chat = new FakeChat([lookout]);
    const page = await setUp(chat);

    await page.ask('   ');

    expect(chat.asked).toEqual([]);
  });

  it('takes no second message while one is waiting for its answer', async () => {
    const chat = new FakeChat();
    const page = await setUp(chat);

    await page.ask('a walk');
    expect(page.send().disabled).toBe(true);
    await page.ask('and a swim');
    chat.answer(lookout);
    await settle(page.fixture);

    expect(chat.asked).toHaveLength(1);
    expect(page.send().disabled).toBe(false);
  });

  it.each([
    ['en', 'No answer for now. Try again in a moment.'],
    ['fr', 'Pas de réponse pour l’instant. Réessayez dans un moment.'],
  ] as const)(
    'says so in fixed words (%s), and keeps the message in the field and the conversation as it was, when no answer comes',
    async (language, error) => {
      const chat = new FakeChat([lookout]);
      const page = await setUp(chat, { language });
      await page.ask('a walk');
      const before = exchanges(page.element);

      await page.ask('and a swim');
      chat.write('Then cool');
      chat.fail();
      await settle(page.fixture);

      expect(
        page.element.querySelector('[role="alert"]')?.textContent?.trim(),
      ).toBe(error);
      expect(page.field().value).toBe('and a swim');
      expect(exchanges(page.element)).toEqual(before);
    },
  );

  it.each([
    [
      'en',
      'overBudget',
      'This month’s limit is reached. Come back next month.',
    ],
    [
      'fr',
      'overBudget',
      'La limite de ce mois-ci est atteinte. Revenez le mois prochain.',
    ],
    [
      'en',
      'messageTooLong',
      'This message is too long. Keep it to 500 characters.',
    ],
    [
      'fr',
      'messageTooLong',
      'Ce message est trop long. Raccourcissez-le à 500 caractères.',
    ],
  ] as const)(
    'says which limit the chat reached (%s, %s), and keeps the message in the field',
    async (language, limit, words) => {
      const chat = new FakeChat();
      const page = await setUp(chat, { language });

      await page.ask('a walk');
      chat.fail(new ChatLimitReached(limit));
      await settle(page.fixture);

      expect(
        page.element.querySelector('[role="alert"]')?.textContent?.trim(),
      ).toBe(words);
      expect(page.field().value).toBe('a walk');
    },
  );

  it.each([
    ['en', 480, undefined],
    ['en', 481, '19 characters left'],
    ['en', 499, '1 character left'],
    ['fr', 481, 'Il reste 19 caractères'],
    ['fr', 500, 'Il reste 0 caractère'],
  ] as const)(
    'takes 500 characters a message, and says when only a few are left (%s, %i typed)',
    async (language, typed, left) => {
      const page = await setUp(new FakeChat(), { language });

      page.field().value = 'a'.repeat(typed);
      page.field().dispatchEvent(new Event('input'));
      await page.fixture.whenStable();

      expect(page.field().maxLength).toBe(500);
      const described = page.element.querySelector(
        `#${page.field().getAttribute('aria-describedby')}`,
      );
      expect(described?.textContent?.trim()).toBe(left);
    },
  );

  it('offers a new conversation when /chat says this one is full, and keeps what the visitor typed', async () => {
    const chat = new FakeChat([lookout]);
    const page = await setUp(chat);
    await page.ask('a walk');
    await page.ask('a swim');
    chat.fail(new ChatLimitReached('conversationFull'));
    await settle(page.fixture);

    expect(page.element.querySelector('form')).toBeNull();
    expect(page.element.querySelector('[role="alert"]')).toBeNull();
    page.element
      .querySelector<HTMLButtonElement>('[data-testid="chat-full"] button')
      ?.click();
    await settle(page.fixture);

    expect(exchanges(page.element)).toEqual([]);
    expect(page.field().value).toBe('a swim');
  });

  describe('with 9 messages answered', () => {
    const full = {
      en: 'This conversation has reached its 10 messages. New conversation',
      fr: 'Cette conversation a atteint sa limite de 10 messages. Nouvelle conversation',
    };
    const closing = (element: HTMLElement) => {
      const closed = element.querySelector('[data-testid="chat-full"]');
      return closed ? textsOf(closed) : undefined;
    };

    async function setUpWith9(chat: FakeChat, language: Language = 'en') {
      const page = await setUp(chat, { language });
      for (let sent = 0; sent < 9; sent++) {
        await page.ask('a walk');
        chat.answer(lookout);
        await settle(page.fixture);
      }
      return page;
    }

    it.each(['en', 'fr'] as const)(
      'shows the 10th answer, then says the conversation is full in place of the field, and still does when the visitor comes back (%s)',
      async (language) => {
        const chat = new FakeChat();
        const page = await setUpWith9(chat, language);
        expect(closing(page.element)).toBeUndefined();

        await page.ask('a swim');
        chat.answer(beach);
        await settle(page.fixture);

        for (const { element } of [page, await open()]) {
          expect(exchanges(element)).toHaveLength(10);
          expect(closing(element)).toBe(full[language]);
          expect(element.querySelector('form')).toBeNull();
        }
      },
    );

    it('lets the visitor send the 10th again when it got no answer', async () => {
      const chat = new FakeChat();
      const page = await setUpWith9(chat);

      await page.ask('a swim');
      chat.fail();
      await settle(page.fixture);

      expect(closing(page.element)).toBeUndefined();
      expect(page.field().value).toBe('a swim');
      expect(page.send().disabled).toBe(false);
    });

    it('starts a new conversation, without the messages of the full one', async () => {
      const chat = new FakeChat();
      const page = await setUpWith9(chat);
      document.body.append(page.element);
      await page.ask('a swim');
      chat.answer(beach);
      await settle(page.fixture);

      page.element
        .querySelector<HTMLButtonElement>('[data-testid="chat-full"] button')
        ?.click();
      await settle(page.fixture);

      expect(exchanges(page.element)).toEqual([]);
      expect(page.field().value).toBe('');
      expect(document.activeElement).toBe(page.field());
      await page.ask('a museum');
      expect(chat.asked.at(-1)?.conversation).toEqual([
        { from: 'visitor', text: 'a museum' },
      ]);
    });
  });

  it('takes the error away once the message is sent again and answered', async () => {
    const chat = new FakeChat();
    const page = await setUp(chat);
    await page.ask('a walk');
    chat.fail();
    await settle(page.fixture);

    await page.ask('a walk');
    chat.answer(lookout);
    await settle(page.fixture);

    expect(page.element.querySelector('[role="alert"]')).toBeNull();
    expect(exchanges(page.element)).toHaveLength(1);
  });

  it('says it cannot answer, and sends nothing, when the places of the map cannot be read', async () => {
    const places: PlaceRepository = {
      findAll: () => Promise.reject(new Error('data/places.json: 503')),
      findById: async () => undefined,
    };
    const chat = new FakeChat([lookout]);
    const page = await setUp(chat, { places });
    await settle(page.fixture);

    expect(
      page.element.querySelector('[role="alert"]')?.textContent?.trim(),
    ).toBe('No answer for now. Try again in a moment.');
    // No answer could show: nothing is sent, and the message stays.
    expect(page.send().disabled).toBe(true);
    await page.ask('a walk');
    expect(chat.asked).toEqual([]);
    expect(page.field().value).toBe('a walk');
  });

  it('shows an answer only once the places of the map have arrived', async () => {
    let arrive: () => void = () => undefined;
    const late = new InMemoryPlaceRepository(placeFixtures);
    const places: PlaceRepository = {
      findAll: () =>
        new Promise((resolve) => {
          arrive = () => void late.findAll().then(resolve);
        }),
      findById: (id) => late.findById(id),
    };
    const page = await setUp(new FakeChat([lookout]), { places });

    await page.ask('a walk');
    expect(page.element.textContent).not.toContain('No place on Détour');
    expect(exchanges(page.element)).toEqual([]);

    arrive();
    await settle(page.fixture);
    expect(exchanges(page.element)).toEqual([
      'a walk Climb for the view. 1 Lookout Test lookout A view to test.',
    ]);
  });
});
