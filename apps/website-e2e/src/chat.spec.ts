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
  await givenFlags(page, { chat: true });
  const posted = await standInForTheChat(page, {
    sentence: 'Climb Round Top, then take in the view of Mont Pinacle.',
    stops: ['round-top', 'mont-pinacle-lookout'],
  });
  await page.goto('/en/itinerary');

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
    locale: 'en',
    conversation: [{ from: 'visitor', text: SUTTON }],
  });

  await cards.first().getByRole('link').click();
  await expect(page).toHaveURL('/en/places/round-top');

  // Coming back from the place keeps the conversation; a reload starts over.
  await page.goBack();
  await expect(page).toHaveURL('/en/itinerary');
  await expect(page.getByText(SUTTON)).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Describe the day you want')).toBeVisible();
  await expect(page.getByText(SUTTON)).toHaveCount(0);
});

test('the title of the chat page shows below the top bar', async ({ page }) => {
  await recordMapTiles(page);
  await givenFlags(page, { chat: true });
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
    await givenFlags(page, { chat: true });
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
