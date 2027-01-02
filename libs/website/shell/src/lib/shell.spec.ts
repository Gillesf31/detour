import {
  CurrentVisitor,
  PasskeyRegistrationError,
} from '@detour/website/accounts/data-access';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { languageRoutes, provideI18n } from '@detour/shared/i18n';
import { showPageHead, SITE_URL } from '@detour/shared/page-head';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import { CARRIED_UNLOCKED_AREAS } from '@detour/website/places/data-access';
import { Shell } from './shell';

@Component({ template: 'Routed page' })
class RoutedPage {}

@Component({ template: 'Test beach' })
class PlacePage {
  constructor() {
    showPageHead(() => ({
      title: 'Test beach',
      description: 'Sand for testing.',
      image: 'places/test-beach.webp',
    }));
  }
}

@Component({ template: 'A form' })
class FormPage {
  constructor() {
    showPageHead(() => ({
      title: 'A form',
      description: 'Nothing to find here.',
      noindex: true,
    }));
  }
}

describe('Shell', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete document.documentElement.dataset['theme'];
    localStorage.clear();
  });

  /** The shell at `url`, carrying these unlocked areas. */
  async function render(
    url: string,
    unlocked: readonly string[] | null = ['Brome-Missisquoi'],
  ) {
    TestBed.configureTestingModule({
      providers: [
        provideI18nTesting('fr'),
        { provide: CARRIED_UNLOCKED_AREAS, useValue: unlocked },
        { provide: SITE_URL, useValue: 'https://detour.test' },
        provideRouter(
          languageRoutes([
            { path: '', component: RoutedPage },
            { path: 'places/beach', component: PlacePage },
            { path: 'lieux/beach', component: PlacePage },
            { path: 'form', component: FormPage },
          ]),
        ),
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    return fixture;
  }

  it('keeps the guide out of the map header', async () => {
    const fixture = await render('/fr');
    expect(
      fixture.nativeElement.querySelector('header > a[href="/fr/sorties"]'),
    ).toBeNull();
  });

  it.each([
    ['/en/places/beach', '/en'],
    ['/fr/lieux/beach', '/fr'],
  ])(
    'returns to the map in the same language when clicking the logo on %s',
    async (url, home) => {
      const fixture = await render(url);
      const header = fixture.nativeElement.querySelector(
        'header',
      ) as HTMLElement;
      const link = header.querySelector('h1')?.closest('a');
      expect(link?.getAttribute('href')).toBe(home);
      link
        ?.querySelector('svg')
        ?.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true }),
        );
      await fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe(home);
    },
  );

  async function browserTitle(url: string, unlocked: string[] | null) {
    TestBed.resetTestingModule();
    await render(url, unlocked);
    return TestBed.inject(Title).getTitle();
  }

  it('names unlocked areas in the browser title in the page language', async () => {
    expect(await browserTitle('/en', ['Brome-Missisquoi'])).toBe(
      'Discover Places in Brome-Missisquoi',
    );
    expect(await browserTitle('/fr', ['Brome-Missisquoi'])).toBe(
      'Lieux à découvrir : Brome-Missisquoi',
    );
    expect(
      await browserTitle('/en', ['Memphrémagog', 'Brome-Missisquoi']),
    ).toBe('Discover Places in Memphrémagog and Brome-Missisquoi');
  });

  it('shortens the browser title from four areas', async () => {
    const areas = ['Memphrémagog', 'Brome-Missisquoi', 'Acton', 'Coaticook'];
    expect(await browserTitle('/en', areas)).toBe(
      'Discover Places in Memphrémagog, Brome-Missisquoi and 2 more areas',
    );
    expect(await browserTitle('/fr', areas)).toBe(
      'Lieux à découvrir : Memphrémagog, Brome-Missisquoi et 2 autres territoires',
    );
  });

  it('asks for no text before the translations have loaded', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideI18n(),
        { provide: CARRIED_UNLOCKED_AREAS, useValue: ['Brome-Missisquoi'] },
        { provide: SITE_URL, useValue: 'https://detour.test' },
        provideRouter(languageRoutes([{ path: '', component: RoutedPage }])),
      ],
    });

    // As on a real start: the shell is there before the first route.
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl('/en');
    await fixture.whenStable();
    const warnings = warn.mock.calls.flat().join('\n');

    expect(warnings).not.toContain('Missing translation');
    expect(TestBed.inject(Title).getTitle()).toBe(
      'Discover Places in Brome-Missisquoi',
    );
  });

  it('names Québec while no area is unlocked, or the page carries none', async () => {
    expect(await browserTitle('/en', [])).toBe('Discover Places in Québec');
    expect(await browserTitle('/fr', null)).toBe('Lieux à découvrir au Québec');
  });

  it.each(['/fr', '/en'])(
    'shows only Détour beside the logo on %s',
    async (url) => {
      const element: HTMLElement = (
        await render(url, ['Brome-Missisquoi', 'La Haute-Yamaska'])
      ).nativeElement;
      expect(element.querySelector('header a')?.textContent?.trim()).toBe(
        'Détour',
      );
    },
  );

  it('marks the language of the page', async () => {
    const current = (await render('/fr')).nativeElement.querySelector(
      'header [aria-current]',
    );

    expect(current?.getAttribute('lang')).toBe('fr');
  });

  describe('menu', () => {
    const menuButton = (element: HTMLElement) =>
      element.querySelector<HTMLButtonElement>('header button[aria-expanded]');
    const themeSwitch = (element: HTMLElement) =>
      element.querySelector<HTMLButtonElement>('header [role="switch"]');
    const panel = (element: HTMLElement) =>
      element.querySelector<HTMLElement>(
        `[id="${menuButton(element)?.getAttribute('aria-controls')}"]`,
      );
    const isOpen = (element: HTMLElement) => panel(element)?.hidden === false;

    async function renderOpen(url = '/en') {
      const fixture = await render(url);
      const element: HTMLElement = fixture.nativeElement;
      // Focus needs the page to be in the document.
      document.body.append(element);
      menuButton(element)?.click();
      await fixture.whenStable();
      return { fixture, element };
    }

    it.each([
      ['/fr', 'Se déconnecter'],
      ['/en', 'Sign out'],
    ])(
      'only offers sign-out to a signed-in visitor on %s',
      async (url, label) => {
        const { fixture, element } = await renderOpen(url);
        const visitor = TestBed.inject(CurrentVisitor);
        const signOut = () =>
          [...(panel(element)?.querySelectorAll('button') ?? [])].find(
            (b) => b.textContent?.trim() === label,
          );
        expect(signOut()).toBeUndefined();
        visitor.signIn({
          accessToken: 'access',
          expiresIn: 300,
          revoke: vi.fn().mockResolvedValue(undefined),
        });
        await fixture.whenStable();
        expect(signOut()).toBeDefined();
        signOut()?.click();
        await fixture.whenStable();
        expect(visitor.signedIn()).toBe(false);
        expect(isOpen(element)).toBe(false);
        expect(signOut()).toBeUndefined();
      },
    );

    it.each([
      ['/en', 'My account', 'Add a passkey', 'already has a passkey'],
      ['/fr', 'Mon compte', 'Ajouter une clé d’accès', 'déjà une clé d’accès'],
    ])(
      'groups account actions and explains duplicate keys on %s',
      async (url, title, label, message) => {
        const { fixture, element } = await renderOpen(url);
        const visitor = TestBed.inject(CurrentVisitor);
        visitor.signIn({
          accessToken: 'access',
          expiresIn: 300,
          revoke: vi.fn(),
          addPasskey: vi
            .fn()
            .mockRejectedValue(new PasskeyRegistrationError('duplicate')),
        });
        await fixture.whenStable();
        const account = panel(element)?.querySelector(
          '[role="group"][aria-label="' + title + '"]',
        );
        const buttons = [...(account?.querySelectorAll('button') ?? [])];
        expect(buttons).toHaveLength(2);
        expect(buttons[0].textContent).toContain(label);
        buttons[0].click();
        await fixture.whenStable();
        expect(
          account?.querySelector('[role="status"]')?.textContent,
        ).toContain(message);
        expect(visitor.signedIn()).toBe(true);
      },
    );

    it('offers registration in the menu without signing out', async () => {
      const { fixture, element } = await renderOpen('/fr');
      const visitor = TestBed.inject(CurrentVisitor);
      const addPasskey = vi.fn().mockResolvedValue(undefined);
      visitor.signIn({
        accessToken: 'access',
        expiresIn: 300,
        revoke: vi.fn(),
        addPasskey,
      });
      await fixture.whenStable();
      const add = [...(panel(element)?.querySelectorAll('button') ?? [])].find(
        (b) => b.textContent?.includes('Ajouter une clé d’accès'),
      );
      add?.click();
      await fixture.whenStable();
      expect(addPasskey).toHaveBeenCalledOnce();
      expect(panel(element)?.textContent).toContain('Clé d’accès ajoutée');
      expect(visitor.signedIn()).toBe(true);
    });

    it('is closed until its button is pressed, and says so', async () => {
      const fixture = await render('/en');
      const element: HTMLElement = fixture.nativeElement;
      const button = menuButton(element);

      expect(button?.getAttribute('aria-label')).toBe('Menu');
      expect(button?.getAttribute('aria-expanded')).toBe('false');
      expect(isOpen(element)).toBe(false);

      button?.click();
      await fixture.whenStable();

      expect(button?.getAttribute('aria-expanded')).toBe('true');
      expect(isOpen(element)).toBe(true);

      button?.click();
      await fixture.whenStable();

      expect(button?.getAttribute('aria-expanded')).toBe('false');
      expect(isOpen(element)).toBe(false);
    });

    it.each([
      ['/en', 'Close', 'Language', 'Dark theme', 'AI guide', 'About'],
      ['/fr', 'Fermer', 'Langue', 'Thème sombre', 'Guide IA', 'À propos'],
    ])(
      'holds the languages, the theme switch, trip preview and About, on %s',
      async (url, close, language, theme, preview, about) => {
        const { element } = await renderOpen(url);
        const languages = panel(element)?.querySelector('[role="group"]');

        expect(
          document
            .getElementById(languages?.getAttribute('aria-labelledby') ?? '')
            ?.textContent?.trim(),
        ).toBe(language);
        expect(themeSwitch(element)?.textContent?.trim()).toBe(theme);
        expect(
          [...(panel(element)?.querySelectorAll('a, button') ?? [])].map(
            (control) =>
              control.getAttribute('aria-label') ?? control.textContent?.trim(),
          ),
        ).toEqual([close, 'Français', 'English', theme, preview, about]);
      },
    );

    it.each([
      ['/en', 'About', '/en/about'],
      ['/fr', 'À propos', '/fr/a-propos'],
    ])('links About to its page, on %s', async (url, about, address) => {
      const { element } = await renderOpen(url);

      expect(
        [...(panel(element)?.querySelectorAll('a') ?? [])]
          .find((link) => link.textContent?.trim() === about)
          ?.getAttribute('href'),
      ).toBe(address);
    });

    it('closes when About is pressed', async () => {
      const { fixture, element } = await renderOpen('/en');

      [...(panel(element)?.querySelectorAll('a') ?? [])]
        .find((link) => link.textContent?.trim() === 'About')
        ?.click();
      await fixture.whenStable();

      expect(isOpen(element)).toBe(false);
    });

    it.each([
      ['its close button', '[aria-label="Close"]'],
      ['the dimmed page around it', '[data-scrim]'],
    ])('closes on %s, back to the menu button', async (_, pressed) => {
      const { fixture, element } = await renderOpen();

      element.querySelector<HTMLElement>(`header ${pressed}`)?.click();
      await fixture.whenStable();

      expect(isOpen(element)).toBe(false);
      expect(document.activeElement).toBe(menuButton(element));
    });

    it('names the languages in full on phones and in short from md:', async () => {
      const { element } = await renderOpen('/fr');
      const names = (shown: string) =>
        [...(panel(element)?.querySelectorAll(`[lang] > .${shown}`) ?? [])].map(
          (name) => name.textContent?.trim(),
        );

      expect(names('md\\:hidden')).toEqual(['Français', 'English']);
      expect(names('md\\:inline')).toEqual(['FR', 'EN']);
    });

    it('stays open when the other language is picked, with the focus on it', async () => {
      const { fixture, element } = await renderOpen('/fr');
      const english =
        panel(element)?.querySelector<HTMLAnchorElement>('a[lang="en"]');

      english?.focus();
      english?.click();
      await fixture.whenStable();

      expect(TestBed.inject(Router).url).toBe('/en');
      expect(isOpen(element)).toBe(true);
      expect(themeSwitch(element)?.textContent?.trim()).toBe('Dark theme');
      expect(document.activeElement).toBe(english);
      expect(english?.getAttribute('aria-current')).toBe('true');
    });

    it('switches between the light and dark themes, and stays open', async () => {
      const { fixture, element } = await renderOpen();

      expect(themeSwitch(element)?.getAttribute('aria-checked')).toBe('false');

      themeSwitch(element)?.click();
      await fixture.whenStable();

      expect(themeSwitch(element)?.getAttribute('aria-checked')).toBe('true');
      expect(document.documentElement.dataset['theme']).toBe('dark');

      themeSwitch(element)?.click();
      await fixture.whenStable();

      expect(themeSwitch(element)?.getAttribute('aria-checked')).toBe('false');
      expect(document.documentElement.dataset['theme']).toBe('light');
    });

    // Safari leaves the focus on the page when a button is clicked, so the
    // key may come from there as well as from the menu.
    it.each([
      ['the switch', (element: HTMLElement) => themeSwitch(element)],
      ['the page', () => document.body],
    ])(
      'closes on Escape pressed on %s, back to its button, and keeps the key from closing a place',
      async (_, target) => {
        const { fixture, element } = await renderOpen();
        themeSwitch(element)?.focus();
        const closePlace = vi.fn();
        document.addEventListener('keydown', closePlace);

        target(element)?.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        await fixture.whenStable();
        document.removeEventListener('keydown', closePlace);

        expect(isOpen(element)).toBe(false);
        expect(document.activeElement).toBe(menuButton(element));
        expect(closePlace).not.toHaveBeenCalled();
      },
    );

    it('keeps Escape inside the open dialog without closing the menu or place', async () => {
      const { element } = await renderOpen();
      const dialog = document.createElement('dialog');
      dialog.open = true;
      element.querySelector('#site-menu')?.appendChild(dialog);
      const closePlace = vi.fn();
      document.addEventListener('keydown', closePlace);
      const escape = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      });
      dialog.dispatchEvent(escape);
      document.removeEventListener('keydown', closePlace);
      expect(closePlace).not.toHaveBeenCalled();
      expect(escape.defaultPrevented).toBe(false);
      expect(isOpen(element)).toBe(true);
    });

    it('leaves Escape to the page while it is closed', async () => {
      const { fixture, element } = await renderOpen();
      menuButton(element)?.click();
      await fixture.whenStable();
      const closePlace = vi.fn();
      document.addEventListener('keydown', closePlace);

      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      document.removeEventListener('keydown', closePlace);

      expect(closePlace).toHaveBeenCalledOnce();
    });

    it('closes when the visitor presses elsewhere, not inside it', async () => {
      const { fixture, element } = await renderOpen();

      themeSwitch(element)?.dispatchEvent(
        new Event('pointerdown', { bubbles: true }),
      );
      await fixture.whenStable();
      expect(isOpen(element)).toBe(true);

      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      await fixture.whenStable();
      expect(isOpen(element)).toBe(false);
    });

    it('closes when the focus moves on to the page, and leaves it there', async () => {
      const { fixture, element } = await renderOpen();
      themeSwitch(element)?.focus();
      expect(document.activeElement).toBe(themeSwitch(element));

      const elsewhere = document.createElement('button');
      document.body.append(elsewhere);
      elsewhere.focus();
      await fixture.whenStable();
      const focused = document.activeElement;
      elsewhere.remove();

      expect(isOpen(element)).toBe(false);
      expect(focused).toBe(elsewhere);
    });

    // The filters' list is at z-10 and leaves the menu button in reach: the
    // menu would open under it.
    it('comes over the search bar and the filters only while it is open', async () => {
      const { fixture, element } = await renderOpen();
      const header = element.querySelector('header');
      expect(header?.classList).toContain('z-11');

      menuButton(element)?.click();
      await fixture.whenStable();
      expect(header?.classList).not.toContain('z-11');
    });
  });

  it('names the browser tab after the site, in the language of the page', async () => {
    await render('/fr');

    expect(TestBed.inject(Title).getTitle()).toBe(
      'Lieux à découvrir : Brome-Missisquoi',
    );
  });

  // Also while the menu is closed: search engines read the links.
  it('links to the same page in each language', async () => {
    const element: HTMLElement = (await render('/en/places/beach'))
      .nativeElement;

    expect(
      [...element.querySelectorAll('header a[hreflang]')].map((link) => ({
        name: link.getAttribute('aria-label'),
        href: link.getAttribute('href'),
        lang: link.getAttribute('lang'),
        hreflang: link.getAttribute('hreflang'),
      })),
    ).toEqual([
      {
        name: 'Français',
        href: '/fr/lieux/beach',
        lang: 'fr',
        hreflang: 'fr',
      },
      {
        name: 'English',
        href: '/en/places/beach',
        lang: 'en',
        hreflang: 'en',
      },
    ]);
  });

  describe('page head, for search engines', () => {
    const head = () => document.head;
    const href = (selector: string) =>
      head().querySelector(selector)?.getAttribute('href');

    afterEach(() =>
      head()
        .querySelectorAll(
          'link[rel="canonical"], link[rel="alternate"], meta[name="description"], meta[name="robots"], meta[property^="og:"], meta[name^="twitter:"]',
        )
        .forEach((tag) => tag.remove()),
    );

    it('describes the site in the language of the page', async () => {
      await render('/fr');

      expect(
        head()
          .querySelector('meta[name="description"]')
          ?.getAttribute('content'),
      ).toMatch(
        /^Une carte de lieux choisis à la main au Québec \(Brome-Missisquoi\) : /,
      );
    });

    it('names the unlocked areas in the description, in each language', async () => {
      await render('/en', ['Brome-Missisquoi', 'Memphrémagog']);

      expect(
        head()
          .querySelector('meta[name="description"]')
          ?.getAttribute('content'),
      ).toBe(
        'A map of hand-picked places in Brome-Missisquoi and Memphrémagog, Québec: lookouts, beaches, vineyards and parks worth the trip.',
      );
    });

    it('describes the site as in Québec while no area is unlocked', async () => {
      await render('/fr', []);

      expect(
        head()
          .querySelector('meta[name="description"]')
          ?.getAttribute('content'),
      ).toBe(
        'Une carte de lieux choisis à la main au Québec : belvédères, plages, vignobles et parcs qui valent le détour.',
      );
    });

    it('gives the canonical address of the page', async () => {
      await render('/en?from=mail');

      expect(href('link[rel="canonical"]')).toBe('https://detour.test/en');
    });

    it('lists the page in both languages, French by default', async () => {
      await render('/en');

      expect(href('link[rel="alternate"][hreflang="fr"]')).toBe(
        'https://detour.test/fr',
      );
      expect(href('link[rel="alternate"][hreflang="en"]')).toBe(
        'https://detour.test/en',
      );
      expect(href('link[rel="alternate"][hreflang="x-default"]')).toBe(
        'https://detour.test/fr',
      );
    });

    const meta = (selector: string) =>
      head().querySelector(`meta[${selector}]`)?.getAttribute('content');

    it("gives a page's own title and description instead of the site's", async () => {
      await render('/en/places/beach');

      expect(TestBed.inject(Title).getTitle()).toBe('Test beach · Détour');
      expect(meta('name="description"')).toBe('Sand for testing.');
    });

    it('gives the canonical address of a page in its own words', async () => {
      await render('/en/places/beach');

      expect(href('link[rel="canonical"]')).toBe(
        'https://detour.test/en/places/beach',
      );
      expect(href('link[rel="alternate"][hreflang="fr"]')).toBe(
        'https://detour.test/fr/lieux/beach',
      );
    });

    it('previews a shared link with the title, description and address', async () => {
      await render('/fr');

      expect(meta('property="og:type"')).toBe('website');
      expect(meta('property="og:site_name"')).toBe('Détour');
      expect(meta('property="og:locale"')).toBe('fr_CA');
      expect(meta('property="og:title"')).toBe(
        'Lieux à découvrir : Brome-Missisquoi',
      );
      expect(meta('property="og:description"')).toMatch(
        /^Une carte de lieux choisis/,
      );
      expect(meta('property="og:url"')).toBe('https://detour.test/fr');
      expect(meta('property="og:image"')).toBeUndefined();
      expect(meta('name="twitter:card"')).toBe('summary');
    });

    it("previews a page's link with its own photo, at full width", async () => {
      await render('/en/places/beach');

      expect(meta('property="og:locale"')).toBe('en_CA');
      expect(meta('property="og:title"')).toBe('Test beach');
      expect(meta('property="og:description"')).toBe('Sand for testing.');
      expect(meta('property="og:url"')).toBe(
        'https://detour.test/en/places/beach',
      );
      expect(meta('property="og:image"')).toBe(
        'https://detour.test/places/test-beach.webp',
      );
      expect(meta('name="twitter:card"')).toBe('summary_large_image');
    });

    it("goes back to the site's head when the page goes", async () => {
      const fixture = await render('/en/places/beach');

      await TestBed.inject(Router).navigateByUrl('/en');
      await fixture.whenStable();

      expect(TestBed.inject(Title).getTitle()).toBe(
        'Discover Places in Brome-Missisquoi',
      );
      expect(meta('property="og:image"')).toBeUndefined();
    });

    it('asks search engines not to list a page that says so, and only while it shows', async () => {
      const fixture = await render('/en/form');
      const shown = meta('name="robots"');

      await TestBed.inject(Router).navigateByUrl('/en');
      await fixture.whenStable();

      expect(shown).toBe('noindex');
      expect(meta('name="robots"')).toBeUndefined();
    });

    it('updates the tags in place on each new page', async () => {
      const fixture = await render('/en');

      await TestBed.inject(Router).navigateByUrl('/fr');
      await fixture.whenStable();

      expect(head().querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
      expect(href('link[rel="canonical"]')).toBe('https://detour.test/fr');
      expect(head().querySelectorAll('link[rel="alternate"]')).toHaveLength(3);
      expect(head().querySelectorAll('meta[name="description"]')).toHaveLength(
        1,
      );
    });
  });

  it('shows the page the route points to', async () => {
    expect((await render('/fr')).nativeElement.textContent).toContain(
      'Routed page',
    );
  });
});
