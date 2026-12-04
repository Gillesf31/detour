import { computed, inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  CARRIED_UNLOCKED_AREAS,
  areaListWording,
} from '@detour/website/places/data-access';
import { translateSignal, TranslocoService } from '@jsverse/transloco';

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
  const transloco = inject(TranslocoService);
  const translation = toSignal(transloco.selectTranslation());
  const params = computed(() => {
    translation();
    const { key, params } = areaListWording(areas);
    return { areas: transloco.translate(`areas.${key}`, params) };
  });
  const anywhere = areas.length ? '' : 'Anywhere';
  return {
    title: translateSignal(`shell.title${anywhere}`, params),
    description: translateSignal(`shell.description${anywhere}`, params),
  };
}
