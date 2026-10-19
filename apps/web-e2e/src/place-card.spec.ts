import { test, expect, type Page } from '@playwright/test';
import { recordOpenStreetMapTiles } from './support/map-tiles';

// Design system colours, see docs/design-system.md.
const primary = 'rgb(31, 77, 54)';
const accent = 'rgb(184, 86, 43)';

function pin(page: Page, name: string) {
  return page
    .getByRole('region', { name: 'Map of Brome-Missisquoi' })
    .getByRole('button', { name, exact: true });
}

test.beforeEach(async ({ page }) => {
  await recordOpenStreetMapTiles(page);
  await page.goto('/en');
});

test('tapping a pin shows the place name, description and photo', async ({
  page,
}) => {
  await pin(page, 'Mont Pinacle lookout').click();

  const card = page.getByRole('dialog', { name: 'Mont Pinacle lookout' });
  await expect(card).toBeVisible();
  await expect(card).toBeInViewport({ ratio: 1 });
  await expect(card.getByRole('heading', { level: 2 })).toHaveText(
    'Mont Pinacle lookout',
  );
  await expect(card).toContainText(
    'A short, steep trail to a view over the Frelighsburg valley and the Appalachians.',
  );
  const photo = card.getByRole('img', {
    name: "Mont Pinacle seen across the fields from Abbott's Corner Road",
  });
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});

test('the selected pin turns accent', async ({ page }) => {
  await expect(pin(page, 'Davignon Park')).toHaveCSS('color', primary);

  await pin(page, 'Davignon Park').click();

  await expect(pin(page, 'Davignon Park')).toHaveCSS('color', accent);
  await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', primary);
});

test('tapping another pin shows that place instead', async ({ page }) => {
  await pin(page, 'Davignon Park').click();
  await pin(page, 'Douglass Beach').click();

  await expect(
    page.getByRole('dialog', { name: 'Douglass Beach' }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(pin(page, 'Davignon Park')).toHaveCSS('color', primary);
  await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', accent);
});

test('the place card can be closed', async ({ page }) => {
  await pin(page, 'Douglass Beach').click();
  const card = page.getByRole('dialog', { name: 'Douglass Beach' });

  await card.getByRole('button', { name: 'Close' }).click();

  await expect(card).toBeHidden();
  await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', primary);
});

test('keyboard users open a place with Enter', async ({ page }) => {
  await pin(page, "L'Orpailleur vineyard").focus();
  await page.keyboard.press('Enter');

  await expect(
    page.getByRole('dialog', { name: "L'Orpailleur vineyard" }),
  ).toBeVisible();
});

for (const name of [
  'Mont Pinacle lookout',
  "L'Orpailleur vineyard",
  'Davignon Park',
  'Douglass Beach',
]) {
  test(`the card never hides the pin of ${name}`, async ({ page }) => {
    await pin(page, name).click();
    const card = page.getByRole('dialog', { name });
    await expect(card).toBeVisible();

    await expect(pin(page, name)).toBeInViewport({ ratio: 1 });
    await expect
      .poll(async () => {
        const [pinBox, cardBox] = await Promise.all([
          pin(page, name).boundingBox(),
          card.boundingBox(),
        ]);
        if (!pinBox || !cardBox) return 'missing';
        const apart =
          pinBox.x + pinBox.width <= cardBox.x ||
          cardBox.x + cardBox.width <= pinBox.x ||
          pinBox.y + pinBox.height <= cardBox.y ||
          cardBox.y + cardBox.height <= pinBox.y;
        return apart ? 'apart' : 'overlapping';
      })
      .toBe('apart');
  });
}
