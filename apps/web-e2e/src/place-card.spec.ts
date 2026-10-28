import { test, expect } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { groupOf, mapOf, openPlace, pinOf } from './support/places';

// Design system colours, see docs/design-system.md.
const primary = 'rgb(31, 77, 54)';
const accent = 'rgb(184, 86, 43)';

const pin = pinOf;

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
  await page.goto('/en');
});

test('tapping a pin shows the place name, description and photo', async ({
  page,
}) => {
  await openPlace(page, 'View of Mont Pinacle');

  const card = page.getByRole('dialog', { name: 'View of Mont Pinacle' });
  await expect(card).toBeVisible();
  await expect(card).toBeInViewport({ ratio: 1 });
  await expect(card.getByRole('heading', { level: 2 })).toHaveText(
    'View of Mont Pinacle',
  );
  await expect(card).toContainText(
    "Frelighsburg's rounded peak, best admired from the village and the country roads around it.",
  );
  const photo = card.getByRole('img', {
    name: "Mont Pinacle seen across the fields from Abbott's Corner Road",
  });
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});

test('the card says why to go, the quick facts and tips', async ({ page }) => {
  await openPlace(page, 'Round Top');
  const card = page.getByRole('dialog', { name: 'Round Top' });

  await expect(card).toContainText(
    'A real mountain hike to the roof of the Sutton Mountains.',
  );
  await expect(card.getByRole('definition')).toHaveText([
    'Half a day',
    'Summer, fall',
    'Paid',
    'Demanding',
  ]);
  await expect(
    card.getByRole('heading', { level: 3, name: 'Good to know' }),
  ).toBeVisible();
  await expect(card.getByRole('listitem')).toHaveText([
    'Allow 3 to 4 hours for the loop via Spruce Lake, in hiking boots.',
    'Park at the end of chemin Réal.',
    'Closed for snowmelt from mid-April to mid-May; busy on fall weekends.',
  ]);
});

test('the selected pin turns accent', async ({ page }) => {
  await openPlace(page, 'Davignon Park');

  await expect(pin(page, 'Davignon Park')).toHaveCSS('color', accent);
  await expect(pin(page, 'Freeport covered bridge')).toHaveCSS(
    'color',
    primary,
  );
});

test('clicking another pin shows that place instead', async ({
  page,
  isMobile,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
  test.skip(isMobile, 'On a phone the card covers the page until closed');
  await openPlace(page, 'Davignon Park');
  await openPlace(page, 'Douglass Beach');

  await expect(
    page.getByRole('dialog', { name: 'Douglass Beach' }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(pin(page, 'Davignon Park')).toHaveCSS('color', primary);
  await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', accent);
});

test('the card eases in and out', async ({ page }) => {
  await openPlace(page, 'Douglass Beach');
  const card = page.getByRole('dialog', { name: 'Douglass Beach' });
  await expect(card).toBeVisible();

  await expect(card).not.toHaveCSS('transition-duration', '0s');
});

test('the card does not move for visitors who ask for less motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPlace(page, 'Douglass Beach');
  const card = page.getByRole('dialog', { name: 'Douglass Beach' });
  await expect(card).toBeVisible();

  await expect(card).toHaveCSS('transition-property', 'none');
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(card).toBeHidden();
});

test('the place card can be closed', async ({ page }) => {
  await openPlace(page, 'Douglass Beach');
  const card = page.getByRole('dialog', { name: 'Douglass Beach' });

  await card.getByRole('button', { name: 'Close' }).click();

  await expect(card).toBeHidden();
  await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', primary);
});

test('the place card closes with Escape', async ({ page }) => {
  await openPlace(page, 'Douglass Beach');
  const card = page.getByRole('dialog', { name: 'Douglass Beach' });
  await expect(card).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(card).toBeHidden();
  await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', primary);
});

test('on a computer, clicking the map outside the card closes it', async ({
  page,
  isMobile,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
  test.skip(isMobile, 'On a phone the card covers the page until closed');
  await openPlace(page, 'Douglass Beach');
  const card = page.getByRole('dialog', { name: 'Douglass Beach' });
  await expect(card).toBeVisible();

  // The land west of the region, clear of the header, pins and card.
  await mapOf(page).click({ position: { x: 40, y: 120 } });

  await expect(card).toBeHidden();
  await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', primary);
});

test('on a computer, dragging the map keeps the card open', async ({
  page,
  isMobile,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
  test.skip(isMobile, 'On a phone the card covers the page until closed');
  await openPlace(page, 'Douglass Beach');
  const card = page.getByRole('dialog', { name: 'Douglass Beach' });
  await expect(card).toBeVisible();

  const map = await mapOf(page).boundingBox();
  expect(map).not.toBeNull();
  const { x, y } = map as NonNullable<typeof map>;
  await page.mouse.move(x + 40, y + 120);
  await page.mouse.down();
  await page.mouse.move(x + 140, y + 220, { steps: 10 });
  await page.mouse.up();

  await expect(card).toBeVisible();
  await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', accent);
});

test('keyboard users open a group, then a place, with Enter', async ({
  page,
}) => {
  await groupOf(page, 'Douglass Beach').focus();
  await page.keyboard.press('Enter');
  await pin(page, 'Douglass Beach').focus();
  await page.keyboard.press('Enter');

  await expect(
    page.getByRole('dialog', { name: 'Douglass Beach' }),
  ).toBeVisible();
});

for (const name of [
  'View of Mont Pinacle',
  "L'Orpailleur vineyard",
  'Davignon Park',
  'Douglass Beach',
]) {
  test(`the card never hides the pin of ${name}`, async ({
    page,
    isMobile,
  }) => {
    // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
    test.skip(isMobile, 'On a phone the card covers the page until closed');
    await openPlace(page, name);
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
