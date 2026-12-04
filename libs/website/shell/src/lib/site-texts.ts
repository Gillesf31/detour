import { computed, inject, type Signal } from '@angular/core';
import {
  CARRIED_UNLOCKED_AREAS,
  injectUnlockedAreasText,
} from '@detour/website/places/data-access';
import { translateSignal } from '@jsverse/transloco';

/**
 * The site's title and description, naming the unlocked areas the page
 * arrived with, the one with the most places first, cut short from four
 * (docs/unlocking-areas.md, rule 6); Québec while there are none, or the
 * page carries none (`nx serve` in the browser).
 */
export function injectSiteTexts(): {
  title: Signal<string>;
  description: Signal<string>;
} {
  const areas = inject(CARRIED_UNLOCKED_AREAS) ?? [];
  const text = injectUnlockedAreasText(() => areas);
  const params = computed(() => ({ areas: text() ?? '' }));
  const anywhere = areas.length ? '' : 'Anywhere';
  return {
    title: translateSignal(`shell.title${anywhere}`, params),
    description: translateSignal(`shell.description${anywhere}`, params),
  };
}
