import {
  applicationConfig,
  componentWrapperDecorator,
  type Decorator,
  type Preview,
  type StoryContext,
} from '@storybook/angular';
import { isLanguage, type Language } from '@detour/shared/i18n';
import { provideI18nTesting } from '@detour/shared/i18n/testing';

type ColorScheme = 'light' | 'dark';

function languageOf(context: StoryContext): Language {
  const locale = context.globals['locale'];
  return typeof locale === 'string' && isLanguage(locale) ? locale : 'fr';
}

/**
 * The real UI strings, from fr.json and en.json. Angular only restarts a
 * story when its template changes, so the language is also in the wrapper's
 * `lang`: switching it re-renders the story with the other language.
 */
const withLanguage: Decorator[] = [
  (story, context) =>
    componentWrapperDecorator(
      (content) => `<div lang="${languageOf(context)}">${content}</div>`,
    )(story, context),
  (story, context) =>
    applicationConfig({
      providers: [provideI18nTesting(languageOf(context))],
    })(story, context),
];

/**
 * Light or dark the way the site does it: `data-theme` on `<html>` switches
 * the `--color-*` tokens and the `dark:` variant. The body gets the classes
 * apps/website/src/index.html gives it.
 */
const withTheme: Decorator = (story, context) => {
  const scheme: ColorScheme =
    context.globals['theme'] === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset['theme'] = scheme;
  document.documentElement.lang = languageOf(context);
  document.body.classList.add(
    'bg-surface',
    'font-sans',
    'text-body',
    'text-ink',
  );
  return story();
};

const preview: Preview = {
  decorators: [...withLanguage, withTheme],
  globalTypes: {
    locale: {
      description: 'Language of the UI text',
      toolbar: {
        title: 'Language',
        icon: 'globe',
        items: [
          { value: 'fr', title: 'Français' },
          { value: 'en', title: 'English' },
        ] satisfies { value: Language; title: string }[],
        dynamicTitle: true,
      },
    },
    theme: {
      description: 'Light or dark theme',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light', icon: 'sun' },
          { value: 'dark', title: 'Dark', icon: 'moon' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    locale: 'fr',
    theme: 'light',
    viewport: { value: 'phone', isRotated: false },
  },
  parameters: {
    // The Playwright projects' sizes, phone first: the site is mobile-first.
    viewport: {
      options: {
        phone: {
          name: 'Phone (Pixel 7)',
          styles: { width: '412px', height: '915px' },
          type: 'mobile',
        },
        desktop: {
          name: 'Desktop',
          styles: { width: '1280px', height: '720px' },
          type: 'desktop',
        },
      },
    },
  },
};

export default preview;
