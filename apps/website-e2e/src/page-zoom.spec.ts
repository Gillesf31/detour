import { test, expect, type Locator, type Page } from '@playwright/test';
import { recordMapTiles, type MapTiles } from './support/map-tiles';

/** How far the page itself is zoomed: 1 at its normal size. */
const pageZoom = (page: Page) =>
  page.evaluate(() => window.visualViewport?.scale ?? 1);

interface Point {
  x: number;
  y: number;
}

/** Fingers landing at the first step, moving through the others, then lifting. */
async function touch(page: Page, steps: readonly Point[][]): Promise<void> {
  const session = await page.context().newCDPSession(page);
  for (const [index, fingers] of steps.entries()) {
    await session.send('Input.dispatchTouchEvent', {
      type: index ? 'touchMove' : 'touchStart',
      touchPoints: fingers.map((finger, id) => ({ ...finger, id })),
    });
  }
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await session.detach();
  // The page's zoom follows a frame later.
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
}

const STEPS = Array.from({ length: 11 }, (_, step) => step / 10);

async function middleOf(target: Locator): Promise<Point> {
  const box = await target.boundingBox();
  if (!box) throw new Error('Nothing to touch');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Two fingers landing on the middle of an element, then spreading apart or,
 * from apart, closing in.
 */
async function pinch(
  target: Locator,
  { from, to }: { from: number; to: number } = { from: 8, to: 100 },
): Promise<void> {
  const { x, y } = await middleOf(target);
  await touch(
    target.page(),
    STEPS.map((done) => {
      const apart = from + (to - from) * done;
      return [
        { x: x - apart, y },
        { x: x + apart, y },
      ];
    }),
  );
}

test.describe('zooming with the fingers', { tag: '@phone-only' }, () => {
  let tiles: MapTiles;
  /** How close the map has been: its tiles get deeper as it zooms in. */
  const deepest = () => Math.max(...tiles.vector.map(({ z }) => z));

  test.beforeEach(async ({ page }) => {
    tiles = await recordMapTiles(page);
  });

  test('a pinch on what floats over the map never zooms the page', async ({
    page,
  }) => {
    await page.goto('/en');
    const zoomIn = page.getByRole('button', { name: 'Zoom in' });
    await expect(zoomIn).toBeVisible();

    for (const control of [
      zoomIn,
      page.getByRole('combobox'),
      page.getByRole('button', { name: 'Filters' }),
      page.getByRole('button', { name: 'Menu', exact: true }),
    ]) {
      await pinch(control);
      expect.soft(await pageZoom(page), `${control}`).toBe(1);
    }
  });

  test("a pinch on the filters' list never zooms the page", async ({
    page,
  }) => {
    await page.goto('/en');
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await page.getByRole('button', { name: 'Filters' }).click();

    await pinch(page.getByRole('dialog', { name: 'Filters' }));

    expect(await pageZoom(page)).toBe(1);
  });

  test("a pinch on the suggestion map's buttons never zooms the page", async ({
    page,
  }) => {
    await page.goto('/en/suggest');
    const zoomIn = page.getByRole('button', { name: 'Zoom in' });
    await expect(zoomIn).toBeVisible();

    await pinch(zoomIn);

    expect(await pageZoom(page)).toBe(1);
  });

  test("a pinch on a place's photos enlarges them, on the same photo", async ({
    page,
  }) => {
    await page.goto('/en/places/round-top');
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeAttached();
    const photos = page.getByRole('region', { name: 'Photos' });
    const first = photos.getByRole('group', { name: '1 of 3' });
    await expect(first).toBeVisible();

    const { x, y } = await middleOf(photos);

    await pinch(photos, { from: 40, to: 100 });

    await expect.poll(() => pageZoom(page)).toBeGreaterThan(1.2);
    await expect(first).toBeVisible();

    // One finger then moves over the enlarged photo, not to the next one.
    const left = () => page.evaluate(() => window.visualViewport?.offsetLeft);
    const before = await left();
    await touch(
      page,
      STEPS.map((done) => [{ x: x + 50 - 100 * done, y }]),
    );

    await expect.poll(left).toBeGreaterThan(before ?? 0);
    await expect(first).toBeVisible();
  });

  test('a pinch on the map zooms the map, not the page', async ({ page }) => {
    await page.goto('/en');
    await expect.poll(() => tiles.vector.length).toBeGreaterThan(0);
    const regionDetail = deepest();

    await pinch(page.getByRole('region', { name: 'Map of Brome-Missisquoi' }), {
      from: 40,
      to: 100,
    });

    await expect.poll(deepest).toBeGreaterThan(regionDetail);
    expect(await pageZoom(page)).toBe(1);
  });

  test('two quick taps on the zoom button zoom the map twice', async ({
    page,
  }) => {
    await page.goto('/en');
    await expect.poll(() => tiles.vector.length).toBeGreaterThan(0);
    const regionDetail = deepest();
    const button = page.getByRole('button', { name: 'Zoom in' });

    await button.tap();
    await button.tap();

    await expect.poll(deepest).toBe(regionDetail + 2);
    expect(await pageZoom(page)).toBe(1);
  });

  test('a place can be enlarged, and the page brought back once it is closed', async ({
    page,
  }) => {
    await page.goto('/en/places/round-top');
    await expect(page.getByRole('button', { name: 'Zoom in' })).toBeAttached();
    const place = page.getByRole('dialog', { name: 'Round Top' });

    await pinch(place.getByRole('heading', { name: 'Round Top' }), {
      from: 40,
      to: 100,
    });
    await expect.poll(() => pageZoom(page)).toBeGreaterThan(1.2);

    // Closed from the keyboard: the close button may be off the screen.
    await page.keyboard.press('Escape');
    await expect(place).toBeHidden();
    await pinch(page.getByRole('combobox'), { from: 100, to: 8 });

    await expect.poll(() => pageZoom(page)).toBe(1);
  });
});
