import { test, expect, type Page } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { groupOf, pinOf } from './support/places';

// Three of the curated places, in libs/website/places/adapters/static.
const MUSEUM = 'Missisquoi Museum';
const VINEYARD = "L'Orpailleur vineyard";
const BRIDGE = 'Freeport covered bridge';

const kindsRow = (page: Page) =>
  page.getByRole('group', { name: 'Kinds of places shown' });
const onTheMap = (page: Page, name: string) =>
  pinOf(page, name).or(groupOf(page, name));

test('hiding a family takes its places off the map until shown again', async ({
  page,
}) => {
  await recordMapTiles(page);
  await page.goto('/en');
  await expect(onTheMap(page, MUSEUM)).toHaveCount(1);

  await kindsRow(page).getByRole('button', { name: 'Culture' }).click();

  await expect(onTheMap(page, MUSEUM)).toHaveCount(0);
  await expect(onTheMap(page, VINEYARD)).toHaveCount(1);
  const count = page.getByRole('status').filter({ hasText: 'of 12 places' });
  await expect(count).toBeVisible();

  await count.getByRole('button', { name: 'Show all' }).click();

  await expect(onTheMap(page, MUSEUM)).toHaveCount(1);
  await expect(count).toHaveCount(0);
});

test('hiding a single category from the list of every kind', async ({
  page,
}) => {
  await recordMapTiles(page);
  await page.goto('/en');

  await kindsRow(page).getByRole('button', { name: 'Filters' }).click();
  const list = page.getByRole('dialog', { name: 'Filters' });
  await expect(list).toBeInViewport();
  await list.getByRole('button', { name: 'Museum' }).click();
  await list.getByRole('button', { name: 'Close the filters' }).click();

  await expect(list).toHaveCount(0);
  await expect(onTheMap(page, MUSEUM)).toHaveCount(0);
  await expect(onTheMap(page, BRIDGE)).toHaveCount(1);
  await expect(
    kindsRow(page).getByRole('button', { name: 'Filters 1 kind hidden' }),
  ).toBeVisible();
});
