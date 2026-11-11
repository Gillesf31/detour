import { CATEGORIES, type Category } from './categories';
import { createCoordinates, type Coordinates } from './coordinates';
import { createLocalizedText, type LocalizedText } from './localized-text';

export interface Photo {
  /** Address of the image file: a path from the website root, or a full URL. */
  readonly src: string;
  readonly alt: LocalizedText;
}

/** How long to plan on site, from under 30 minutes to a full day. */
export const VISIT_LENGTHS = ['short', 'hour', 'halfDay', 'day'] as const;
export type VisitLength = (typeof VISIT_LENGTHS)[number];

/** In calendar order, so seasons always list the same way. */
export const SEASONS = ['spring', 'summer', 'fall', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

/**
 * `paid` is paying to get in; `someFees` is a place anyone can walk into for
 * free where some things cost money, like summer parking or rentals.
 */
export const COSTS = ['free', 'someFees', 'paid'] as const;
export type Cost = (typeof COSTS)[number];

export const EFFORTS = ['easy', 'moderate', 'hard'] as const;
export type Effort = (typeof EFFORTS)[number];

/**
 * What every place tells at a glance, each picked from a short list so it
 * means the same on a trail as in a museum. A fact nobody has checked yet
 * is left out.
 */
export interface PlaceFacts {
  readonly visitLength?: VisitLength;
  /** The seasons to go, from spring to winter; all four means all year. */
  readonly seasons?: readonly Season[];
  readonly cost?: Cost;
  readonly effort?: Effort;
}

export const MAX_TIPS = 3;

/** A place worth the trip, shown as a pin on the map. */
export interface Place {
  readonly id: string;
  readonly coordinates: Coordinates;
  /** Where the route ends, when the spot to drive to isn't the pin. */
  readonly arrivalPoint?: Coordinates;
  readonly name: LocalizedText;
  /** Why go: one sentence on what makes it worth the trip. */
  readonly highlight: LocalizedText;
  readonly description: LocalizedText;
  /** What it is, which gives its pin; left out until someone picks one. */
  readonly category?: Category;
  /** What else it is, for search: never the main category, once each. */
  readonly otherCategories: readonly Category[];
  readonly facts: PlaceFacts;
  /** Short practical tips, at most `MAX_TIPS`. */
  readonly tips: readonly LocalizedText[];
  /** At least one; the first one opens the place. */
  readonly photos: readonly Photo[];
}

/** A place as it is stored, before its rules are checked. */
export interface PlaceData
  extends Omit<Place, 'category' | 'otherCategories' | 'facts' | 'tips'> {
  readonly category?: string;
  readonly otherCategories?: readonly string[];
  readonly facts?: {
    readonly visitLength?: string;
    readonly seasons?: readonly string[];
    readonly cost?: string;
    readonly effort?: string;
  };
  readonly tips?: readonly LocalizedText[];
}

export function createPlace(data: PlaceData): Place {
  if (!data.id?.trim()) {
    throw new Error('A place needs an id');
  }
  if (!data.photos?.length) {
    throw new Error('A place needs at least one photo');
  }
  const tips = data.tips ?? [];
  if (tips.length > MAX_TIPS) {
    throw new Error(`A place has at most ${MAX_TIPS} tips`);
  }
  return {
    id: data.id,
    coordinates: createCoordinates(data.coordinates),
    ...(data.arrivalPoint && {
      arrivalPoint: createCoordinates(data.arrivalPoint),
    }),
    name: createLocalizedText(data.name),
    highlight: createLocalizedText(data.highlight),
    description: createLocalizedText(data.description),
    ...createCategories(data.category, data.otherCategories ?? []),
    facts: createFacts(data.facts ?? {}),
    tips: tips.map(createLocalizedText),
    photos: data.photos.map(createPhoto),
  };
}

function createPhoto({ src, alt }: Photo): Photo {
  if (!src?.trim()) {
    throw new Error('A photo needs a file');
  }
  return { src, alt: createLocalizedText(alt) };
}

function createCategories(
  main: string | undefined,
  others: readonly string[],
): Pick<Place, 'category' | 'otherCategories'> {
  if (!main) {
    if (others.length > 0) {
      throw new Error('A place needs a main category before other ones');
    }
    return { otherCategories: [] };
  }
  const category = oneOf(CATEGORIES, main, 'category');
  const otherCategories = new Set(
    others.map((other) => oneOf(CATEGORIES, other, 'category')),
  );
  otherCategories.delete(category);
  return { category, otherCategories: [...otherCategories] };
}

function createFacts({
  visitLength,
  seasons,
  cost,
  effort,
}: NonNullable<PlaceData['facts']>): PlaceFacts {
  return {
    ...(visitLength && {
      visitLength: oneOf(VISIT_LENGTHS, visitLength, 'time to plan'),
    }),
    ...(seasons && { seasons: createSeasons(seasons) }),
    ...(cost && { cost: oneOf(COSTS, cost, 'cost') }),
    ...(effort && { effort: oneOf(EFFORTS, effort, 'effort') }),
  };
}

function createSeasons(seasons: readonly string[]): readonly Season[] {
  if (seasons.length === 0) {
    throw new Error('A place needs at least one season, or none listed');
  }
  const picked = new Set(
    seasons.map((season) => oneOf(SEASONS, season, 'season')),
  );
  return SEASONS.filter((season) => picked.has(season));
}

function oneOf<T extends string>(
  allowed: readonly T[],
  value: string,
  fact: string,
): T {
  if (!(allowed as readonly string[]).includes(value)) {
    throw new Error(`Unknown ${fact}: ${value}`);
  }
  return value as T;
}
