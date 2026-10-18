import type { Page } from '@playwright/test';

// A transparent 1×1 PNG, so tests never hit the OpenStreetMap tile servers.
const blankTile = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

export interface Tile {
  z: number;
  x: number;
  y: number;
}

export async function recordOpenStreetMapTiles(page: Page): Promise<Tile[]> {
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
