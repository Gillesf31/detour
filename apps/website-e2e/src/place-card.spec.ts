import { test, expect, type Locator, type Page } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { mapOf, mapSettled, openPlace, pinOf } from './support/places';

// Design system colours, see docs/design-system.md.
const primary = 'rgb(31, 77, 54)';

const pin = pinOf;

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
  await page.goto('/en');
});

test(
  'tapping a pin shows the place name, description and photo',
  { tag: '@phone-only' },
  async ({ page }) => {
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
  },
);

test(
  'swiping the photo shows the next one, and back',
  { tag: '@phone-only' },
  async ({ page }) => {
    const first = 'The forested Round Top seen between the firs';
    const second = 'Round Top under snow above the fields, from Route 139';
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
  },
);

test('a long place scrolls clear of its name', async ({ page }) => {
  // Short enough for the phone's card to scroll too.
  const width = await page.evaluate(() => window.innerWidth);
  await page.setViewportSize({ width, height: 500 });
  await openPlace(page, 'Round Top');
  const card = page.getByRole('dialog', { name: 'Round Top' });
  const name = card.getByRole('heading', { level: 2 });
  // On a computer the map pans the card into view first.
  await mapSettled(page);

  await card
    .getByText('Park at the end of chemin Réal.')
    .scrollIntoViewIfNeeded();

  // The name stays at the top, with a band of card under it that the
  // scrolled text does not reach: the card's topmost element there is its top
  // row. What else may cover the card is another check (issue #15, the
  // filter chips).
  await expect(name).toBeInViewport({ ratio: 1 });
  const under = await name.evaluate((heading) => {
    const { left, right, bottom } = heading.getBoundingClientRect();
    const card = heading.closest('[role="dialog"]');
    const reached = document
      .elementsFromPoint((left + right) / 2, bottom + 12)
      .find((element) => card?.contains(element));
    // The top row: the name and the category sit in it through their hgroup.
    return (
      heading.parentElement?.parentElement?.contains(reached ?? null) ?? false
    );
  });
  expect(under).toBe(true);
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

test(
  'the card eases in, except for visitors who ask for less motion',
  { tag: '@phone-only' },
  async ({ page }) => {
    await openPlace(page, 'Douglass Beach');
    const card = page.getByRole('dialog', { name: 'Douglass Beach' });
    await expect(card).toBeVisible();
    await expect(card).not.toHaveCSS('transition-duration', '0s');
    await card.getByRole('button', { name: 'Close' }).click();
    await expect(card).toBeHidden();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openPlace(page, 'Douglass Beach');
    await expect(card).toBeVisible();

    await expect(card).toHaveCSS('transition-property', 'none');
    await card.getByRole('button', { name: 'Close' }).click();
    await expect(card).toBeHidden();
  },
);

test(
  'the place card can be closed',
  { tag: '@phone-only' },
  async ({ page }) => {
    await openPlace(page, 'Douglass Beach');
    const card = page.getByRole('dialog', { name: 'Douglass Beach' });

    await card.getByRole('button', { name: 'Close' }).click();

    await expect(card).toBeHidden();
    await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', primary);
  },
);

// On a phone the card covers the page until closed.
test(
  'on a computer, clicking the map outside the card closes it',
  { tag: '@desktop-only' },
  async ({ page }) => {
    await openPlace(page, 'Douglass Beach');
    const card = page.getByRole('dialog', { name: 'Douglass Beach' });
    await expect(card).toBeVisible();

    // The land west of the region, clear of the header, filters, pins and card.
    await mapOf(page).click({ position: { x: 40, y: 200 } });

    await expect(card).toBeHidden();
    await expect(pin(page, 'Douglass Beach')).toHaveCSS('color', primary);
  },
);

test(
  'on a computer, a photo opens over the whole window, and Escape brings the place back',
  { tag: '@desktop-only' },
  async ({ page }) => {
    await openPlace(page, 'Round Top');
    const card = page.getByRole('dialog', { name: 'Round Top' });
    await card.getByRole('button', { name: 'Next photo' }).click();

    await card
      .getByRole('button', { name: 'Show the photo full screen' })
      .click();

    const viewer = page.getByRole('dialog', { name: 'Full-screen photos' });
    await expect(viewer).toBeInViewport({ ratio: 1 });
    expect(await viewer.boundingBox()).toEqual({
      x: 0,
      y: 0,
      ...page.viewportSize(),
    });
    await expect(
      viewer.getByRole('img', {
        name: 'Round Top under snow above the fields, from Route 139',
      }),
    ).toBeVisible();
    await expect(viewer).toContainText('2 of 3');

    await page.keyboard.press('Escape');

    await expect(viewer).toBeHidden();
    await expect(card).toBeVisible();
  },
);

test(
  "on a computer, the card's buttons stay on the name's row",
  { tag: '@desktop-only' },
  async ({ page }) => {
    // Wide letters, so its longest word cannot fit beside the buttons,
    // whatever the fonts on this machine.
    await page.addStyleTag({ content: 'h2 { letter-spacing: 0.5em }' });
    await openPlace(page, "L'Orpailleur vineyard");
    const card = page.getByRole('dialog', { name: "L'Orpailleur vineyard" });
    const name = card.getByRole('heading', { level: 2 });
    const buttons = [
      card.getByRole('button', { name: /^Share/ }),
      card.getByRole('link', { name: 'Open full page' }),
      card.getByRole('button', { name: 'Close' }),
    ];
    await expect(name).toBeVisible();

    // Once the card has eased in, each button is level with the name.
    const top = (element: Locator) =>
      element.evaluate((box) => box.getBoundingClientRect().top);
    await expect
      .poll(async () => {
        const [nameTop, ...buttonTops] = await Promise.all(
          [name, ...buttons].map(top),
        );
        return buttonTops.map((y) => Math.round(y - nameTop));
      })
      .toEqual([0, 0, 0]);
    // The name breaks inside the card rather than running under them.
    expect(await name.evaluate((h) => h.scrollWidth <= h.clientWidth)).toBe(
      true,
    );
  },
);
