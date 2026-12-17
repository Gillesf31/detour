import { computed, inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { areaListWording } from '@detour/website/places/domain';
import { TranslocoService } from '@jsverse/transloco';

/**
 * The unlocked areas as the site's title, description and map name them, in
 * the page's language: the `areas.*` translation that fits their number,
 * cut short from four (docs/unlocking-areas.md, rule 6). `null` while no
 * area is unlocked, for the texts to say Québec their own way, and until the
 * translations have loaded: the shell asks before they have.
 */
export function injectUnlockedAreasText(
  areas: () => readonly string[],
): Signal<string | null> {
  const transloco = inject(TranslocoService);
  const translation = toSignal(transloco.selectTranslation());
  return computed(() => {
    if (!translation()) return null;
    const { key, params } = areaListWording(areas());
    return key === 'none' ? null : transloco.translate(`areas.${key}`, params);
  });
}
