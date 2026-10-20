/** Where a place's pin sits on screen, in pixels at the current zoom. */
export interface PinPosition {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

/** Pins shown as one marker: a place on its own, or a group of several. */
export interface PinGroup {
  readonly ids: readonly string[];
  readonly x: number;
  readonly y: number;
}

/**
 * Two pins are too close when their square tap areas, `tapArea` pixels wide,
 * touch or overlap: one would hide the other.
 */
function tooClose(a: PinGroup, b: PinGroup, tapArea: number): boolean {
  return Math.abs(a.x - b.x) <= tapArea && Math.abs(a.y - b.y) <= tapArea;
}

/** How far apart two pins are, measured like their square tap areas. */
function gap(a: PinPosition | PinGroup, b: PinPosition | PinGroup): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/**
 * Groups the pins that are too close to tap apart into one marker each,
 * until no marker covers another. The closest pins merge first, and a group
 * sits at the average position of its pins. The `standalone` pin, the place
 * whose details are open, always stays on its own.
 */
export function groupPins(
  pins: readonly PinPosition[],
  tapArea: number,
  standalone: string | null = null,
): PinGroup[] {
  const order = new Map(pins.map(({ id }, index) => [id, index]));
  const groups: PinGroup[] = pins
    .filter(({ id }) => id !== standalone)
    .map(({ id, x, y }) => ({ ids: [id], x, y }));

  for (;;) {
    let closest: [number, number] | undefined;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        if (!tooClose(groups[i], groups[j], tapArea)) continue;
        if (
          !closest ||
          gap(groups[i], groups[j]) <
            gap(groups[closest[0]], groups[closest[1]])
        ) {
          closest = [i, j];
        }
      }
    }
    if (!closest) break;

    const [i, j] = closest;
    const ids = [...groups[i].ids, ...groups[j].ids].sort(
      (a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0),
    );
    const members = pins.filter(({ id }) => ids.includes(id));
    groups[i] = {
      ids,
      x: average(members.map(({ x }) => x)),
      y: average(members.map(({ y }) => y)),
    };
    groups.splice(j, 1);
  }

  const alone = pins.find(({ id }) => id === standalone);
  if (alone) groups.push({ ids: [alone.id], x: alone.x, y: alone.y });
  return groups.sort(
    (a, b) => (order.get(a.ids[0]) ?? 0) - (order.get(b.ids[0]) ?? 0),
  );
}

/**
 * How many zoom steps, each doubling the distances on screen, the pins need
 * so that no two of them are too close any more: `Infinity` for pins at the
 * very same spot, which no zoom can separate.
 */
export function zoomStepsToSeparate(
  pins: readonly PinPosition[],
  tapArea: number,
): number {
  let steps = 0;
  for (const [i, a] of pins.entries()) {
    for (const b of pins.slice(i + 1)) {
      const apart = gap(a, b);
      if (apart === 0) return Infinity;
      if (apart > tapArea) continue;
      steps = Math.max(steps, Math.floor(Math.log2(tapArea / apart)) + 1);
    }
  }
  return steps;
}

function average(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
