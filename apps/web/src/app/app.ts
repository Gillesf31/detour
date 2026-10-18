import { Component, computed, inject, resource, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import { GetPlace, ListPlaces } from '@bm-map/places/application';
import { inLocale, type Locale } from '@bm-map/places/domain';
import {
  PlaceCard,
  PlacesMap,
  type PlaceCardView,
  type PlacePin,
  type ScreenArea,
} from '@bm-map/places/ui-web';
import { PLACE_REPOSITORY } from './place-repository';

// English until UI translations and the /fr, /en routes are set up.
const locale: Locale = 'en';

@Component({
  imports: [RouterModule, PlacesMap, PlaceCard],
  selector: 'app-root',
  host: { class: 'flex h-dvh flex-col' },
  templateUrl: './app.html',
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
export class App {
  private readonly listPlaces = inject(ListPlaces);
  private readonly getPlace = inject(GetPlace);
  private readonly places = resource({
    loader: () => this.listPlaces.execute(),
  });

  protected readonly selectedId = signal<string | null>(null);
  protected readonly cardArea = signal<ScreenArea | null>(null);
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
          title: inLocale(name, locale),
        }))
      : [],
  );

  protected readonly card = computed<PlaceCardView | undefined>(() => {
    const place = this.selectedPlace.hasValue()
      ? this.selectedPlace.value()
      : undefined;
    return (
      place && {
        name: inLocale(place.name, locale),
        description: inLocale(place.description, locale),
        photo: {
          src: place.photo.src,
          alt: inLocale(place.photo.alt, locale),
        },
      }
    );
  });
}
