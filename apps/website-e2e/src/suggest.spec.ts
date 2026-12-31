import { standInForForm, TURNSTILE_TOKEN } from './support/forms';
import { test, expect, type Page } from '@playwright/test';
import { givenFlags } from './support/flags';
import { recordMapTiles } from './support/map-tiles';
import { mapSettled } from './support/places';
import { pinMapOf, zoomInToTheStreets } from './support/suggestions';

const THANKS =
  'Thanks! A content manager will review your suggestion before it shows on the map.';

/** From the map, the pill opens the suggestion page. */
async function openTheSuggestionPage(page: Page) {
  await recordMapTiles(page);
  const posted = await standInForForm(page, 'suggest');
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
    await givenFlags(page, { suggestions: false });
    const flagsRead = page.waitForResponse('**/data/flags.json');
    await page.goto('/en');
    await mapSettled(page);
    await flagsRead;
    // A change the page draws after it read the flags: by then the pill
    // would be there if the switch were ignored.
    const menu = page.getByRole('button', { name: 'Menu' });
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');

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
    await givenFlags(page, { suggestions: false });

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

test(
  'a visitor signs in with one email code, links the draft and signs out from the map menu',
  { tag: '@phone-only' },
  async ({ page }) => {
    await givenFlags(page, { accounts: true });
    await page.route('**/data/accounts.json', (route) =>
      route.fulfill({ json: { clientId: 'detourtest' } }),
    );
    const actions: string[] = [];
    await page.route(
      'https://cognito-idp.ca-central-1.amazonaws.com/**',
      (route) => {
        const request = route.request();
        const action =
          request.headers()['x-amz-target']?.split('.').pop() ?? '';
        const answers: Record<string, unknown> = {
          SignUp: { UserConfirmed: false, Session: 'pending-sign-up' },
          ConfirmSignUp: { Session: 'confirmed-sign-up' },
          InitiateAuth: {
            AuthenticationResult: {
              AccessToken: 'test-access',
              ExpiresIn: 3600,
              RefreshToken: 'test-refresh',
            },
          },
          RevokeToken: {},
        };
        if (request.method() === 'OPTIONS')
          return route.fulfill({
            status: 204,
            headers: {
              'access-control-allow-origin': '*',
              'access-control-allow-methods': 'POST',
              'access-control-allow-headers': '*',
            },
          });
        actions.push(action);
        return route.fulfill({
          json: answers[action],
          headers: { 'access-control-allow-origin': '*' },
        });
      },
    );
    const posted = await openTheSuggestionPage(page);
    await zoomInToTheStreets(page);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await tellAboutThePlace(page);
    await page
      .getByRole('button', { name: 'Continue with email' })
      .click({ timeout: 5000 });
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Email address').fill('marie@example.com');
    await dialog.getByRole('button', { name: 'Send code' }).click();
    await dialog.getByLabel('Verification code').fill('123456');
    await dialog.getByRole('button', { name: 'Verify code' }).click();
    await expect(page.getByText('Signed in', { exact: true })).toBeFocused();
    expect(actions).toEqual(['SignUp', 'ConfirmSignUp', 'InitiateAuth']);
    expect(posted).toHaveLength(0);
    await expect(
      page.getByRole('checkbox', {
        name: 'Link this suggestion to my account',
      }),
    ).toBeChecked();
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('status')).toContainText(
      'Your suggestion is linked to your account.',
    );
    expect(posted[0].url()).toMatch(/\/suggest\/linked$/);
    expect(posted.map((request) => request.postDataJSON())).toEqual([
      { ...sentInEnglish, accessToken: 'test-access' },
    ]);
    await page.getByRole('link', { name: 'Back to the map' }).last().click();
    await expect(page).toHaveURL('/en');
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    await menu.click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
  },
);
