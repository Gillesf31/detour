import type { AreaKind } from './area-kinds';

/** Something on the map screen, in pixels at the current zoom. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Where an area's label would sit on screen, and what kind of area it is. */
export interface LabelBox extends Box {
  readonly kind: AreaKind;
}

/** Labels earlier in the list win when two would cover each other. */
const importance: readonly AreaKind[] = [
  'comingSoon',
  'outsideQuebec',
  'noPlacesYet',
];

/** Whether two boxes overlap or touch: one would crowd the other. */
function touch(a: Box, b: Box): boolean {
  return (
    a.left <= b.right &&
    b.left <= a.right &&
    a.top <= b.bottom &&
    b.top <= a.bottom
  );
}

/**
 * The area labels that can show without covering a place, nor a more
 * important label that shows. Places come first, then labels by kind;
 * the labels keep their order.
 */
export function labelsThatFit<Label extends LabelBox>(
  labels: readonly Label[],
  places: readonly Box[],
): Label[] {
  const rank = ({ kind }: LabelBox) => importance.indexOf(kind);
  const shown: Label[] = [];
  for (const label of [...labels].sort((a, b) => rank(a) - rank(b))) {
    const covers = (box: Box) => touch(label, box);
    if (!places.some(covers) && !shown.some(covers)) shown.push(label);
  }
  return labels.filter((label) => shown.includes(label));
}
