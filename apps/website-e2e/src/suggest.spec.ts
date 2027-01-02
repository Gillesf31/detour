import { standInForEmail } from './support/accounts';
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
  'a visitor creates an account from the menu and still sends anonymously',
  { tag: '@phone-only' },
  async ({ page }) => {
    await givenFlags(page, { 'menu-accounts': true });
    await standInForEmail(page);
    await recordMapTiles(page);
    const posted = await standInForForm(page, 'suggest');
    await page.goto('/en');
    await mapSettled(page);
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    const invitation = page.getByRole('button', {
      name: 'Create an account or sign in',
    });
    await invitation.click({ timeout: 5000 });
    const dialog = page.getByRole('dialog');
    const backdrop = await dialog.evaluate(
      (element) => getComputedStyle(element, '::backdrop').backdropFilter,
    );
    expect(backdrop).toContain('blur(');
    await expect(dialog.getByRole('button', { name: 'Send code' })).toHaveCSS(
      'font-size',
      '16px',
    );
    await dialog.getByLabel('Email address').fill('draft@example.com');
    await dialog.click({ position: { x: 8, y: 8 } });
    await expect(dialog).toBeVisible();
    await page.touchscreen.tap(4, 4);
    await expect(dialog).toBeHidden();
    await invitation.click();
    await expect(dialog.getByLabel('Email address')).toHaveValue('');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await invitation.click();
    await dialog.getByLabel('Email address').fill('marie@example.com');
    await dialog.getByRole('button', { name: 'Send code' }).click();
    await dialog.getByLabel('Verification code').fill('123456');
    await dialog.getByRole('button', { name: 'Verify code' }).click();
    await expect(page.getByText('My account', { exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await page
      .getByRole('link', { name: 'Suggest a place', exact: true })
      .click();
    await zoomInToTheStreets(page);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await tellAboutThePlace(page);
    await expect(
      page.getByRole('checkbox', {
        name: 'Link this suggestion to my account',
      }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('status')).toContainText(THANKS);
    expect(posted[0].url()).toMatch(/\/suggest$/);
    expect(posted.map((request) => request.postDataJSON())).toEqual([
      sentInEnglish,
    ]);
  },
);

test(
  'a visitor links a suggestion, returns signed in, adds a passkey and uses it after signing out',
  { tag: '@phone-only' },
  async ({ page }) => {
    await givenFlags(page, { accounts: true });
    const actions = await standInForEmail(page);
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
    await page.reload();
    await expect.poll(() => actions).toContain('GetTokensFromRefreshToken');
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    const device = await page.context().newCDPSession(page);
    await device.send('WebAuthn.enable');
    await device.send('WebAuthn.addVirtualAuthenticator', {
      options: {
        protocol: 'ctap2',
        transport: 'internal',
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    await menu.click();
    await page.getByRole('button', { name: 'Add a passkey' }).click();
    await expect(page.getByText('Passkey added.')).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0);
    await page.goto('/en/suggest');
    await zoomInToTheStreets(page);
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await tellAboutThePlace(page);
    await page
      .getByRole('button', { name: 'Continue with email or a passkey' })
      .click();
    await dialog.getByLabel('Email address').fill('marie@example.com');
    await dialog.getByRole('button', { name: 'Use a passkey' }).click();
    await expect(page.getByText('Signed in', { exact: true })).toBeFocused();
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue(
      'Plage Douglass',
    );
    expect(actions.slice(-2)).toEqual([
      'InitiateAuth',
      'RespondToAuthChallenge',
    ]);
    expect(
      actions.filter((action) => action === 'GetTokensFromRefreshToken'),
    ).toHaveLength(1);
    expect(posted).toHaveLength(1);
  },
);

test('the signed-in menu aligns the account heading with its actions', async ({
  page,
}) => {
  await givenFlags(page, { 'menu-accounts': true });
  await standInForEmail(page);
  await page.addInitScript(() =>
    localStorage.setItem('detour.visitor.refresh', 'test-refresh'),
  );
  await page.goto('/en/about');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const account = page.getByRole('group', { name: 'My account' });
  await expect(account.getByText('My account', { exact: true })).toBeVisible();
  const rows = await account
    .locator('p[tabindex], button')
    .evaluateAll((elements) =>
      elements.map((row) => {
        const icon = row.querySelector('svg');
        const label = [...row.childNodes].find(
          (node) =>
            node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
        );
        if (!icon || !label) throw new Error('Missing account icon or label');
        const text = document.createRange();
        text.selectNodeContents(label);
        return [
          icon.getBoundingClientRect().x,
          text.getBoundingClientRect().x,
          row.clientHeight,
        ];
      }),
    );
  expect(rows).toHaveLength(3);
  expect(rows[0]).toEqual(rows[1]);
  expect(rows[0]).toEqual(rows[2]);
});
