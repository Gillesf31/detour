import { test, expect, type Response } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import { groupOf, pinOf } from './support/places';

// The places curated by the founders, in libs/website/places/adapters/static.
const curatedPlaces = [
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

test(
  'map shows every curated place, as a pin or in a group',
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);

    await page.goto('/en');

    for (const name of curatedPlaces) {
      const marker = pinOf(page, name).or(groupOf(page, name));
      await expect(marker, `${name} has a pin or a group`).toHaveCount(1);
      await expect(marker).toBeInViewport();
    }
  },
);

// A place edit replaces the places file and leaves the app's code as it is
// (technical README, "Place data").
test(
  "the map's places come from the places file, not from the app's code",
  { tag: '@phone-only' },
  async ({ page }) => {
    await recordMapTiles(page);
    // Kept as responses and read once the pins show, the ones received by
    // then: a body read as each response arrives fails the test when a
    // script lands after the last check, as on a fast machine.
    const scripts: Response[] = [];
    page.on('response', (response) => {
      if (new URL(response.url()).pathname.endsWith('.js')) {
        scripts.push(response);
      }
    });
    const placesFile = page.waitForResponse('**/data/places.json');

    await page.goto('/en');
    // The map and its pins are the last code to load.
    await expect(
      pinOf(page, 'Round Top').or(groupOf(page, 'Round Top')),
    ).toHaveCount(1);

    expect((await placesFile).ok()).toBe(true);
    const code = await Promise.all(scripts.map((script) => script.text()));
    expect(code.length).toBeGreaterThan(0);
    for (const script of code) {
      expect(script).not.toContain('Round Top');
    }
  },
);
