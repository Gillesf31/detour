import { test, expect, type Page } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { mapSettled } from './support/places';
import {
  pinMapOf,
  standInForTheSuggestionBox,
  TURNSTILE_TOKEN,
  zoomInToTheStreets,
} from './support/suggestions';

const THANKS =
  'Thanks! A content manager will review your suggestion before it shows on the map.';

/** From the map, the pill opens the suggestion page. */
async function openTheSuggestionPage(page: Page) {
  await recordMapTiles(page);
  const posted = await standInForTheSuggestionBox(page);
  await page.goto('/en');
  await mapSettled(page);

  await page
    .getByRole('link', { name: 'Suggest a place', exact: true })
    .click();
  await expect(page).toHaveURL('/en/suggest');
  return posted;
}

async function tellAboutThePlace(page: Page) {
  await page.getByLabel('Name', { exact: true }).fill('Plage Douglass');
  await page
    .getByLabel('Why go', { exact: true })
    .fill('Fine sand at the end of Lake Brome.');
}

/** What the page posted: the suggestion, in English, and the token. */
const sentInEnglish = {
  suggestion: {
    coordinates: {
      latitude: expect.any(Number),
      longitude: expect.any(Number),
    },
    name: 'Plage Douglass',
    highlight: 'Fine sand at the end of Lake Brome.',
    locale: 'en',
  },
  token: TURNSTILE_TOKEN,
};

test(
  'the map offers no suggestion while the product owner turns suggestions off',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await page.route('**/data/flags.json', (route) =>
      route.fulfill({ json: { suggestions: false } }),
    );
    const flagsRead = page.waitForResponse('**/data/flags.json');
    await page.goto('/en');
    await mapSettled(page);
    await flagsRead;
    // A change the page draws after it read the flags: by then the pill
    // would be there if the switch were ignored.
    const darkTheme = page.getByRole('button', { name: 'Dark theme' });
    await darkTheme.click();
    await expect(darkTheme).toHaveAttribute('aria-pressed', 'true');

    await expect(
      page.getByRole('link', { name: 'Suggest a place', exact: true }),
    ).toHaveCount(0);
  },
);

// The pill waits for flags.json (docs/feature-flags-plan.md, decision 10):
// the page asks for it before the app's code runs, and the app reuses that
// request rather than sending its own.
test(
  'the page reads the flags once, asked for before its code runs',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await page.goto('/en');
    await mapSettled(page);
    await expect(
      page.getByRole('link', { name: 'Suggest a place', exact: true }),
    ).toBeVisible();

    const requests = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter(({ name }) => name.endsWith('/data/flags.json'))
        .map((entry) => (entry as PerformanceResourceTiming).initiatorType),
    );
    expect(requests).toEqual(['link']);
  },
);

test(
  'the suggestion page answers like an unknown address while the product owner turns suggestions off',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await page.route('**/data/flags.json', (route) =>
      route.fulfill({ json: { suggestions: false } }),
    );

    await page.goto('/en/suggest');

    await expect(page).toHaveURL('/en');
    await expect(
      page.getByRole('heading', { name: 'Where is it?' }),
    ).toHaveCount(0);
  },
);

test(
  'a visitor suggests a place from the map in two steps on a phone: the pin, then its name and why go, and is thanked',
  { tag: '@phone-only' },
  async ({ page }) => {
    const posted = await openTheSuggestionPage(page);
    await expect(
      page.getByRole('heading', { name: 'Where is it?' }),
    ).toBeVisible();

    await zoomInToTheStreets(page);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Tell us more' }),
    ).toBeVisible();
    await tellAboutThePlace(page);
    await page.getByRole('button', { name: 'Send', exact: true }).click();

    await expect(page.getByText(THANKS)).toBeVisible();
    expect(posted.map((request) => request.postDataJSON())).toEqual([
      sentInEnglish,
    ]);
  },
);

test(
  'a visitor suggests a place from the map on one screen on a computer: the pin, its name and why go, and is thanked',
  { tag: '@desktop-only' },
  async ({ page }) => {
    const posted = await openTheSuggestionPage(page);

    await zoomInToTheStreets(page);
    await tellAboutThePlace(page);
    await page.getByRole('button', { name: 'Send', exact: true }).click();

    await expect(page.getByText(THANKS)).toBeVisible();
    expect(posted.map((request) => request.postDataJSON())).toEqual([
      sentInEnglish,
    ]);
  },
);

test(
  'the suggestion page opened from a link starts in the browser without an error, on one screen on a computer',
  { tag: '@desktop-only' },
  async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await recordMapTiles(page);

    await page.goto('/en/suggest');

    await expect(pinMapOf(page)).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Tell us more' }),
    ).toBeVisible();
    await expect(page.getByLabel('Name', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Kind of place (optional)')).toHaveCSS(
      'cursor',
      'pointer',
    );
    expect(errors).toEqual([]);
  },
);
