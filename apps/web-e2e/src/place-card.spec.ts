import { test, expect, type Locator, type Page } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { groupOf, mapOf, mapSettled, openPlace, pinOf } from './support/places';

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

test('a place with one photo shows it without a carousel', async ({ page }) => {
  await openPlace(page, 'View of Mont Pinacle');
  const card = page.getByRole('dialog', { name: 'View of Mont Pinacle' });
  await expect(card.getByRole('img')).toBeVisible();

  await expect(card.getByRole('region', { name: 'Photos' })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Next photo' })).toHaveCount(0);
});

test.describe('a place with several photos', () => {
  const first = 'The forested Round Top seen between the firs';
  const second = 'Round Top under snow above the fields, from Route 139';
  const third = 'Round Top seen across Brome Lake';

  test('shows them one at a time, with buttons to the others', async ({
    page,
  }) => {
    await openPlace(page, 'Round Top');
    const photos = page
      .getByRole('dialog', { name: 'Round Top' })
      .getByRole('region', { name: 'Photos' });

    await expect(photos.getByRole('img', { name: first })).toBeInViewport();
    await expect(photos.getByRole('group', { name: '1 of 3' })).toBeVisible();
    await expect(photos.getByRole('img', { name: second })).toHaveCount(0);

    await photos.getByRole('button', { name: 'Next photo' }).click();
    await expect(photos.getByRole('img', { name: second })).toBeInViewport();
    await expect(photos.getByRole('img', { name: first })).toHaveCount(0);

    await photos.getByRole('button', { name: 'Next photo' }).click();
    await expect(photos.getByRole('img', { name: third })).toBeInViewport();

    // From the last photo, the next one is the first again.
    await photos.getByRole('button', { name: 'Next photo' }).click();
    await expect(photos.getByRole('img', { name: first })).toBeInViewport();

    await photos.getByRole('button', { name: 'Previous photo' }).click();
    await expect(photos.getByRole('img', { name: third })).toBeInViewport();
  });

  test('swiping the photo shows the next one, and back', async ({ page }) => {
    await openPlace(page, 'Round Top');
    const photos = page
      .getByRole('dialog', { name: 'Round Top' })
      .getByRole('region', { name: 'Photos' });
    await expect(photos.getByRole('img', { name: first })).toBeInViewport();
    await mapSettled(page);
    const before = await pin(page, 'Round Top').boundingBox();

    await swipe(page, photos, 'left');
    await expect(photos.getByRole('img', { name: second })).toBeInViewport();

    await swipe(page, photos, 'right');
    await expect(photos.getByRole('img', { name: first })).toBeInViewport();
    // The map under the card stays put.
    expect(await pin(page, 'Round Top').boundingBox()).toEqual(before);
  });

  test('a new place starts on its first photo', async ({ page }) => {
    await openPlace(page, 'Round Top');
    const card = page.getByRole('dialog', { name: 'Round Top' });
    await card.getByRole('button', { name: 'Next photo' }).click();
    await card.getByRole('button', { name: 'Close' }).click();
    await expect(card).toBeHidden();

    await openPlace(page, 'Round Top');

    await expect(card.getByRole('img', { name: first })).toBeInViewport();
  });
});

/** Drags a finger, or the mouse, across most of `area`. */
async function swipe(
  page: Page,
  area: Locator,
  direction: 'left' | 'right',
): Promise<void> {
  const box = await area.boundingBox();
  if (!box) throw new Error('Nothing to swipe');
  const y = box.y + box.height / 2;
  const [from, to] =
    direction === 'left'
      ? [box.x + box.width * 0.8, box.x + box.width * 0.2]
      : [box.x + box.width * 0.2, box.x + box.width * 0.8];
  await page.mouse.move(from, y);
  await page.mouse.down();
  await page.mouse.move(to, y, { steps: 10 });
  await page.mouse.up();
}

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

// On a phone the card covers the page until closed.
test(
  'clicking another pin shows that place instead',
  { tag: '@desktop-only' },
  async ({ page }) => {
    await openPlace(page, 'Davignon Park');
    await openPlace(page, 'Douglass Beach');

    await expect(
      page.getByRole('dialog', { name: 'Douglass Beach' }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(pin(page, 'Davignon Park')).toHaveCSS('color', primary);
    await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', accent);
  },
);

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

// On a phone the card covers the page until closed.
test(
  'on a computer, clicking the map outside the card closes it',
  { tag: '@desktop-only' },
  async ({ page }) => {
    await openPlace(page, 'Douglass Beach');
    const card = page.getByRole('dialog', { name: 'Douglass Beach' });
    await expect(card).toBeVisible();

    // The land west of the region, clear of the header, pins and card.
    await mapOf(page).click({ position: { x: 40, y: 120 } });

    await expect(card).toBeHidden();
    await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', primary);
  },
);

// On a phone the card covers the page until closed.
test(
  'on a computer, dragging the map keeps the card open',
  { tag: '@desktop-only' },
  async ({ page }) => {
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
  },
);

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
  // On a phone the card covers the page until closed.
  test(
    `the card never hides the pin of ${name}`,
    { tag: '@desktop-only' },
    async ({ page }) => {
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
    },
  );
}
