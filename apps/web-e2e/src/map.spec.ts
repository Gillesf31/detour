import { test, expect, type Page } from '@playwright/test';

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
const regionZoom = 9;

// A transparent 1×1 PNG, so tests never hit the OpenStreetMap tile servers.
const blankTile = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

interface Tile {
  z: number;
  x: number;
  y: number;
}

async function recordOpenStreetMapTiles(page: Page): Promise<Tile[]> {
  const tiles: Tile[] = [];
  await page.route('https://tile.openstreetmap.org/**', (route) => {
    const [z, x, y] = new URL(route.request().url()).pathname
      .replace('.png', '')
      .split('/')
      .filter(Boolean)
      .map(Number);
    tiles.push({ z, x, y });
    return route.fulfill({ contentType: 'image/png', body: blankTile });
  });
  return tiles;
}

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
  const tiles = await recordOpenStreetMapTiles(page);

  await page.goto('/');

  await expect(
    page.getByRole('region', { name: 'Map of Brome-Missisquoi' }),
  ).toBeVisible();
  await expect(page.getByText('OpenStreetMap')).toBeVisible();

  for (const [town, position] of Object.entries(regionTowns)) {
    await expect
      .poll(
        () =>
          tiles.some(
            (tile) => tile.z >= regionZoom && tileCovers(tile, position),
          ),
        { message: `${town} is on the map` },
      )
      .toBe(true);
  }
});

test('map stays inside the screen', async ({ page }) => {
  await recordOpenStreetMapTiles(page);

  await page.goto('/');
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

test('map fills the screen below the title', async ({ page }) => {
  await recordOpenStreetMapTiles(page);

  await page.goto('/');

  const map = page.getByRole('region', { name: 'Map of Brome-Missisquoi' });
  await expect(map).toBeVisible();
  const viewport = page.viewportSize();
  const box = await map.boundingBox();
  expect(box?.width).toBe(viewport?.width);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(
    viewport?.height ?? 0,
    0,
  );
});
