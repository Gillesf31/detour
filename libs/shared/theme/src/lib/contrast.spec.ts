import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const styles = readFileSync(
  resolve(import.meta.dirname, '../../../../../apps/website/src/styles.css'),
  'utf8',
);

/** The `--color-*` values declared in the first block opened by `opening`. */
function tokens(opening: string): Record<string, string> {
  const start = styles.indexOf(opening);
  expect(start, `no block ${opening}`).toBeGreaterThan(-1);
  const block = styles.slice(start, styles.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--color-([a-z-]+):\s*(#[0-9a-f]{6})/g)].map(
      ([, name, value]) => [name, value],
    ),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// The text pairs docs/design-system.md promises at WCAG AA.
const PAIRS = [
  ['ink', 'surface'],
  ['ink', 'surface-raised'],
  ['ink', 'primary-soft'],
  ['ink-muted', 'surface'],
  ['ink-muted', 'surface-raised'],
  ['ink-muted', 'primary-soft'],
  ['on-primary', 'primary'],
  ['on-primary', 'primary-strong'],
  ['primary', 'surface-raised'],
  ['accent', 'surface-raised'],
  // A place's category, on its card, in the colour of its family.
  ['pin-nature', 'surface-raised'],
  ['pin-food-and-drink', 'surface-raised'],
  ['pin-culture', 'surface-raised'],
  ['pin-hidden-gem', 'surface-raised'],
  // A search suggestion's category, on the row the visitor hovers or reached.
  ['pin-nature', 'primary-soft'],
  ['pin-food-and-drink', 'primary-soft'],
  ['pin-culture', 'primary-soft'],
  ['pin-hidden-gem', 'primary-soft'],
  // The icon on each family's pin.
  ['on-primary', 'pin-nature'],
  ['on-primary', 'pin-food-and-drink'],
  ['on-primary', 'pin-culture'],
  ['on-primary', 'pin-hidden-gem'],
] as const;

it("gives a dark device the same colours as a visitor's dark pick", () => {
  expect(tokens(":root:not([data-theme='light']) {")).toEqual(
    tokens(":root[data-theme='dark'] {"),
  );
});

describe.each([
  ['light', '@theme {'],
  ['dark', ":root[data-theme='dark'] {"],
])('the %s theme', (_, opening) => {
  const colours = tokens(opening);

  it('has a value for every colour token', () => {
    expect(Object.keys(colours).sort()).toEqual(
      Object.keys(tokens('@theme {')).sort(),
    );
  });

  it.each(PAIRS)('reads %s on %s at 4.5:1 or more', (text, ground) => {
    expect(contrast(colours[text], colours[ground])).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});
