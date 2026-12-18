import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectActiveLanguage, placePath } from '@detour/shared/i18n';
import { stopsOnTheMap } from '@detour/website/chat/domain';
import {
  PlaceSummary,
  FAMILY_COLOUR,
} from '@detour/website/places/ui-web/place-card';
import { familyOf, inLocale, type Place } from '@detour/website/places/domain';
import { TranslocoPipe } from '@jsverse/transloco';

/** What /chat answered: the AI's sentence and the places, in order. */
export interface ChatAnswerView {
  readonly sentence?: string;
  readonly stops: readonly string[];
}

@Component({
  selector: 'dt-chat-answer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PlaceSummary, RouterLink, TranslocoPipe],
  template: `
    <section class="flex flex-col gap-4">
      @if (cards().length) {
        @if (answer().sentence?.trim(); as sentence) {
          <p class="text-body text-ink">{{ sentence }}</p>
        }
        <ol class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          @for (card of cards(); track card.path) {
            <li class="min-w-0">
              <a
                [routerLink]="card.path"
                class="group block h-full overflow-hidden rounded-md bg-surface-raised shadow-md hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <div class="relative">
                  <img
                    class="aspect-video w-full bg-primary-soft object-cover"
                    [src]="card.photo.src"
                    [alt]="card.photo.alt"
                    loading="lazy"
                  />
                  <span
                    class="absolute top-3 left-3 grid size-8 place-items-center rounded-full bg-primary text-label text-on-primary ring-2 ring-surface-raised"
                    >{{ card.number }}</span
                  >
                </div>
                <div class="flex flex-col gap-4 p-4">
                  <hgroup>
                    @if (card.category; as category) {
                      <p [class]="'text-label ' + card.colour">
                        {{ 'categories.' + category | transloco }}
                      </p>
                    }
                    <h2
                      class="text-title wrap-break-word text-ink group-hover:underline"
                    >
                      {{ card.name }}
                    </h2>
                  </hgroup>
                  <dt-place-summary [place]="card" />
                </div>
              </a>
            </li>
          }
        </ol>
      } @else {
        <p class="text-body text-ink">{{ 'chat.noneFits' | transloco }}</p>
      }
    </section>
  `,
})
export class ChatAnswer {
  readonly answer = input.required<ChatAnswerView>();
  readonly places = input.required<readonly Place[]>();

  private readonly language = injectActiveLanguage();

  protected readonly cards = computed(() => {
    const language = this.language();
    const places = new Map(this.places().map((place) => [place.id, place]));
    // The page's places come from the last publish; /chat reads Directus as
    // it is now, so a stop may be a place the page does not have yet.
    return stopsOnTheMap(this.answer().stops, [...places.keys()])
      .flatMap((id) => places.get(id) ?? [])
      .map((place, index) => ({
        number: index + 1,
        photo: {
          src: place.photos[0].src,
          alt: inLocale(place.photos[0].alt, language),
        },
        facts: place.facts,
        category: place.category,
        colour: place.category ? FAMILY_COLOUR[familyOf(place.category)] : '',
        name: inLocale(place.name, language),
        highlight: inLocale(place.highlight, language),
        path: placePath(place.id, language),
      }));
  });
}
