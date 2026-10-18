import { Component, computed, inject, resource } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ListPlaces } from '@bm-map/places/application';
import { inLocale, type Locale } from '@bm-map/places/domain';
import { PlacesMap, type PlacePin } from '@bm-map/places/ui-web';
import { PLACE_REPOSITORY } from './place-repository';

// English until UI translations and the /fr, /en routes are set up.
const locale: Locale = 'en';

@Component({
  imports: [RouterModule, PlacesMap],
  selector: 'app-root',
  host: { class: 'flex h-dvh flex-col' },
  templateUrl: './app.html',
  providers: [
    {
      provide: ListPlaces,
      useFactory: () => new ListPlaces(inject(PLACE_REPOSITORY)),
    },
  ],
})
export class App {
  private readonly listPlaces = inject(ListPlaces);
  private readonly places = resource({
    loader: () => this.listPlaces.execute(),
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
}
