import { labelsThatFit, type Box } from '@detour/website/places/domain';
import {
  divIcon,
  layerGroup,
  marker,
  type Map as LeafletMap,
  type Point,
} from 'leaflet';
import type { AreaLabel } from './map-types';

/** An area's name then what Détour says about it, centred on its point. */
function areaIcon(text: string) {
  const html = document.createElement('span');
  html.className =
    'block w-max -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface-raised/80 px-2 text-caption text-ink-muted';
  html.textContent = text;

  return divIcon({ html, className: '', iconSize: [0, 0] });
}

/** The room a label takes on screen, centred on its point. */
function labelBox({ x, y }: Point, label: HTMLElement): Box {
  const halfWidth = label.offsetWidth / 2;
  const halfHeight = label.offsetHeight / 2;
  return {
    left: x - halfWidth,
    right: x + halfWidth,
    top: y - halfHeight,
    bottom: y + halfHeight,
  };
}

export function areaMarkers(
  areas: readonly AreaLabel[],
  messageFor: (kind: AreaLabel['kind']) => string,
) {
  return areas.map((area) => {
    const message = messageFor(area.kind);
    const icon = areaIcon(`${area.name} · ${message}`);
    // Screen readers hear the map's description instead, and there is
    // nothing to do with a label: no Tab stop, nothing read out.
    const label = marker([area.latitude, area.longitude], {
      icon,
      keyboard: false,
    }).on('add', () => label.getElement()?.setAttribute('aria-hidden', 'true'));
    return { area, marker: label };
  });
}

interface LabelLayout {
  zoom: number;
  occupied: readonly Box[];
}

export class LabelLayer {
  private readonly visible = layerGroup();
  private labels: ReturnType<typeof areaMarkers> = [];
  private layout?: LabelLayout;

  constructor(private readonly map: LeafletMap) {
    this.visible.addTo(map);
  }

  show(
    labels: ReturnType<typeof areaMarkers>,
    { zoom, occupied }: LabelLayout,
  ): void {
    this.labels = labels;
    this.layout = { zoom, occupied };
    this.refresh();
  }

  refresh(): void {
    // After a zoom, wait for the pin boxes projected at the new zoom.
    if (!this.layout || this.layout.zoom !== this.map.getZoom()) return;
    const { zoom, occupied } = this.layout;
    const near = this.map.getBounds().pad(1);
    const labels = this.labels.filter(({ area }) =>
      near.contains([area.latitude, area.longitude]),
    );

    // Insert all nearby labels before reading any dimensions.
    this.visible.clearLayers();
    for (const { marker } of labels) this.visible.addLayer(marker);
    const boxes = labels.map(({ area, marker }) => ({
      marker,
      kind: area.kind,
      ...labelBox(
        this.map.project([area.latitude, area.longitude], zoom),
        marker.getElement()?.firstElementChild as HTMLElement,
      ),
    }));
    const shown = labelsThatFit(boxes, occupied);
    for (const box of boxes) {
      if (!shown.includes(box)) this.visible.removeLayer(box.marker);
    }
  }
}
