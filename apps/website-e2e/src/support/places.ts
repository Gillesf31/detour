import { expect, type Locator, type Page } from '@playwright/test';

// In either language of the site.
const MAP = /^(Map of|Carte de) Brome-Missisquoi$/;
const ZOOM_OUT = /^(Zoom out|Zoom arrière)$/;

export function mapOf(page: Page): Locator {
  return page.getByRole('region', { name: MAP });
}

/** The pin of one place, on its own. */
export function pinOf(page: Page, name: string): Locator {
  return mapOf(page).getByRole('button', { name, exact: true });
}

/** The group a place is in, while it is too close to others for a pin. */
export function groupOf(page: Page, name: string): Locator {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return mapOf(page).getByRole('button', {
    name: new RegExp(`^\\d+ (places|lieux) ?: (.+, )?${escaped}(, .+)?$`),
  });
}

/** Every pin and group on the map. */
export function markersOf(page: Page): Locator {
  return mapOf(page).locator('.leaflet-marker-pane [role="button"]');
}

/**
 * Waits for the map to stop moving: zooms start a frame after the tap,
 * animate, then regroup the pins.
 */
export async function mapSettled(page: Page): Promise<void> {
  const snapshot = () =>
    mapOf(page).evaluate((map) =>
      [
        map.className,
        ...[...map.querySelectorAll('.leaflet-map-pane, [role="button"]')].map(
          (element) =>
            `${element.getAttribute('aria-label') ?? element.textContent}@${
              (element as HTMLElement).style.transform
            }`,
        ),
      ].join('|'),
    );
  let last: string | undefined;
  let before: string | undefined;
  try {
    await expect
      .poll(
        async () => {
          const now = await snapshot();
          const still = now === last;
          before = last;
          last = now;
          return still;
        },
        { intervals: [300] },
      )
      .toBe(true);
  } catch (error) {
    // Name what kept moving, so a failure says where to look.
    const was = new Set(before?.split('|'));
    const is = new Set(last?.split('|'));
    const gone = [...was].filter((part) => !is.has(part));
    const came = [...is].filter((part) => !was.has(part));
    throw new Error(
      `The map kept moving.\nWas: ${gone.join(' ; ')}\nNow: ${came.join(' ; ')}\n\n${(error as Error).message}`,
    );
  }
}

/** Whether a tap at the middle of the locator would land on it. */
async function canTap(locator: Locator): Promise<boolean> {
  if ((await locator.count()) === 0) return false;
  return locator.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    return hit !== null && element.contains(hit);
  });
}

/**
 * Opens a place's details as a visitor would: tap its pin, or the group it
 * is in until it has a pin, zooming out when neither is in reach.
 */
export async function openPlace(page: Page, name: string): Promise<void> {
  const own = pinOf(page, name);
  const group = groupOf(page, name);
  await expect(own.or(group)).toHaveCount(1);
  for (let taps = 0; taps < 12; taps++) {
    await mapSettled(page);
    if (await canTap(own)) return own.click();
    if (await canTap(group)) await group.click();
    else await page.getByRole('button', { name: ZOOM_OUT }).click();
  }
  throw new Error(`Neither ${name} nor its group came in reach`);
}
