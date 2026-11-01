import {
  Component,
  computed,
  inject,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { injectActiveLanguage } from '@detour/shared/i18n';
import { Theme } from '@detour/shared/theme';
import { GetPlace, ListPlaces } from '@detour/web/places/application';
import { PLACE_REPOSITORY } from '@detour/web/places/data-access';
import {
  areasAroundTheRegion,
  inLocale,
  kindOfArea,
} from '@detour/web/places/domain';
import { PlaceCard, PlacesMap } from '@detour/web/places/ui-web';
import { TranslocoPipe } from '@jsverse/transloco';
// Types only: a value import would load Leaflet on the server.
import type {
  AreaLabel,
  PlaceCardView,
  PlacePin,
  ScreenArea,
} from '@detour/web/places/ui-web';

/** The map with a pin per place, and the card of the picked one. */
@Component({
  imports: [PlacesMap, PlaceCard, TranslocoPipe],
  selector: 'dt-places-map-page',
  host: { class: 'relative flex min-h-0 flex-1 flex-col' },
  // The hint floats over the bottom of the map, clear of the credits, and
  // under a place card (z-10). Deferred: Leaflet needs a browser, so
  // prerendered pages hold a placeholder of the same size and the map loads
  // on the visitor's device.
  template: `<p
      class="pointer-events-none absolute inset-x-4 bottom-10 z-5 mx-auto w-fit rounded-full bg-surface-raised px-4 py-2 text-center text-body-sm text-ink-muted shadow-md"
    >
      {{ 'map.hint' | transloco }}
    </p>
    @defer (on immediate) {
      <dt-places-map
        class="min-h-0 flex-1"
        [pins]="pins()"
        [areas]="areas"
        [selectedId]="selectedId()"
        [cardArea]="card() ? cardArea() : null"
        [colorScheme]="colorScheme()"
        (pinSelected)="selectedId.set($event)"
        (mapClicked)="placeCard()?.close()"
      >
        @if (card(); as place) {
          <dt-place-card
            #placeCard
            [place]="place"
            (areaChange)="cardArea.set($event)"
            (closed)="selectedId.set(null)"
          />
        }
      </dt-places-map>
    } @placeholder {
      <div class="min-h-0 flex-1"></div>
    }`,
  providers: [
    {
      provide: ListPlaces,
      useFactory: () => new ListPlaces(inject(PLACE_REPOSITORY)),
    },
    {
      provide: GetPlace,
      useFactory: () => new GetPlace(inject(PLACE_REPOSITORY)),
    },
  ],
})
export class PlacesMapPage {
  private readonly listPlaces = inject(ListPlaces);
  private readonly getPlace = inject(GetPlace);
  private readonly language = injectActiveLanguage();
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

  protected readonly selectedId = signal<string | null>(null);
  protected readonly cardArea = signal<ScreenArea | null>(null);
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

  protected readonly card = computed<PlaceCardView | undefined>(() => {
    const place = this.selectedPlace.hasValue()
      ? this.selectedPlace.value()
      : undefined;
    return (
      place && {
        name: inLocale(place.name, this.language()),
        highlight: inLocale(place.highlight, this.language()),
        description: inLocale(place.description, this.language()),
        facts: place.facts,
        tips: place.tips.map((tip) => inLocale(tip, this.language())),
        photos: place.photos.map(({ src, alt }) => ({
          src,
          alt: inLocale(alt, this.language()),
        })),
      }
    );
  });
}
