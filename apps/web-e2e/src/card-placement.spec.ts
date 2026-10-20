import { test, expect, type Locator, type Page } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';

const places = [
  'Mont Pinacle lookout',
  "L'Orpailleur vineyard",
  'Davignon Park',
  'Douglass Beach',
  'Missisquoi Museum',
  'Freligh Mill',
  'Freeport covered bridge',
  'Balthazar covered bridge',
  'Round Top',
  'Brome County Historical Museum',
  'Lac Bromont beach',
  'Missisquoi Valley',
];

function map(page: Page) {
  return page.getByRole('region', { name: 'Map of Brome-Missisquoi' });
}

function pin(page: Page, name: string) {
  return map(page).getByRole('button', { name, exact: true });
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  expect(found).not.toBeNull();
  return found as NonNullable<typeof found>;
}

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
  await page.goto('/en');
});

test.describe('on a phone', () => {
  // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
  test.skip(({ isMobile }) => !isMobile, 'Phone layout only');

  for (const name of places) {
    test(`the card for ${name} is a sheet with its pin centred above`, async ({
      page,
    }) => {
      await pin(page, name).click();
      const card = page.getByRole('dialog', { name });
      await expect(card).toBeVisible();

      const viewport = page.viewportSize() as { width: number; height: number };
      await expect
        .poll(async () => {
          const [sheet, mapBox, pinBox] = await Promise.all([
            box(card),
            box(map(page)),
            box(pin(page, name)),
          ]);
          const pinX = pinBox.x + pinBox.width / 2;
          const pinY = pinBox.y + pinBox.height / 2;
          return {
            sheetAtBottom:
              Math.round(sheet.y + sheet.height) === viewport.height,
            sheetFullWidth: Math.round(sheet.width) === viewport.width,
            pinCentredAcross: Math.abs(pinX - viewport.width / 2) <= 1,
            pinCentredAboveSheet:
              Math.abs(pinY - (mapBox.y + sheet.y) / 2) <= 1,
          };
        })
        .toEqual({
          sheetAtBottom: true,
          sheetFullWidth: true,
          pinCentredAcross: true,
          pinCentredAboveSheet: true,
        });
    });
  }
});

test.describe('on a computer', () => {
  // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
  test.skip(({ isMobile }) => isMobile, 'Wide layout only');

  for (const name of places) {
    test(`the card for ${name} opens just above its pin`, async ({ page }) => {
      await pin(page, name).click();
      const card = page.getByRole('dialog', { name });
      await expect(card).toBeVisible();

      await expect
        .poll(async () => {
          const [cardBox, pinBox, mapBox] = await Promise.all([
            box(card),
            box(pin(page, name)),
            box(map(page)),
          ]);
          const cardCentre = cardBox.x + cardBox.width / 2;
          const pinCentre = pinBox.x + pinBox.width / 2;
          return {
            centredOnPin: Math.abs(cardCentre - pinCentre) <= 1,
            abovePin: cardBox.y + cardBox.height <= pinBox.y,
            closeToPin: pinBox.y - (cardBox.y + cardBox.height) <= 24,
            insideMap:
              cardBox.x >= mapBox.x &&
              cardBox.y >= mapBox.y &&
              cardBox.x + cardBox.width <= mapBox.x + mapBox.width &&
              pinBox.y + pinBox.height <= mapBox.y + mapBox.height,
          };
        })
        .toEqual({
          centredOnPin: true,
          abovePin: true,
          closeToPin: true,
          insideMap: true,
        });
    });
  }

  test('the card follows its pin when the map moves', async ({ page }) => {
    await pin(page, 'Davignon Park').click();
    const card = page.getByRole('dialog', { name: 'Davignon Park' });
    await expect(card).toBeVisible();
    const before = await box(card);

    const mapBox = await box(map(page));
    await page.mouse.move(mapBox.x + 100, mapBox.y + mapBox.height - 60);
    await page.mouse.down();
    await page.mouse.move(mapBox.x + 300, mapBox.y + mapBox.height - 40, {
      steps: 5,
    });
    await page.mouse.up();

    await expect
      .poll(async () => {
        const [after, pinBox] = await Promise.all([
          box(card),
          box(pin(page, 'Davignon Park')),
        ]);
        return {
          moved: after.x - before.x > 100,
          centredOnPin:
            Math.abs(
              after.x + after.width / 2 - (pinBox.x + pinBox.width / 2),
            ) <= 1,
          justAbovePin:
            after.y + after.height <= pinBox.y &&
            pinBox.y - (after.y + after.height) <= 24,
        };
      })
      .toEqual({ moved: true, centredOnPin: true, justAbovePin: true });
  });
});
