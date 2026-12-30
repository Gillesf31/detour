import { expect, type Page } from '@playwright/test';

/** The map of the suggestion page, under its fixed pin. */
export function pinMapOf(page: Page) {
  return page.getByRole('region', { name: 'Map to place the pin' });
}

/** The zoom the suggestion page's map says it is at. */
async function zoomOf(page: Page): Promise<number> {
  return Number(await pinMapOf(page).getAttribute('data-zoom'));
}

/**
 * Zooms the suggestion page's map in, a tap at a time, until it is close
 * enough to place the pin (zoom 14, about a village). Each tap waits for the
 * map to get there, since a tap during a zoom is lost.
 */
export async function zoomInToTheStreets(page: Page): Promise<void> {
  const zoomIn = pinMapOf(page).getByRole('button', { name: 'Zoom in' });
  await expect(pinMapOf(page)).toHaveAttribute('data-zoom', /\d/);
  for (let tap = 0; tap < 12 && (await zoomOf(page)) < 14; tap++) {
    const before = await zoomOf(page);
    await zoomIn.click();
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(before);
  }
  expect(await zoomOf(page)).toBeGreaterThanOrEqual(14);
}
