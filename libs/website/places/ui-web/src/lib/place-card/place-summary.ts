import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SEASONS, type PlaceFacts } from '@detour/website/places/domain';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';

/** The same short description and quick facts on the map and in an itinerary. */
@Component({
  selector: 'dt-place-summary',
  imports: [TranslocoPipe],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <p class="rounded-md bg-primary-soft px-3 py-2 text-body text-ink">
      {{ place().highlight }}
    </p>
    @if (hasFacts()) {
      <dl class="grid grid-cols-2 gap-x-4 gap-y-2 text-body-sm text-ink">
        @if (place().facts.visitLength; as visitLength) {
          <div class="flex items-center gap-2">
            <svg
              viewBox="0 0 24 24"
              class="size-5 shrink-0 fill-none stroke-primary stroke-2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path
                d="M12 7v5l3 3"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <dt class="sr-only">
              {{ 'placeCard.facts.visitLength.label' | transloco }}
            </dt>
            <dd>
              {{ 'placeCard.facts.visitLength.' + visitLength | transloco }}
            </dd>
          </div>
        }
        @if (seasons(); as seasons) {
          <div class="flex items-center gap-2">
            <svg
              viewBox="0 0 24 24"
              class="size-5 shrink-0 fill-none stroke-primary stroke-2"
              aria-hidden="true"
            >
              <rect x="4" y="5" width="16" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M4 11h16" stroke-linecap="round" />
            </svg>
            <dt class="sr-only">
              {{ 'placeCard.facts.seasons.label' | transloco }}
            </dt>
            <dd>{{ seasons }}</dd>
          </div>
        }
        @if (place().facts.cost; as cost) {
          <div class="flex items-center gap-2">
            <svg
              viewBox="0 0 24 24"
              class="size-5 shrink-0 fill-none stroke-primary stroke-2"
              aria-hidden="true"
            >
              <path
                d="M15 5v2M15 11v2M15 17v2M5 5h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7a2 2 0 0 1 2-2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <dt class="sr-only">
              {{ 'placeCard.facts.cost.label' | transloco }}
            </dt>
            <dd>{{ 'placeCard.facts.cost.' + cost | transloco }}</dd>
          </div>
        }
        @if (place().facts.effort; as effort) {
          <div class="flex items-center gap-2">
            <svg
              viewBox="0 0 24 24"
              class="size-5 shrink-0 fill-none stroke-primary stroke-2"
              aria-hidden="true"
            >
              <circle cx="13" cy="4" r="1" />
              <path
                d="M7 21l3-4M16 21l-2-4-3-3 1-6M6 12l2-3 4-1 3 3 3 1"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <dt class="sr-only">
              {{ 'placeCard.facts.effort.label' | transloco }}
            </dt>
            <dd>
              {{ 'placeCard.facts.effort.' + effort | transloco }}
            </dd>
          </div>
        }
      </dl>
    }
  `,
})
export class PlaceSummary {
  readonly place = input.required<{ highlight: string; facts: PlaceFacts }>();
  private readonly transloco = inject(TranslocoService);
  private readonly translation = toSignal(this.transloco.selectTranslation());
  protected readonly hasFacts = computed(
    () => Object.keys(this.place().facts).length > 0,
  );
  /** "Summer, fall", or "All year" when every season is good. */
  protected readonly seasons = computed(() => {
    this.translation();
    const seasons = this.place().facts.seasons;
    if (!seasons) return undefined;
    if (seasons.length === SEASONS.length) {
      return this.transloco.translate('placeCard.facts.seasons.allYear');
    }
    const list = seasons
      .map((season) =>
        this.transloco.translate(`placeCard.facts.seasons.${season}`),
      )
      .join(', ');
    return list.charAt(0).toLocaleUpperCase() + list.slice(1);
  });
}
