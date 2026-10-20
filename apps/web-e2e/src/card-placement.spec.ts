import { test, expect, type Locator, type Page } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { mapOf, openPlace, pinOf } from './support/places';

const places = [
  'View of Mont Pinacle',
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

const map = mapOf;
const pin = pinOf;
/** The pin as drawn, inside its larger tap area. */
const pinGlyph = (page: Page, name: string) => pin(page, name).locator('svg');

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
    test(`the card for ${name} fills the screen, its pin centred on the map behind`, async ({
      page,
    }) => {
      await openPlace(page, name);
      const card = page.getByRole('dialog', { name });
      await expect(card).toBeVisible();

      const viewport = page.viewportSize() as { width: number; height: number };
      await expect
        .poll(async () => {
          const [cardBox, mapBox, pinBox] = await Promise.all([
            box(card),
            box(map(page)),
            box(pin(page, name)),
          ]);
          return {
            fullScreen:
              Math.round(cardBox.x) === 0 &&
              Math.round(cardBox.y) === 0 &&
              Math.round(cardBox.width) === viewport.width &&
              Math.round(cardBox.height) === viewport.height,
            pinCentredAcross:
              Math.abs(
                pinBox.x + pinBox.width / 2 - (mapBox.x + mapBox.width / 2),
              ) <= 1,
            pinCentredDown:
              Math.abs(
                pinBox.y + pinBox.height / 2 - (mapBox.y + mapBox.height / 2),
              ) <= 1,
          };
        })
        .toEqual({
          fullScreen: true,
          pinCentredAcross: true,
          pinCentredDown: true,
        });
    });
  }

  test('an open card covers the title and language switch', async ({
    page,
  }) => {
    await openPlace(page, 'Davignon Park');
    const card = page.getByRole('dialog', { name: 'Davignon Park' });
    await expect(card).toBeVisible();

    const header = page.getByRole('banner');
    for (const part of [
      header.getByRole('link', { name: 'Français' }),
      header.getByText('BM Map', { exact: true }),
    ]) {
      await expect
        .poll(() =>
          part.evaluate((element) => {
            const { x, y, width, height } = element.getBoundingClientRect();
            const hit = document.elementFromPoint(
              x + width / 2,
              y + height / 2,
            );
            return hit?.closest('[role="dialog"]') !== null;
          }),
        )
        .toBe(true);
    }
  });

  test.describe('with the browser bars showing', () => {
    // An iPhone 15 in Safari: the bars leave about 660 px of page.
    test.use({ viewport: { width: 393, height: 660 } });

    for (const name of places) {
      test(`the card for ${name} shows its photo, whole name, why go and close button`, async ({
        page,
      }) => {
        await openPlace(page, name);
        const card = page.getByRole('dialog', { name });
        await expect(card).toBeVisible();

        for (const part of [
          card.getByRole('img'),
          card.getByRole('heading', { name }),
          // Why go, the first lines under the name.
          card.getByRole('paragraph').first(),
          card.getByRole('button', { name: 'Close' }),
        ]) {
          await expect(part).toBeInViewport({ ratio: 1 });
        }
      });
    }
  });
});

test.describe('on a computer', () => {
  // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
  test.skip(({ isMobile }) => isMobile, 'Wide layout only');

  for (const name of places) {
    test(`the card for ${name} opens just above its pin`, async ({ page }) => {
      await openPlace(page, name);
      const card = page.getByRole('dialog', { name });
      await expect(card).toBeVisible();

      await expect
        .poll(async () => {
          const [cardBox, pinBox, mapBox, headerBox] = await Promise.all([
            box(card),
            box(pinGlyph(page, name)),
            box(map(page)),
            box(page.getByRole('banner')),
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
            belowHeader: cardBox.y >= headerBox.y + headerBox.height,
          };
        })
        .toEqual({
          centredOnPin: true,
          abovePin: true,
          closeToPin: true,
          insideMap: true,
          belowHeader: true,
        });
    });
  }

  test('the card follows its pin when the map moves', async ({ page }) => {
    await openPlace(page, 'Davignon Park');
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
          box(pinGlyph(page, 'Davignon Park')),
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
