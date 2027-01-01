import { Component, input, signal } from '@angular/core';
import { CHAT_ACCOUNT, CHAT_BOX } from '@detour/website/chat/data-access';
import { ChatAccessRefused } from '@detour/website/chat/application';
import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { PageHead, SITE_URL } from '@detour/shared/page-head';
import {
  AskTheChat,
  ChatLimitReached,
  type ChatCredentials,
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
import { ChatConversation } from '../chat-conversation';
import { ChatPage } from './chat-page';

const lookout: ChatReply = {
  sentence: 'Climb for the view.',
  stops: ['test-lookout'],
};
const beach: ChatReply = { sentence: 'Then cool off.', stops: ['test-beach'] };

@Component({ template: '<button>Sign in</button>' })
class FakeInvitation {
  readonly context = input('suggestion');
}

/** /chat as the page reaches it: it answers `replies` in turn, or fails. */
class FakeChat {
  readonly credentials: ChatCredentials[] = [];
  readonly session = signal<
    { key: symbol; accessToken: string } | 'expired' | null
  >({ key: Symbol(), accessToken: 'visitor-token' });
  readonly checkVisitor = vi
    .fn<(token: string) => Promise<void>>()
    .mockResolvedValue(undefined);
  readonly account = {
    invitation: FakeInvitation,
    session: this.session,
    expire: () => this.session.set('expired'),
  };

  readonly asked: ChatRequest[] = [];
  private readonly waiting: {
    answer: (reply: ChatReply) => void;
    fail: (error: Error) => void;
    planning?: () => void;
    write?: (sentence: string) => void;
  }[] = [];

  checkCode = vi
    .fn<(code: string) => Promise<void>>()
    .mockResolvedValue(undefined);
  constructor(private readonly replies: ChatReply[] = []) {}

  ask = (
    request: ChatRequest,
    credentials: ChatCredentials,
    write?: (sentence: string) => void,
    planning?: () => void,
  ): Promise<ChatReply> => {
    this.asked.push(request);
    this.credentials.push(credentials);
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
    privateChat = false,
    conversation = new ChatConversation(),
    account = Promise.resolve(privateChat ? null : chat.account),
    language = 'en' as Language,
    places = new InMemoryPlaceRepository(placeFixtures) as PlaceRepository,
  } = {},
) {
  await TestBed.configureTestingModule({
    imports: [ChatPage],
    providers: [
      provideI18nTesting(language),
      provideRouter([]),
      {
        provide: CHAT_ACCOUNT,
        useValue: account,
      },
      { provide: ChatConversation, useValue: conversation },
      { provide: CHAT_BOX, useValue: chat },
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
      'dailyLimit',
      'You’ve reached 50 messages today. Try again after midnight Montréal time.',
    ],
    [
      'fr',
      'dailyLimit',
      'Vous avez atteint la limite de 50 messages pour aujourd’hui. Réessayez après minuit, heure de Montréal.',
    ],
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

  it('lets the tester edit and retry a daily refusal on the same page', async () => {
    const chat = new FakeChat();
    const page = await setUp(chat);
    await page.ask('a walk');
    chat.fail(new ChatLimitReached('dailyLimit'));
    await settle(page.fixture);

    expect(page.field().disabled).toBe(false);
    expect(page.field().readOnly).toBe(false);
    await page.ask('a walk near Sutton');
    expect(chat.asked[1]?.conversation).toEqual([
      { from: 'visitor', text: 'a walk near Sutton' },
    ]);
    chat.answer(lookout);
    await settle(page.fixture);
    expect(page.element.querySelector('[role="alert"]')).toBeNull();
    expect(exchanges(page.element)).toHaveLength(1);
  });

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

describe('visitor chat', () => {
  afterEach(() => localStorage.clear());

  it.each([
    ['fr', 'accès payant', 'Explorer la carte gratuite'],
    ['en', 'paid access', 'Explore the free map'],
  ] as const)(
    'explains payment in %s before and after sign-in and ignores remembered tester codes',
    async (language, words, link) => {
      localStorage.setItem('detour.chat.code', 'saved');
      const chat = new FakeChat();
      chat.session.set(null);
      const page = await setUp(chat, { language });
      const checkClosed = () => {
        expect(textsOf(page.element)).toContain(words);
        const map = page.element.querySelector('a');
        expect(map?.getAttribute('href')).toBe('/' + language);
        expect(map?.textContent?.trim()).toBe(link);
        expect(page.field()).toBeNull();
        expect(page.element.querySelector('#chat-code')).toBeNull();
      };
      checkClosed();
      expect(textsOf(page.element)).toContain('Sign in');
      expect(chat.checkVisitor).not.toHaveBeenCalled();
      chat.checkVisitor.mockRejectedValueOnce(
        new ChatAccessRefused('paymentRequired'),
      );
      chat.session.set({ key: Symbol(), accessToken: 'unpaid' });
      await settle(page.fixture);
      checkClosed();
      expect(document.activeElement).toBe(
        page.element.querySelector('[role="status"]'),
      );
      expect(chat.checkVisitor).toHaveBeenCalledWith(
        'unpaid',
        expect.anything(),
      );
      expect(chat.checkCode).not.toHaveBeenCalled();
      expect(localStorage.getItem('detour.chat.code')).toBe('saved');
      expect(chat.asked).toEqual([]);
    },
  );

  it('does not suggest a tester code while account settings are loading', async () => {
    const page = await setUp(new FakeChat(), {
      account: new Promise(() => undefined),
    });
    expect(textsOf(page.element)).toContain('Checking your access');
    expect(page.element.querySelector('input')).toBeNull();
  });

  it('expires the session if the server rejects it on entry', async () => {
    const chat = new FakeChat();
    chat.checkVisitor.mockRejectedValueOnce(
      new ChatAccessRefused('signInRequired'),
    );
    const page = await setUp(chat);
    expect(textsOf(page.element)).toContain('Your session expired');
    expect(page.field()).toBeNull();
    expect(chat.checkCode).not.toHaveBeenCalled();
  });

  it('keeps a private conversation out of visitor messages on the same device', async () => {
    localStorage.setItem('detour.chat.code', 'saved');
    const chat = new FakeChat([lookout, beach]);
    const conversation = new ChatConversation();
    const trial = await setUp(chat, { privateChat: true, conversation });
    await trial.ask('Private walk');
    trial.fixture.destroy();
    TestBed.resetTestingModule();
    const paid = await setUp(chat, { conversation });
    expect(exchanges(paid.element)).toEqual([]);
    await paid.ask('My swim');
    expect(chat.credentials).toEqual([
      { code: 'saved' },
      { accessToken: 'visitor-token' },
    ]);
    expect(chat.asked.at(-1)?.conversation).toEqual([
      { from: 'visitor', text: 'My swim' },
    ]);
  });

  it('retries an unavailable check without sending a question', async () => {
    const chat = new FakeChat();
    chat.checkVisitor.mockRejectedValueOnce(new Error('offline'));
    const page = await setUp(chat);
    expect(page.field()).toBeNull();
    expect(textsOf(page.element)).toContain('Retry');
    let allow!: () => void;
    chat.checkVisitor.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          allow = resolve;
        }),
    );
    page.element.querySelector('button')?.click();
    page.fixture.detectChanges();
    await vi.waitFor(() => expect(chat.checkVisitor).toHaveBeenCalledTimes(2));
    page.fixture.detectChanges();
    expect(textsOf(page.element)).toContain('Checking your access');
    expect(page.element.querySelector('[role="alert"]')).toBeNull();
    allow();
    await settle(page.fixture);
    expect(page.field()).toBeTruthy();
    expect(chat.asked).toEqual([]);
  });

  it.each(['signInRequired', 'paymentRequired'] as const)(
    'closes a conversation on %s without resending or entering the trial',
    async (reason) => {
      const chat = new FakeChat([lookout]);
      const page = await setUp(chat);
      await page.ask('A walk');
      await page.ask('And coffee');
      chat.fail(new ChatAccessRefused(reason));
      await settle(page.fixture);
      expect(page.field()).toBeNull();
      expect(textsOf(page.element)).toContain(
        reason === 'signInRequired' ? 'Sign in' : 'paid access',
      );
      expect(textsOf(page.element)).not.toContain('A walk');
      expect(chat.credentials).toEqual([
        { accessToken: 'visitor-token' },
        { accessToken: 'visitor-token' },
      ]);
      expect(chat.checkCode).not.toHaveBeenCalled();
    },
  );

  it('keeps the field while checking a renewed token', async () => {
    const chat = new FakeChat();
    const key = Symbol();
    chat.session.set({ key, accessToken: 'old' });
    const page = await setUp(chat);
    const field = page.field();
    let allow!: () => void;
    chat.checkVisitor.mockReturnValueOnce(
      new Promise<void>((resolve) => (allow = resolve)),
    );
    chat.session.set({ key, accessToken: 'new' });
    page.fixture.detectChanges();
    expect(page.field()).toBe(field);
    allow();
    await settle(page.fixture);
  });

  it('keeps the question and history during renewal after sleep', async () => {
    const chat = new FakeChat([lookout]);
    const key = Symbol();
    chat.session.set({ key, accessToken: 'old' });
    chat.account.expire = vi.fn();
    const page = await setUp(chat);
    await page.ask('A walk');
    await page.ask('Coffee');
    chat.fail(new ChatAccessRefused('signInRequired'));
    await settle(page.fixture);
    chat.session.set({ key, accessToken: 'new' });
    await settle(page.fixture);
    expect(exchanges(page.element)).toHaveLength(1);
    expect(page.field().value).toBe('Coffee');
  });

  it('finishes an answer across a token renewal for the same visitor', async () => {
    const chat = new FakeChat();
    const key = Symbol();
    chat.session.set({ key, accessToken: 'old' });
    const page = await setUp(chat);
    await page.ask('A walk');
    chat.session.set({ key, accessToken: 'new' });
    await settle(page.fixture);
    chat.answer(lookout);
    await settle(page.fixture);
    expect(page.send().disabled).toBe(false);
    expect(exchanges(page.element)).toHaveLength(1);
  });

  it('keeps a late answer and a draft out of the next account', async () => {
    const chat = new FakeChat([lookout]);
    const page = await setUp(chat);
    await page.ask('Private walk');
    await page.ask('Private follow-up');
    chat.session.set(null);
    await settle(page.fixture);
    expect(page.field()).toBeNull();
    chat.session.set({ key: Symbol(), accessToken: 'other' });
    await settle(page.fixture);
    chat.answer(beach);
    await settle(page.fixture);
    expect(exchanges(page.element)).toEqual([]);
    expect(page.field().value).toBe('');
    await page.ask('New visit');
    expect(chat.asked.at(-1)?.conversation).toEqual([
      { from: 'visitor', text: 'New visit' },
    ]);
  });
});

describe('invited testers', () => {
  afterEach(() => localStorage.clear());
  it('starts fresh for another tester even with a reply still pending', async () => {
    localStorage.setItem('detour.chat.code', 'first');
    const chat = new FakeChat([lookout]);
    const page = await setUp(chat, { privateChat: true });
    await page.ask('Private walk');
    await page.ask('Private follow-up');
    page.fixture.destroy();
    localStorage.setItem('detour.chat.code', 'second');
    const next = await open();
    expect(textsOf(next.element)).not.toContain('Private');
    chat.answer(lookout);
    await settle(next.fixture);
    expect(textsOf(next.element)).not.toContain('Private');
    expect(next.field().value).toBe('');
  });
  it('leaves another tab’s newly saved code alone', async () => {
    localStorage.setItem('detour.chat.code', 'first');
    const chat = new FakeChat();
    const page = await setUp(chat, { privateChat: true });
    await page.ask('Walk');
    localStorage.setItem('detour.chat.code', 'second');
    chat.fail(new ChatAccessRefused());
    await settle(page.fixture);
    expect(localStorage.getItem('detour.chat.code')).toBe('second');
  });
  it('clears public chat too when public access ends', async () => {
    const chat = new FakeChat([lookout]);
    const page = await setUp(chat);
    await page.ask('Public walk');
    await page.ask('Follow-up');
    chat.fail(new ChatAccessRefused());
    await settle(page.fixture);
    page.fixture.destroy();
    const next = await open();
    expect(textsOf(next.element)).not.toContain('Public walk');
  });
  it('reports a pending refusal after returning from a place', async () => {
    localStorage.setItem('detour.chat.code', 'first');
    const chat = new FakeChat();
    const page = await setUp(chat, { privateChat: true });
    await page.ask('Walk');
    page.fixture.destroy();
    const next = await open();
    chat.fail(new ChatAccessRefused());
    await settle(next.fixture);
    expect(textsOf(next.element)).toContain('Invalid code');
    expect(next.field()).toBeNull();
  });
  it('ignores a delayed check from a page that has closed', async () => {
    localStorage.setItem('detour.chat.code', 'first');
    const chat = new FakeChat();
    let finish: () => void = () => undefined;
    chat.checkCode.mockImplementationOnce(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    const page = await setUp(chat, { privateChat: true });
    page.fixture.destroy();
    localStorage.setItem('detour.chat.code', 'second');
    const next = await open();
    finish();
    await settle(next.fixture);
    expect(localStorage.getItem('detour.chat.code')).toBe('second');
  });
  it('keeps a saved code through a temporary outage but forgets a revoked one on return', async () => {
    localStorage.setItem('detour.chat.code', 'saved');
    const chat = new FakeChat();
    chat.checkCode.mockRejectedValueOnce(new Error('offline'));
    const page = await setUp(chat, { privateChat: true });
    expect(page.field()).toBeNull();
    expect(localStorage.getItem('detour.chat.code')).toBe('saved');
    page.element
      .querySelector<HTMLButtonElement>('button[type=button]')
      ?.click();
    await settle(page.fixture);
    expect(page.field()).toBeTruthy();
    page.fixture.destroy();
    chat.checkCode.mockRejectedValueOnce(new ChatAccessRefused());
    const next = await open();
    expect(next.field()).toBeNull();
    expect(localStorage.getItem('detour.chat.code')).toBeNull();
    expect(textsOf(next.element)).toContain('Invalid code');
  });
  it.each(['en', 'fr'] as const)(
    'checks before entering, remembers, and clears the conversation on refusal in %s',
    async (language) => {
      const chat = new FakeChat([lookout]);
      const page = await setUp(chat, { privateChat: true, language });
      expect(page.field()).toBeNull();
      const submit = async (code: string) => {
        const input = page.element.querySelector(
          '#chat-code',
        ) as HTMLInputElement;
        input.value = code;
        input.form?.dispatchEvent(new Event('submit'));
        await settle(page.fixture);
      };
      chat.checkCode.mockRejectedValueOnce(new ChatAccessRefused());
      await submit('wrong');
      const error = page.element.querySelector('[role=alert]')?.textContent;
      expect(error).toContain(language === 'en' ? 'Invalid' : 'invalide');
      expect(localStorage.length).toBe(0);
      await submit('active');
      expect(chat.checkCode).toHaveBeenLastCalledWith(
        'active',
        expect.any(AbortSignal),
      );
      await page.ask('Walk');
      page.fixture.destroy();
      const next = await open();
      expect(chat.checkCode).toHaveBeenCalledTimes(3);
      expect(textsOf(next.element)).toContain('Walk');
      await next.ask('Another walk');
      chat.fail(new ChatAccessRefused());
      await settle(next.fixture);
      expect(next.field()).toBeNull();
      expect(localStorage.length).toBe(0);
      expect(next.element.querySelector('[role=alert]')?.textContent).toBe(
        error,
      );
      const input = next.element.querySelector(
        '#chat-code',
      ) as HTMLInputElement;
      input.value = 'other';
      input.form?.dispatchEvent(new Event('submit'));
      await settle(next.fixture);
      expect(next.field().value).toBe('');
      expect(textsOf(next.element)).not.toContain('Walk');
    },
  );
});
