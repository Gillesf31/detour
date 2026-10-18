import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  divIcon,
  layerGroup,
  map,
  marker,
  tileLayer,
  type LatLngBoundsExpression,
} from 'leaflet';

/** South-west and north-east corners around every town of Brome-Missisquoi. */
const BROME_MISSISQUOI: LatLngBoundsExpression = [
  [45.01, -73.15],
  [45.32, -72.38],
];

/** What the map needs to draw one place: plain data, no domain types. */
export interface PlacePin {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
}

const PIN_SVG = `<svg viewBox="0 0 24 24" class="size-9" aria-hidden="true">
  <path fill="currentColor" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
  <circle cx="12" cy="9" r="2.5" class="fill-on-primary" />
</svg>`;

/** A primary-green pin in a 44×44 px touch target, named after its place. */
function pinIcon(title: string) {
  const html = document.createElement('span');
  html.innerHTML = PIN_SVG;
  const name = document.createElement('span');
  name.className = 'sr-only';
  name.textContent = title;
  html.append(name);

  return divIcon({
    html,
    className:
      'flex items-end justify-center text-primary hover:text-primary-strong',
    iconSize: [44, 44],
    iconAnchor: [22, 44],
  });
}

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
  readonly pins = input<readonly PlacePin[]>([]);

  private readonly container =
    viewChild.required<ElementRef<HTMLElement>>('container');
  private readonly pinLayer = layerGroup();

  constructor() {
    const destroyRef = inject(DestroyRef);

    effect(() => {
      this.pinLayer.clearLayers();
      for (const pin of this.pins()) {
        marker([pin.latitude, pin.longitude], {
          icon: pinIcon(pin.title),
          title: pin.title,
        }).addTo(this.pinLayer);
      }
    });

    afterNextRender(() => {
      const leafletMap = map(this.container().nativeElement).fitBounds(
        BROME_MISSISQUOI,
      );
      tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(leafletMap);
      this.pinLayer.addTo(leafletMap);

      destroyRef.onDestroy(() => leafletMap.remove());
    });
  }
}
