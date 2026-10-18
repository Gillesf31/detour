import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { map, tileLayer, type LatLngBoundsExpression } from 'leaflet';

/** South-west and north-east corners around every town of Brome-Missisquoi. */
const BROME_MISSISQUOI: LatLngBoundsExpression = [
  [45.01, -73.15],
  [45.32, -72.38],
];

@Component({
  selector: 'bm-places-map',
  host: { class: 'block' },
  template: `<div
    #container
    role="region"
    aria-label="Map of Brome-Missisquoi"
    class="size-full"
  ></div>`,
})
export class PlacesMap {
  private readonly container =
    viewChild.required<ElementRef<HTMLElement>>('container');

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const leafletMap = map(this.container().nativeElement).fitBounds(
        BROME_MISSISQUOI,
      );
      tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(leafletMap);

      destroyRef.onDestroy(() => leafletMap.remove());
    });
  }
}
