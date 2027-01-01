import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { languageRoutes } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { FLAGS_FILE } from '@detour/shared/feature-flags/data-access';
import { CONTACT_BOX } from '@detour/website/about/data-access';
import { aboutRoutes } from './about.routes';

describe('Contact from About', () => {
  const send = vi.fn();
  beforeEach(() => send.mockReset());
  async function setup(flags: unknown = { contact: true }, url = '/en/about') {
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting('en'),
        provideRouter(
          languageRoutes([
            { path: '', pathMatch: 'full', children: [] },
            { path: 'about', children: aboutRoutes },
            { path: 'a-propos', children: aboutRoutes },
          ]),
        ),
        { provide: FLAGS_FILE, useValue: Promise.resolve(flags) },
        { provide: CONTACT_BOX, useValue: { send } },
      ],
    });
    const harness = await RouterTestingHarness.create(url);
    const settle = () => harness.fixture.whenStable();
    await settle();
    const root = harness.fixture.nativeElement as HTMLElement;
    function field<T extends keyof HTMLElementTagNameMap>(tag: T) {
      const element = root.querySelector(tag);
      if (!element) throw new Error('Missing ' + tag);
      return element;
    }
    const message = () => field('textarea');
    const email = () => field('input');
    const button = () => field('button');
    function fill(
      field: HTMLTextAreaElement | HTMLInputElement,
      value: string,
    ) {
      field.value = value;
      field.dispatchEvent(new Event('input'));
    }
    function write() {
      fill(message(), ' Hello ');
      fill(email(), 'marie@example.com');
    }
    async function go(path: string) {
      await harness.navigateByUrl(path);
      await settle();
    }
    return { root, message, email, button, fill, write, settle, go };
  }
  it.each([{ contact: false }, {}, { contact: 1 }])(
    'keeps the GitHub link alone when hidden (%j)',
    async (flags) => {
      const { root } = await setup(flags);
      expect(root.querySelector('form')).toBeNull();
      expect(root.querySelector('a[href*="github.com"]')).toBeTruthy();
    },
  );
  it.each([
    [
      '/en/about',
      'We keep your email only to answer you.',
      'Send',
      'Email address',
    ],
    [
      '/fr/a-propos',
      'Nous gardons votre courriel uniquement pour vous répondre.',
      'Envoyer',
      'Adresse courriel',
    ],
  ])(
    'explains the two required fields and the human check on %s',
    async (url, privacy, submit, label) => {
      const { root, email, message, button } = await setup(
        { contact: true },
        url,
      );
      expect(root.textContent).toContain(privacy);
      expect(root.textContent).toContain('Cloudflare Turnstile');
      expect(
        root.querySelector(
          'a[href="https://www.cloudflare.com/privacypolicy/"]',
        ),
      ).toBeTruthy();
      expect(root.querySelectorAll('input,textarea')).toHaveLength(2);
      expect(message().maxLength).toBe(2000);
      expect(email().labels?.[0].textContent).toContain(label);
      expect(button().textContent?.trim()).toBe(submit);
    },
  );
  it('explains each error, focuses the first one and sends nothing', async () => {
    const { root, button, email, message, fill, settle } = await setup();
    fill(message(), '  ');
    button().click();
    await settle();
    expect(document.activeElement).toBe(message());
    expect(root.textContent).toContain('Write a message');
    expect(root.textContent).toContain('Enter your email address');
    fill(message(), 'Hi');
    button().click();
    await settle();
    expect(document.activeElement).toBe(email());
    expect(email().getAttribute('aria-invalid')).toBe('true');
    const descriptions = email()
      .getAttribute('aria-describedby')
      ?.split(' ')
      .map((id) => document.getElementById(id));
    expect(descriptions?.[0]?.getAttribute('role')).toBe('alert');
    expect(descriptions?.[0]?.textContent).toContain(
      'Enter your email address',
    );
    expect(descriptions?.[1]?.textContent).toContain('only to answer you');
    fill(email(), 'marie@exemple');
    button().click();
    await settle();
    expect(root.textContent).toContain('Enter a valid email address');
    expect(send).not.toHaveBeenCalled();
  });
  it('counts down only the last 19 characters', async () => {
    const { root, fill, message, settle } = await setup();
    for (const left of [20, 19, 1, 0]) {
      fill(message(), 'a'.repeat(2000 - left));
      await settle();
      expect(root.textContent?.includes('Characters left')).toBe(left < 20);
      if (left < 20)
        expect(root.textContent).toContain('Characters left · ' + left);
    }
  });
  it.each([
    ['failed', 'We couldn’t send your message'],
    ['tooMany', 'You can write again tomorrow'],
    ['disabled', 'Contact is unavailable'],
  ])('keeps the draft and permits retry after %s', async (result, text) => {
    const { root, write, button, settle, message, email } = await setup();
    if (result === 'failed') send.mockRejectedValueOnce(new Error('offline'));
    else send.mockResolvedValueOnce(result);
    write();
    button().click();
    await settle();
    expect(root.querySelector('[role=alert]')?.textContent).toContain(text);
    expect(message().value).toBe(' Hello ');
    expect(email().value).toBe('marie@example.com');
    send.mockResolvedValueOnce('saved');
    button().click();
    await settle();
    expect(root.textContent).toContain('Thanks!');
  });
  it('sends once, thanks the visitor and clears the draft after success', async () => {
    const { root, write, button, settle, go, message, email } = await setup();
    let finish!: (value: string) => void;
    send.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    write();
    button().click();
    button().click();
    await settle();
    expect(button().disabled).toBe(true);
    expect(button().textContent).toContain('Sending…');
    expect(send).toHaveBeenCalledExactlyOnceWith({
      message: 'Hello',
      email: 'marie@example.com',
    });
    finish('saved');
    await Promise.resolve();
    await settle();
    expect(root.querySelector('form')).toBeNull();
    expect(root.textContent).toContain('Thanks!');
    await go('/en');
    await go('/en/about');
    expect(message().value).toBe('');
    expect(email().value).toBe('');
  });
  it('keeps both fields through a language switch and a trip to the map', async () => {
    const { write, go, message, email, button } = await setup();
    write();
    await go('/fr/a-propos');
    expect(button().textContent).toContain('Envoyer');
    expect(message().value).toBe(' Hello ');
    await go('/fr');
    await go('/fr/a-propos');
    expect(message().value).toBe(' Hello ');
    expect(email().value).toBe('marie@example.com');
  });

  it('shows the outcome in the current language even after switching during a send', async () => {
    const { root, write, button, settle, go } = await setup();
    let finish!: (value: string) => void;
    send.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    write();
    button().click();
    await settle();
    await go('/fr/a-propos');
    expect(button().disabled).toBe(true);
    finish('saved');
    await Promise.resolve();
    await settle();
    expect(root.textContent).toContain(
      'Merci ! Nous avons reçu votre message.',
    );
  });
});
