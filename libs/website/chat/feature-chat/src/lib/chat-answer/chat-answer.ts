import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { injectActiveLanguage, placePath } from '@detour/shared/i18n';
import { stopsOnTheMap } from '@detour/website/chat/domain';
import { inLocale, type Place } from '@detour/website/places/domain';
import { TranslocoPipe } from '@jsverse/transloco';

/** What /chat answered: the AI's sentence and the places, in order. */
export interface ChatAnswerView {
  readonly sentence?: string;
  readonly stops: readonly string[];
}

/** One place of the answer, as its card shows it. */
interface StopCard {
  readonly number: number;
  readonly name: string;
  readonly highlight: string;
  /** Opens the place as picking its pin does. */
  readonly path: string;
}

@Component({
  selector: 'dt-chat-answer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe],
  template: `
    <section class="flex flex-col gap-4">
      @if (cards().length) {
        @if (answer().sentence?.trim(); as sentence) {
          <p class="text-body text-ink">{{ sentence }}</p>
        }
        <ol class="flex flex-col gap-2">
          @for (card of cards(); track card.number) {
            <li>
              <a
                [routerLink]="card.path"
                class="flex items-start gap-4 rounded-md bg-surface-raised p-4 shadow-md hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span
                  class="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-label text-on-primary"
                  >{{ card.number }}</span
                >
                <span class="flex flex-col">
                  <span class="text-heading text-ink">{{ card.name }}</span>
                  <span class="text-body-sm text-ink-muted">{{
                    card.highlight
                  }}</span>
                </span>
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

  protected readonly cards = computed((): readonly StopCard[] => {
    const language = this.language();
    const places = new Map(this.places().map((place) => [place.id, place]));
    // The page's places come from the last publish; /chat reads Directus as
    // it is now, so a stop may be a place the page does not have yet.
    return stopsOnTheMap(this.answer().stops, [...places.keys()])
      .flatMap((id) => places.get(id) ?? [])
      .map((place, index) => ({
        number: index + 1,
        name: inLocale(place.name, language),
        highlight: inLocale(place.highlight, language),
        path: placePath(place.id, language),
      }));
  });
}
