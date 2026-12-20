import { test, expect, type ViewportSize } from '@playwright/test';
import { recordMapTiles, type Tile } from './support/map-tiles';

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

test(
  'home page shows a map of Brome-Missisquoi',
  { tag: '@phone-only' },
  async ({ page }) => {
    const tiles = await recordMapTiles(page);

    await page.goto('/en');

    await expect(
      page.getByRole('region', { name: 'Map of Brome-Missisquoi' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'OpenStreetMap' }),
    ).toBeVisible();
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
  },
);

test(
  'map shades the hills around Sutton',
  { tag: '@phone-only' },
  async ({ page }) => {
    const tiles = await recordMapTiles(page);

    await page.goto('/en');

    await expect
      .poll(() =>
        tiles.terrain.some(
          (tile) =>
            tile.z >= regionZoom && tileCovers(tile, regionTowns.Sutton),
        ),
      )
      .toBe(true);
    await expect(
      page.getByRole('link', { name: 'Terrain Tiles' }),
    ).toBeVisible();
  },
);

test(
  'zoom in shows the region in more detail',
  { tag: '@phone-only' },
  async ({ page }) => {
    const tiles = await recordMapTiles(page);
    const deepest = () => Math.max(...tiles.vector.map(({ z }) => z));

    await page.goto('/en');
    await expect.poll(() => tiles.vector.length).toBeGreaterThan(0);
    const regionDetail = deepest();

    await page.getByRole('button', { name: 'Zoom in' }).click();

    await expect.poll(deepest).toBeGreaterThan(regionDetail);
  },
);

test(
  'a map loaded without room shows the region once it gets room',
  { tag: '@phone-only' },
  async ({ page }) => {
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
  },
);

test('map fills the whole screen, under the title and menu button', async ({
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
  // The title and menu button float over the map's top edge.
  const header = await page.getByRole('banner').boundingBox();
  expect((header?.y ?? 0) + (header?.height ?? 0)).toBeLessThanOrEqual(80);
  // Nothing sticks out past the screen.
  const size = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    scrollHeight: document.documentElement.scrollHeight,
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  expect(size.scrollWidth).toBeLessThanOrEqual(size.width);
  expect(size.scrollHeight).toBeLessThanOrEqual(size.height);
});

test.describe('on a narrow phone', { tag: '@phone-only' }, () => {
  // Narrower than the phone project's Pixel 7, as many phones are.
  const viewport = { width: 360, height: 780 };
  test.use({ viewport });

  // The French title is the longer one.
  test('map gets the whole screen', async ({ page }) => {
    await recordMapTiles(page);

    await page.goto('/fr');

    const map = page.getByRole('region', { name: 'Carte : Brome-Missisquoi' });
    await expect(map).toBeVisible();
    const box = await map.boundingBox();
    expect(box?.height).toBeCloseTo(viewport.height, 0);
  });
});

// Where the filter chips end, under the header and the search bar (design
// system, "Header").
const TOP_CONTROLS_HEIGHT = 188;

test('map opens on the whole of Brome-Missisquoi, as large as the screen allows, the land around it faded', async ({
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
  // As large as the room under the header and the filter chips allows.
  const underControls = mapBox.height - TOP_CONTROLS_HEIGHT;
  expect(region.y).toBeGreaterThanOrEqual(mapBox.y + TOP_CONTROLS_HEIGHT - 1);
  expect(
    Math.max(region.width / mapBox.width, region.height / underControls),
  ).toBeGreaterThanOrEqual(0.85);
  await expect(map.getByTestId('outside-region')).toBeVisible();
});

test(
  'snow falls continuously on a small phone unless motion is reduced',
  { tag: '@phone-only' },
  async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/en');
    const map = page.locator('.leaflet-container');
    const snow = () =>
      map.evaluate((element) => {
        const style = getComputedStyle(element, '::after');
        return [style.animationIterationCount, style.pointerEvents];
      });
    await expect.poll(snow).toEqual(['infinite', 'none']);
    const position = () =>
      map.evaluate((element) => getComputedStyle(element, '::after').transform);
    const initial = await position();
    await expect.poll(position).not.toBe(initial);

    // Hit-test just the snow layer at the bottom-left corner of the tilted layer.
    await page.addStyleTag({
      content: `
        .leaflet-container { pointer-events: none !important; }
        .leaflet-container::after { pointer-events: auto !important; animation: none !important; }
      `,
    });
    const coversCorner = () =>
      map.evaluate((element) => {
        const { left, bottom } = element.getBoundingClientRect();
        return document
          .elementsFromPoint(left + 1, bottom - 2)
          .includes(element);
      });
    expect(await coversCorner()).toBe(true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await coversCorner()).toBe(false);
  },
);
