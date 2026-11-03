import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  DestroyRef,
  inject,
  linkedSignal,
  resource,
  signal,
  viewChild,
  type Signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { injectActiveLanguage, segments } from '@detour/shared/i18n';
import { showPageHead } from '@detour/shared/page-head';
import { Theme } from '@detour/shared/theme';
import { GetPlace, ListPlaces } from '@detour/web/places/application';
import {
  areasAroundTheRegion,
  inLocale,
  kindOfArea,
  type Place,
} from '@detour/web/places/domain';
import { PlacesMap } from '@detour/web/places/ui-web';
import {
  PlaceCard,
  type PlaceCardView,
} from '@detour/web/places/ui-web/place-card';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, map } from 'rxjs';
// Types only: a value import would load Leaflet on the server.
import type {
  AreaLabel,
  PlacePin,
  ScreenArea,
} from '@detour/web/places/ui-web';

/**
 * The map with a pin per place; the popup of the picked one on computers;
 * and a place's own page over the map when the address names one.
 */
@Component({
  imports: [PlacesMap, PlaceCard, TranslocoPipe],
  selector: 'dt-places-map-page',
  host: { class: 'relative flex min-h-0 flex-1 flex-col' },
  // The hint floats over the bottom of the map, clear of the credits, and
  // under a place card (z-10). Deferred: Leaflet needs a browser, so
  // prerendered pages hold a placeholder of the same size and the map loads
  // on the visitor's device. A place's own page is not: prerendering writes
  // it into the HTML, for crawlers and link previews.
  template: `@if (!openPlace()) {
      <p
        class="pointer-events-none absolute inset-x-4 bottom-10 z-5 mx-auto w-fit rounded-full bg-surface-raised px-4 py-2 text-center text-body-sm text-ink-muted shadow-md"
      >
        {{ 'map.hint' | transloco }}
      </p>
    }
    @defer (on immediate) {
      <dt-places-map
        class="min-h-0 flex-1"
        [pins]="pins()"
        [areas]="areas"
        [selectedId]="selectedId()"
        [cardArea]="mapCover()"
        [colorScheme]="colorScheme()"
        (pinSelected)="pick($event)"
        (mapClicked)="placeCard()?.close()"
      >
        @if (card(); as place) {
          <dt-place-card
            #placeCard
            [place]="place"
            [fullPage]="pagePath(place.id)"
            (areaChange)="cardArea.set($event)"
            (closed)="selectedId.set(null)"
          />
        }
      </dt-places-map>
    } @placeholder {
      <div class="min-h-0 flex-1"></div>
    }
    @if (page(); as place) {
      <dt-place-card
        full
        [place]="place"
        (areaChange)="pageArea.set($event)"
        (closed)="closePage()"
      />
    }`,
})
export class PlacesMapPage {
  private readonly listPlaces = inject(ListPlaces);
  private readonly getPlace = inject(GetPlace);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly language = injectActiveLanguage();
  private readonly wide = injectWideScreen();
  protected readonly colorScheme = inject(Theme).scheme;
  private readonly places = resource({
    loader: () => this.listPlaces.execute(),
  });

  /** The areas around the region, labelled by their kind. */
  protected readonly areas: AreaLabel[] = areasAroundTheRegion.flatMap(
    (area) => {
      const kind = kindOfArea(area);
      const { latitude, longitude } = area.labelPoint;
      return kind ? [{ name: area.name, kind, latitude, longitude }] : [];
    },
  );

  /** The place whose own page the address names. */
  protected readonly openPlace = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.placeOfTheAddress()),
    ),
    { initialValue: this.placeOfTheAddress() },
  );
  /** The picked pin: the open page's place, or the popup's on computers. */
  protected readonly selectedId = linkedSignal(
    () => this.openPlace()?.id ?? null,
  );
  protected readonly cardArea = signal<ScreenArea | null>(null);
  protected readonly pageArea = signal<ScreenArea | null>(null);
  /** Shown while a place is picked; eases out like its close button. */
  protected readonly placeCard = viewChild<PlaceCard>('placeCard');
  private readonly selectedPlace = resource({
    params: () => this.selectedId() ?? undefined,
    loader: ({ params: id }) => this.getPlace.execute(id),
  });

  protected readonly pins = computed<PlacePin[]>(() =>
    this.places.hasValue()
      ? this.places.value().map(({ id, coordinates, name }) => ({
          id,
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          title: inLocale(name, this.language()),
        }))
      : [],
  );

  /** The popup, while no page covers the map. */
  protected readonly card = computed(() => {
    const place = this.selectedPlace.hasValue()
      ? this.selectedPlace.value()
      : undefined;
    return place && !this.openPlace() ? this.view(place) : undefined;
  });

  protected readonly page = computed(() => {
    const place = this.openPlace();
    return place && this.view(place);
  });

  /**
   * What covers the map, for it to frame the picked pin: the popup, or on a
   * phone the page, so its pin waits in the middle of the map behind it.
   */
  protected readonly mapCover = computed(() => {
    if (this.openPlace()) return this.wide() ? null : this.pageArea();
    return this.card() ? this.cardArea() : null;
  });

  constructor() {
    showPageHead(() => {
      const page = this.page();
      return (
        page && {
          title: page.name,
          description: page.highlight,
          image: page.photos[0].src,
        }
      );
    });
  }

  /** The address of a place's own page, in the language of the page. */
  protected pagePath(id: string): string {
    const language = this.language();
    return `/${language}/${segments.places[language]}/${id}`;
  }

  /** A popup over the pin on computers; the place's own page on phones. */
  protected pick(id: string): void {
    if (this.wide()) this.selectedId.set(id);
    else void this.router.navigateByUrl(this.pagePath(id));
  }

  /** Back to the map: on computers, with the place's popup open. */
  protected async closePage(): Promise<void> {
    const id = this.openPlace()?.id;
    await this.router.navigateByUrl(`/${this.language()}`);
    if (id && this.wide()) this.selectedId.set(id);
  }

  private placeOfTheAddress(): Place | undefined {
    // The child route itself is not attached yet while the page is built.
    return this.route.snapshot.firstChild?.data['place'];
  }

  private view(place: Place): PlaceCardView & { id: string } {
    const language = this.language();
    return {
      id: place.id,
      name: inLocale(place.name, language),
      highlight: inLocale(place.highlight, language),
      description: inLocale(place.description, language),
      facts: place.facts,
      tips: place.tips.map((tip) => inLocale(tip, language)),
      photos: place.photos.map(({ src, alt }) => ({
        src,
        alt: inLocale(alt, language),
      })),
    };
  }
}

/** Whether the screen is md: wide or more; never on the server. */
function injectWideScreen(): Signal<boolean> {
  const media =
    inject(DOCUMENT).defaultView?.matchMedia?.('(min-width: 48rem)');
  const wide = signal(media?.matches ?? false);
  if (media) {
    const follow = () => wide.set(media.matches);
    media.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() =>
      media.removeEventListener('change', follow),
    );
  }
  return wide.asReadonly();
}
