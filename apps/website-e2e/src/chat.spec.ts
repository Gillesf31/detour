import { standInForEmail } from './support/accounts';
import { expect, test } from '@playwright/test';
import { standInForTheChat } from './support/chat';
import { givenFlags } from './support/flags';
import { recordMapTiles } from './support/map-tiles';
import { mapSettled } from './support/places';

const SUTTON = 'a half day near Sutton with a view';

test('the chat proposes places of the map in order, and a card opens its place', async ({
  page,
}) => {
  await recordMapTiles(page);
  await givenFlags(page, { chat: true, accounts: true });
  const code = 'a'.repeat(32);
  await page.route('**/chat/access', (route) =>
    route.fulfill({
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type',
      },
      json: { allowed: true },
    }),
  );
  const posted = await standInForTheChat(page, {
    sentence: 'Climb Round Top, then take in the view of Mont Pinacle.',
    stops: ['round-top', 'mont-pinacle-lookout'],
  });
  await page.goto('/en/itinerary/test');
  await page.getByLabel('Tester code').fill(code);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();

  await expect(
    page.getByRole('heading', { level: 1, name: 'Plan your day' }),
  ).toBeVisible();
  await page.getByLabel('Describe the day you want').fill(SUTTON);
  await page.getByRole('button', { name: 'Send' }).click();

  const cards = page.getByRole('listitem');
  await expect(cards.locator('img + span')).toHaveText(['1', '2']);
  await expect(cards.locator('h2')).toHaveText([
    'Round Top',
    'View of Mont Pinacle',
  ]);
  expect(posted[0]?.postDataJSON()).toEqual({
    code,
    locale: 'en',
    conversation: [{ from: 'visitor', text: SUTTON }],
  });

  await cards.first().getByRole('link').click();
  await expect(page).toHaveURL('/en/places/round-top');

  // Coming back from the place keeps the conversation; a reload starts over.
  await page.goBack();
  await expect(page).toHaveURL('/en/itinerary/test');
  await expect(page.getByText(SUTTON)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Describe the day you want')).toBeVisible();
  await expect(page.getByText(SUTTON)).toHaveCount(0);
});

test('the title of the chat page shows below the top bar', async ({ page }) => {
  await recordMapTiles(page);
  await givenFlags(page, { chat: true, accounts: true });
  await page.goto('/en/itinerary');

  const title = page.getByRole('heading', { level: 1, name: 'Plan your day' });
  await expect(title).toBeVisible();
  const bar = await page.getByRole('banner').boundingBox();
  const box = await title.boundingBox();
  if (!bar || !box) throw new Error('The top bar or the title has no box.');

  expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
});

test(
  'no link leads to the chat page, even with the chat on',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    await givenFlags(page, { chat: true, accounts: true });
    await page.goto('/en');
    await mapSettled(page);
    await page.getByRole('button', { name: 'Menu' }).click();

    const addresses = await page
      .locator('a[href]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));

    expect(addresses.length).toBeGreaterThan(0);
    expect(
      addresses.filter((href) => /itinerary|itineraire/.test(href ?? '')),
    ).toEqual([]);
  },
);

test('a tester enters a code once and returns to a private chat @phone-only', async ({
  page,
}) => {
  await givenFlags(page, { chat: false });
  const code = 'a'.repeat(32);
  const checks: string[] = [];
  await page.route('**/chat/access', (route) => {
    if (route.request().method() === 'POST')
      checks.push(route.request().postDataJSON().code);
    return route.fulfill({
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type',
      },
      json: { allowed: true },
    });
  });
  const messages = await standInForTheChat(page, { stops: ['round-top'] });
  await page.goto('/fr/itineraire');
  await page.getByLabel('Code d’accès').fill(code);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('#chat-question')).toBeVisible();
  await page.reload();
  await page.locator('#chat-question').fill('Une randonnée à Sutton');
  await page.locator('#chat-question').press('Enter');
  await expect(page.getByRole('link', { name: /Sommet Rond/i })).toBeVisible();
  expect(checks).toEqual([code, code]);
  expect(messages[0].postDataJSON().code).toBe(code);
});

test('a paid visitor signs in to plan a day in French @phone-only', async ({
  page,
}) => {
  await givenFlags(page, { accounts: true, chat: true });
  await standInForEmail(page);
  await page.route('**/chat/visitor/access', (route) =>
    route.fulfill({
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'content-type',
      },
      json: { allowed: true },
    }),
  );
  const posted = await standInForTheChat(
    page,
    { stops: ['round-top'] },
    'visitor',
  );
  await page.goto('/fr/itineraire');
  await expect(page.getByText(/accès payant/i)).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Explorer la carte gratuite' }),
  ).toHaveAttribute('href', '/fr');
  await page.getByRole('button', { name: 'Continuer par courriel' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Adresse courriel').fill('marie@example.com');
  await dialog.getByRole('button', { name: 'Envoyer le code' }).click();
  await dialog.getByLabel('Code de vérification').fill('123456');
  await dialog.getByRole('button', { name: 'Vérifier le code' }).click();
  await expect(page).toHaveURL('/fr/itineraire');
  await expect(
    page.getByLabel('Décrivez la journée que vous voulez'),
  ).toBeFocused();
  const question = 'Une randonnée près de Sutton';
  await page.getByLabel('Décrivez la journée que vous voulez').fill(question);
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(page.getByRole('link', { name: /Sommet Rond/i })).toBeVisible();
  expect(posted[0].postDataJSON()).toEqual({
    accessToken: 'test-access',
    locale: 'fr',
    conversation: [{ from: 'visitor', text: question }],
  });
});

test('a visitor explores sample trips from the free map and opens Round Top @phone-only', async ({
  page,
}) => {
  await recordMapTiles(page);
  await givenFlags(page, { accounts: false, chat: false });
  const requests: string[] = [];
  page.on('request', (request) => {
    requests.push(new URL(request.url()).pathname);
  });
  await page.goto('/en');
  await page.getByRole('link', { name: 'AI guide', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Sample conversations' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Family beach day' }).click();
  await expect(
    page.getByRole('link', { name: /Douglass Beach/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Food and wine for two' }).click();
  await expect(
    page.locator('main a[href$="/la-colline-aux-bleuets"] img + span'),
  ).toHaveText('1');
  await expect(
    page.locator('main a[href$="/orpailleur-vineyard"] img + span'),
  ).toHaveText('2');
  await page.getByRole('button', { name: 'Sutton hike' }).click();
  const card = page.getByRole('link', { name: /Round Top/ });
  await expect(card.locator('img + span')).toHaveText('1');
  await card.click();
  await expect(page).toHaveURL(/\/en\/places\/round-top$/);
  expect(requests.filter((path) => path.startsWith('/chat'))).toEqual([]);
});
