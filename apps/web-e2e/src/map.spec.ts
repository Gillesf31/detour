import { test, expect, type ViewportSize } from '@playwright/test';
import { recordMapTiles, type Tile } from './support/map-tiles';
import { markersOf } from './support/places';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

// One town near each edge of Brome-Missisquoi, plus Cowansville in the middle.
const regionTowns = {
  Cowansville: { latitude: 45.2033, longitude: -72.7464 },
  Farnham: { latitude: 45.285, longitude: -72.98 },
  'Venise-en-Québec': { latitude: 45.0817, longitude: -73.1286 },
  Frelighsburg: { latitude: 45.052, longitude: -72.835 },
  Sutton: { latitude: 45.1053, longitude: -72.615 },
  'Knowlton (Lac-Brome)': { latitude: 45.218, longitude: -72.511 },
};

// Zoomed out further than this, the region is a speck on a map of Québec.
// Vector tiles are 512 px wide, so they bring that detail one zoom earlier
// than 256 px image tiles.
const regionZoom = 8;

function tileCovers(
  { z, x, y }: Tile,
  { latitude, longitude }: { latitude: number; longitude: number },
): boolean {
  const n = 2 ** z;
  const west = (x / n) * 360 - 180;
  const east = ((x + 1) / n) * 360 - 180;
  const latitudeAt = (row: number) =>
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / n))) * 180) / Math.PI;
  return (
    longitude >= west &&
    longitude < east &&
    latitude <= latitudeAt(y) &&
    latitude > latitudeAt(y + 1)
  );
}

test('home page shows a map of Brome-Missisquoi', async ({ page }) => {
  const tiles = await recordMapTiles(page);

  await page.goto('/en');

  await expect(
    page.getByRole('region', { name: 'Map of Brome-Missisquoi' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'OpenFreeMap' })).toBeVisible();

  for (const [town, position] of Object.entries(regionTowns)) {
    await expect
      .poll(
        () =>
          tiles.vector.some(
            (tile) => tile.z >= regionZoom && tileCovers(tile, position),
          ),
        { message: `${town} is on the map` },
      )
      .toBe(true);
  }
});

test('map shades the hills around Sutton', async ({ page }) => {
  const tiles = await recordMapTiles(page);

  await page.goto('/en');

  await expect
    .poll(() =>
      tiles.terrain.some(
        (tile) => tile.z >= regionZoom && tileCovers(tile, regionTowns.Sutton),
      ),
    )
    .toBe(true);
  await expect(page.getByRole('link', { name: 'Terrain Tiles' })).toBeVisible();
});

test('zoom in shows the region in more detail', async ({ page }) => {
  const tiles = await recordMapTiles(page);
  const deepest = () => Math.max(...tiles.vector.map(({ z }) => z));

  await page.goto('/en');
  await expect.poll(() => tiles.vector.length).toBeGreaterThan(0);
  const regionDetail = deepest();

  await page.getByRole('button', { name: 'Zoom in' }).click();

  await expect.poll(deepest).toBeGreaterThan(regionDetail);
});

test('zoom out shows more of the surroundings', async ({ page }) => {
  const tiles = await recordMapTiles(page);
  const shallowest = () => Math.min(...tiles.vector.map(({ z }) => z));

  await page.goto('/en');
  await expect.poll(() => tiles.vector.length).toBeGreaterThan(0);
  const regionDetail = shallowest();

  await page.getByRole('button', { name: 'Zoom out' }).click();

  await expect.poll(shallowest).toBeLessThan(regionDetail);
});

test('a map loaded without room shows the region once it gets room', async ({
  page,
}) => {
  const tiles = await recordMapTiles(page);
  // Every project sets a viewport, see playwright.config.mts.
  const viewport = page.viewportSize() as ViewportSize;

  // So short that the title takes it all and the map gets no height.
  await page.setViewportSize({ width: viewport.width, height: 40 });
  await page.goto('/en');
  await page.setViewportSize(viewport);

  await expect(
    page.getByRole('region', { name: 'Map of Brome-Missisquoi' }),
  ).toBeVisible();
  await expect
    .poll(() =>
      tiles.vector.some(
        (tile) =>
          tile.z >= regionZoom && tileCovers(tile, regionTowns.Cowansville),
      ),
    )
    .toBe(true);
});

test('map stays inside the screen', async ({ page }) => {
  await recordMapTiles(page);

  await page.goto('/en');
  await expect(
    page.getByRole('region', { name: 'Map of Brome-Missisquoi' }),
  ).toBeVisible();

  const size = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  expect(size.scrollWidth).toBeLessThanOrEqual(size.width);
  expect(size.scrollHeight).toBeLessThanOrEqual(size.height);
});

test('map fills the whole screen, under the title and language switch', async ({
  page,
}) => {
  await recordMapTiles(page);

  await page.goto('/en');

  const map = page.getByRole('region', { name: 'Map of Brome-Missisquoi' });
  await expect(map).toBeVisible();
  const viewport = page.viewportSize();
  const box = await map.boundingBox();
  expect(box?.x).toBe(0);
  expect(box?.y).toBe(0);
  expect(box?.width).toBe(viewport?.width);
  expect(box?.height).toBeCloseTo(viewport?.height ?? 0, 0);
  // The title and switch float over the map's top edge.
  const header = await page.getByRole('banner').boundingBox();
  expect((header?.y ?? 0) + (header?.height ?? 0)).toBeLessThanOrEqual(80);
});

test.describe('on a narrow phone', () => {
  // Narrower than the phone project's Pixel 7, as many phones are.
  const viewport = { width: 360, height: 780 };
  test.use({ viewport });

  for (const [path, name] of [
    ['/en', 'Map of Brome-Missisquoi'],
    ['/fr', 'Carte de Brome-Missisquoi'],
  ]) {
    test(`map gets the whole screen (${path})`, async ({ page }) => {
      await recordMapTiles(page);

      await page.goto(path);

      const map = page.getByRole('region', { name });
      await expect(map).toBeVisible();
      const box = await map.boundingBox();
      expect(box?.height).toBeCloseTo(viewport.height, 0);
    });
  }
});

test('map opens on the whole of Brome-Missisquoi, as large as the screen allows', async ({
  page,
}) => {
  await recordMapTiles(page);

  await page.goto('/en');

  const map = page.getByRole('region', { name: 'Map of Brome-Missisquoi' });
  const border = map.getByTestId('region-border');
  await expect(border).toBeVisible();
  const mapBox = (await map.boundingBox()) as Box;
  const region = (await border.boundingBox()) as Box;
  expect(region.x).toBeGreaterThanOrEqual(mapBox.x);
  expect(region.y).toBeGreaterThanOrEqual(mapBox.y);
  expect(region.x + region.width).toBeLessThanOrEqual(mapBox.x + mapBox.width);
  expect(region.y + region.height).toBeLessThanOrEqual(
    mapBox.y + mapBox.height,
  );
  expect(
    Math.max(region.width / mapBox.width, region.height / mapBox.height),
  ).toBeGreaterThanOrEqual(0.85);
});

test('map fades the land outside Brome-Missisquoi', async ({ page }) => {
  await recordMapTiles(page);

  await page.goto('/en');

  const map = page.getByRole('region', { name: 'Map of Brome-Missisquoi' });
  await expect(map.getByTestId('outside-region')).toBeVisible();
});

test('map says it is loading until its woods, roads and names show', async ({
  page,
}) => {
  await recordMapTiles(page);
  // Holds the base map's style back, as a slow connection would.
  let release = () => undefined as void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    'https://tiles.openfreemap.org/styles/liberty',
    async (route) => {
      await released;
      await route.fallback();
    },
  );

  await page.goto('/en');

  const map = page.getByRole('region', { name: 'Map of Brome-Missisquoi' });
  await expect(page.getByRole('status')).toHaveText(
    'Loading woods, roads and names…',
  );
  await expect(markersOf(page).first()).toBeVisible();
  await expect(map.getByTestId('region-border')).toBeVisible();

  release();

  await expect(page.getByRole('status')).toBeHidden();
});
