import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import { LAUNCH_SIGNUP } from '@detour/website/chat/data-access';
import { launchEmail } from '@detour/website/chat/domain';
import type { Place } from '@detour/website/places/domain';
import { translateSignal, TranslocoPipe } from '@jsverse/transloco';
import { EmailField, FieldError } from '@detour/shared/ui-web';
import { ChatAnswer } from './chat-answer/chat-answer';

const outings = [
  { key: 'beach', stops: ['brome-county-museum', 'douglass-beach'] },
  { key: 'hike', stops: ['round-top'] },
  { key: 'food', stops: ['la-colline-aux-bleuets', 'orpailleur-vineyard'] },
] as const;

@Component({
  selector: 'dt-day-trips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmailField, FieldError, ChatAnswer, TranslocoPipe, RouterLink],
  template: ` <main
    class="mx-auto flex max-w-3xl flex-col gap-6 px-4 pt-19 pb-10 text-body text-ink md:pt-23"
  >
    <header class="overflow-hidden rounded-md bg-primary-soft">
      <div class="relative isolate">
        <img
          src="/guide-hills.svg"
          alt=""
          class="absolute inset-x-0 bottom-0 -z-10 w-full"
        />
        <div
          class="flex flex-col gap-2 px-5 pt-5 pb-[25%] sm:w-3/5 sm:pt-7 sm:pb-[12%] sm:pl-7"
        >
          <div class="flex items-center gap-2 text-primary">
            <span class="ai-guide-mark size-7" aria-hidden="true"></span>
            <span class="font-bold">{{ 'preview.link' | transloco }}</span>
            <span class="border-l border-primary/40 pl-2 text-label">{{
              'preview.soon' | transloco
            }}</span>
          </div>
          <h1 class="text-title text-primary sm:text-display">
            {{ 'preview.title' | transloco }}
          </h1>
          <p class="text-body-sm sm:text-body">
            {{ 'preview.intro' | transloco }}
          </p>
        </div>
      </div>
      <div
        class="flex flex-wrap items-center gap-x-2 gap-y-1 bg-primary px-5 py-3 text-body-sm text-on-primary sm:px-7"
      >
        <span>{{ 'preview.price' | transloco }}</span>
        <a
          class="font-semibold underline underline-offset-2"
          [routerLink]="['/', language()]"
          >{{ 'preview.map' | transloco }}</a
        >
      </div>
    </header>
    <section class="flex flex-col gap-4">
      <h2 class="text-heading">{{ 'preview.sample' | transloco }}</h2>
      <div class="grid grid-cols-3 gap-2 sm:gap-4">
        @for (trip of outings; track trip.key) {
          <button
            type="button"
            class="relative flex flex-col overflow-hidden rounded-md bg-surface-raised text-ink shadow-sm hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary aria-pressed:bg-primary aria-pressed:text-on-primary aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-surface"
            [attr.aria-pressed]="trip === selected()"
            (click)="selected.set(trip)"
          >
            @if (photos.get(trip.key); as photo) {
              <img
                [src]="photo"
                alt=""
                class="aspect-[5/3] w-full object-cover sm:aspect-[5/2]"
              />
            } @else {
              <span
                class="grid aspect-[5/3] w-full place-items-center bg-primary-soft sm:aspect-[5/2]"
                ><span
                  aria-hidden="true"
                  class="ai-guide-mark size-7 text-primary"
                ></span
              ></span>
            }
            <span
              class="my-auto w-full px-1 py-2 text-label sm:text-body-sm sm:font-semibold"
              >{{ 'preview.' + trip.key + '.label' | transloco }}</span
            >
            @if (trip === selected()) {
              <span
                class="absolute top-2 right-2 grid size-5 place-items-center rounded-full bg-primary text-on-primary ring-2 ring-surface"
              >
                <svg
                  viewBox="0 0 16 16"
                  aria-hidden="true"
                  class="size-3.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="m3 8 3.5 3.5L13 5" />
                </svg>
              </span>
            }
          </button>
        }
      </div>
      <div class="mt-2 flex flex-col gap-4" aria-live="polite">
        <p
          class="max-w-[90%] self-end rounded-md rounded-br-none bg-primary-soft px-4 py-3 sm:max-w-[75%]"
        >
          {{ 'preview.' + selected().key + '.question' | transloco }}
        </p>
        <div class="flex items-start gap-3">
          <span
            aria-hidden="true"
            class="ai-guide-mark mt-1 size-7 text-primary"
          ></span>
          <div class="flex flex-col gap-1">
            <strong class="text-body-sm text-primary">{{
              'preview.link' | transloco
            }}</strong>
            <p>{{ 'preview.' + selected().key + '.answer' | transloco }}</p>
          </div>
        </div>
        @if (hasStops()) {
          <dt-chat-answer
            [answer]="{ stops: selected().stops }"
            [places]="places"
          />
        } @else {
          <p>{{ 'preview.unavailable' | transloco }}</p>
        }
      </div>
    </section>
    <section class="flex flex-col gap-3 rounded-md bg-primary-soft p-4 md:p-6">
      <h2 class="text-heading">{{ 'preview.notify' | transloco }}</h2>
      <p>{{ 'preview.promise' | transloco }}</p>
      @if (state() === 'saved') {
        <p role="status" class="font-bold">{{ 'preview.saved' | transloco }}</p>
      } @else {
        <!-- Wait for Angular to handle the form before accepting an address. -->
        @defer (on immediate) {
          <form
            novalidate
            (submit)="$event.preventDefault(); submit(email)"
            class="flex flex-col gap-2"
          >
            @let example = 'preview.emailPlaceholder' | transloco;
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start">
              <dt-email-field
                #email
                class="sm:flex-1"
                fieldId="launch-email"
                [label]="'preview.email' | transloco"
                [placeholder]="example"
                [maxLength]="254"
                [value]="address()"
                (valueChange)="edit($event)"
                [disabled]="state() === 'saving'"
                [error]="
                  state() === 'invalid'
                    ? ('preview.invalid' | transloco: { example })
                    : null
                "
              />
              <button
                class="sm:mt-7 min-h-11 rounded-md bg-primary px-4 text-label text-on-primary hover:bg-primary-strong disabled:opacity-60"
                [disabled]="state() === 'saving'"
              >
                {{ 'preview.submit' | transloco }}
              </button>
            </div>
            @if (state() === 'failed') {
              <dt-field-error [message]="'preview.failed' | transloco" />
            }
            <p class="text-caption text-ink-muted">
              {{ 'contact.protected' | transloco }}
              <a
                href="https://www.cloudflare.com/privacypolicy/"
                target="_blank"
                rel="noopener"
                class="underline hover:text-ink"
                >{{ 'contact.policy' | transloco }}</a
              >
            </p>
          </form>
        }
      }
    </section>
  </main>`,
})
export class DayTrips {
  protected readonly outings = outings;
  protected readonly selected = signal<(typeof outings)[number]>(outings[0]);
  protected readonly language = injectActiveLanguage();
  protected readonly places: readonly Place[] =
    inject(ActivatedRoute).snapshot.data['places'];
  private readonly photoById = new Map(
    this.places.map((place) => [place.id, place.photos[0]?.src]),
  );
  // Prefer the destination (the beach, summit or vineyard) over the first stop.
  protected readonly photos = new Map(
    outings.map((trip) => [
      trip.key,
      [...trip.stops]
        .reverse()
        .map((id) => this.photoById.get(id))
        .find(Boolean),
    ]),
  );
  protected readonly hasStops = computed(() =>
    this.selected().stops.every((id) => this.photoById.has(id)),
  );
  protected readonly address = signal('');
  protected readonly state = signal<
    'idle' | 'saving' | 'saved' | 'invalid' | 'failed'
  >('idle');
  private readonly signup = inject(LAUNCH_SIGNUP);

  constructor() {
    const title = translateSignal('preview.title'),
      description = translateSignal('preview.intro');
    showPageHead(() => ({ title: title(), description: description() }));
  }

  protected edit(value: string) {
    this.address.set(value);
    if (this.state() === 'invalid' && !launchEmail(value)) return;
    this.state.set('idle');
  }

  protected async submit(field: EmailField) {
    if (this.state() === 'saving') return;
    const email = launchEmail(this.address());
    if (!email) {
      this.state.set('invalid');
      field.focus();
      return;
    }
    this.state.set('saving');
    try {
      this.state.set(
        (await this.signup(email, this.language())) ? 'saved' : 'failed',
      );
    } catch {
      this.state.set('failed');
    }
  }
}
