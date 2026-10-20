import { test, expect, type Page } from '@playwright/test';
import { recordMapTiles } from './support/map-tiles';
import {
  groupOf,
  mapSettled,
  markersOf,
  openPlace,
  pinOf,
} from './support/places';

// Design system colours, see docs/design-system.md.
const accent = 'rgb(184, 86, 43)';

/** Pairs of markers whose 44×44 px tap areas touch or overlap. */
async function crowdedMarkers(page: Page): Promise<string[]> {
  return markersOf(page).evaluateAll((markers) => {
    const boxes = markers.map((marker) => ({
      name: marker.textContent?.trim() ?? '',
      box: marker.getBoundingClientRect(),
    }));
    const crowded: string[] = [];
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => {
        const apart =
          a.box.right < b.box.left ||
          b.box.right < a.box.left ||
          a.box.bottom < b.box.top ||
          b.box.bottom < a.box.top;
        if (!apart) crowded.push(`${a.name} / ${b.name}`);
      }),
    );
    return crowded;
  });
}

test.beforeEach(async ({ page }) => {
  await recordMapTiles(page);
  await page.goto('/en');
});

test('places too close for their own pins show as one group with their count', async ({
  page,
}) => {
  const group = groupOf(page, 'Douglass Beach');

  await expect(group).toHaveAccessibleName(
    '2 places: Douglass Beach, Brome County Historical Museum',
  );
  await expect(group).toHaveText('2');
  await expect(group).toBeInViewport();
  await expect(pinOf(page, 'Douglass Beach')).toHaveCount(0);
  await expect(pinOf(page, 'Brome County Historical Museum')).toHaveCount(0);
});

test('no pin or group covers another, whatever the zoom', async ({ page }) => {
  await expect(markersOf(page).first()).toBeVisible();

  for (let zoomIns = 0; zoomIns < 4; zoomIns++) {
    await mapSettled(page);
    expect(await crowdedMarkers(page), `after ${zoomIns} zoom-ins`).toEqual([]);
    await page.getByRole('button', { name: 'Zoom in' }).click();
  }
});

test('tapping a group zooms in until its places have their own pins', async ({
  page,
}) => {
  await groupOf(page, 'Douglass Beach').click();

  await mapSettled(page);
  await expect(pinOf(page, 'Douglass Beach')).toBeInViewport();
  await expect(pinOf(page, 'Brome County Historical Museum')).toBeInViewport();
  await expect(groupOf(page, 'Douglass Beach')).toHaveCount(0);
});

test('zooming back out brings close places together again', async ({
  page,
}) => {
  await groupOf(page, 'Douglass Beach').click();
  await mapSettled(page);
  await expect(pinOf(page, 'Douglass Beach')).toBeVisible();

  for (let zoomOuts = 0; zoomOuts < 3; zoomOuts++) {
    await page.getByRole('button', { name: 'Zoom out' }).click();
  }

  await expect(groupOf(page, 'Douglass Beach')).toHaveAccessibleName(
    /^\d+ places: .*Douglass Beach.*Brome County Historical Museum/,
  );
});

test('the open place keeps its own pin when zooming out', async ({
  page,
  isMobile,
}) => {
  // eslint-disable-next-line playwright/no-skipped-test -- one layout's journey
  test.skip(isMobile, 'On a phone the card covers the page until closed');
  await openPlace(page, 'Douglass Beach');
  await expect(
    page.getByRole('dialog', { name: 'Douglass Beach' }),
  ).toBeVisible();

  for (let zoomOuts = 0; zoomOuts < 3; zoomOuts++) {
    await page.getByRole('button', { name: 'Zoom out' }).click();
  }
  await mapSettled(page);

  await expect(pinOf(page, 'Douglass Beach')).toHaveCSS('color', accent);
  await expect(groupOf(page, 'Douglass Beach')).toHaveCount(0);
  await expect(
    page.getByRole('dialog', { name: 'Douglass Beach' }),
  ).toBeVisible();
});
