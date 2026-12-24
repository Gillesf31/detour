import {
  groupPins,
  zoomStepsToSeparate,
  type Box,
  type CategoryFamily,
  type PinPosition,
} from '@detour/website/places/domain';
import {
  divIcon,
  latLngBounds,
  marker,
  point,
  type Map as LeafletMap,
  type Marker,
  type LatLng,
  type LeafletKeyboardEvent,
} from 'leaflet';
import { FAMILY_COLOUR } from '../family-colour';
import { FAMILY_MARK } from '../family-mark';
import type { PlacePin } from './map-types';

// The pin's head is a circle of radius 7 around (12, 9): each family's icon
// fits inside it, in on-primary like the plain pin's dot.
/** A pin's outline, in a 24×24 box, its tip at the bottom middle. */
export const PIN_HEAD =
  'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z';
const PLAIN_DOT = '<circle cx="12" cy="9" r="2.5" class="fill-on-primary" />';

function pinSvg(family: CategoryFamily | undefined): string {
  const mark = family
    ? `<path data-family="${family}" d="${FAMILY_MARK[family]}" class="fill-on-primary" />`
    : PLAIN_DOT;
  return `<svg viewBox="0 0 24 24" class="size-9 drop-shadow-md" aria-hidden="true">
  <path fill="currentColor" d="${PIN_HEAD}" />
  ${mark}
</svg>`;
}

// Pins and groups share this square tap area, also what counts as too close.
export const PIN_HEIGHT = 44;
/**
 * A pin in a 44×44 px touch target, named after its place, with the icon of
 * its family.
 */
function pinIcon(title: string, family: CategoryFamily | undefined) {
  const html = document.createElement('span');
  html.className = 'block origin-bottom motion-safe:transition-transform';
  html.innerHTML = pinSvg(family);
  const name = document.createElement('span');
  name.className = 'sr-only';
  name.textContent = title;
  html.append(name);

  return divIcon({
    html,
    className: 'flex items-end justify-center',
    iconSize: [PIN_HEIGHT, PIN_HEIGHT],
    iconAnchor: [PIN_HEIGHT / 2, PIN_HEIGHT],
  });
}

/** A round badge with the number of places, in the same tap area as a pin. */
function groupIcon(count: number) {
  const html = document.createElement('span');
  html.className =
    'flex size-9 items-center justify-center rounded-full bg-primary text-label text-on-primary shadow-md ring-2 ring-surface-raised hover:bg-primary-strong';
  html.textContent = String(count);

  return divIcon({
    html,
    className: 'flex items-center justify-center',
    iconSize: [PIN_HEIGHT, PIN_HEIGHT],
    iconAnchor: [PIN_HEIGHT / 2, PIN_HEIGHT],
  });
}

/** The tap area of a pin or a group, which stands on its tip. */
function tapArea({ x, y }: { x: number; y: number }): Box {
  return {
    left: x - PIN_HEIGHT / 2,
    right: x + PIN_HEIGHT / 2,
    top: y - PIN_HEIGHT,
    bottom: y,
  };
}

function onEnterOrSpace(action: () => void) {
  return ({ originalEvent }: LeafletKeyboardEvent) => {
    if (originalEvent.key === 'Enter' || originalEvent.key === ' ') {
      originalEvent.preventDefault();
      action();
    }
  };
}

/** Places too close to tap apart, even at the closest zoom, listed instead. */
export interface Stack {
  latLng: LatLng;
  pins: readonly PlacePin[];
}

// Each pin in its family's colour, primary green without one; accent rust
// and a size up for the selected one only. The size goes on the icon:
// Leaflet moves the pin itself with a transform, which a transition would
// make lag behind the map.
const PLAIN_PIN = ['text-primary', 'hover:text-primary-strong'];
const SELECTED_PIN = ['text-accent'];

function paint(
  pin: Marker,
  selected: boolean,
  family: CategoryFamily | undefined,
): void {
  // Over the groups and pins that may sit around the open place.
  pin.setZIndexOffset(selected ? 500 : 0);
  const idle = family
    ? [FAMILY_COLOUR[family], 'hover:brightness-90']
    : PLAIN_PIN;
  const element = pin.getElement();
  element?.classList.remove(...(selected ? idle : SELECTED_PIN));
  element?.classList.add(...(selected ? SELECTED_PIN : idle));
  element?.firstElementChild?.classList.toggle('scale-125', selected);
}

interface PinActions {
  select(id: string): void;
  list(stack: Stack): void;
  groupLabel(names: string[]): string;
}

/** Project once per layout. Panning changes neither groups nor their tap areas. */
export function pinLayout(
  leafletMap: LeafletMap,
  zoom: number,
  pins: readonly PlacePin[],
  selectedId: string | null,
) {
  const positions = pins.map((pin) => {
    const { x, y } = leafletMap.project([pin.latitude, pin.longitude], zoom);
    return { id: pin.id, x, y, pin };
  });
  const byId = new Map(positions.map((position) => [position.id, position]));
  const groups = groupPins(positions, PIN_HEIGHT, selectedId).map((group) => ({
    ...group,
    members: group.ids.map((id) => {
      const member = byId.get(id);
      if (!member) throw new Error(`Unknown grouped pin: ${id}`);
      return member;
    }),
  }));
  return { zoom, selectedId, groups, occupied: groups.map(tapArea) };
}

type PinLayout = ReturnType<typeof pinLayout>;

// Moving a focused element would blur it. Arrange its neighbours around it.
function restoreTabOrder(elements: HTMLElement[]): void {
  const focused = elements.findIndex((el) => el === document.activeElement);
  const anchor = Math.max(0, focused);
  for (let i = anchor - 1; i >= 0; i--) {
    const next = elements[i + 1];
    if (next.previousElementSibling !== elements[i]) next.before(elements[i]);
  }
  for (let i = anchor + 1; i < elements.length; i++) {
    const previous = elements[i - 1];
    if (previous.nextElementSibling !== elements[i])
      previous.after(elements[i]);
  }
}

export class PinLayer {
  private readonly standalone = new Map<
    string,
    { pin: PlacePin; marker: Marker }
  >();
  private readonly badges: Marker[] = [];
  /** First place of a group opened with the keyboard. */
  private focusNext?: string;

  constructor(
    private readonly map: LeafletMap,
    private readonly actions: PinActions,
  ) {}

  show({ zoom, selectedId, groups }: PinLayout): void {
    for (const badge of this.badges) badge.remove();
    this.badges.length = 0;

    const visible = new Set(
      groups
        .filter((group) => group.ids.length === 1)
        .map((group) => group.ids[0]),
    );
    for (const [id, entry] of this.standalone) {
      if (!visible.has(id)) {
        entry.marker.remove();
        this.standalone.delete(id);
      }
    }

    const elements: HTMLElement[] = [];
    let focus: Marker | undefined;
    for (const group of groups) {
      const { members, ids } = group;
      let drawn: Marker;
      if (members.length === 1) {
        const { pin } = members[0];
        drawn = this.placeMarker(pin);
        paint(drawn, pin.id === selectedId, pin.family);
      } else {
        const anchor = this.map.unproject([group.x, group.y], zoom);
        drawn = this.groupMarker(members, anchor).addTo(this.map);
        this.badges.push(drawn);
      }
      const element = drawn.getElement();
      if (element) elements.push(element);
      if (this.focusNext && ids.includes(this.focusNext)) focus = drawn;
    }
    restoreTabOrder(elements);
    this.focusNext = undefined;
    focus?.getElement()?.focus();
  }

  private placeMarker(pin: PlacePin): Marker {
    const { id, latitude, longitude, title, family } = pin;
    const previous = this.standalone.get(id);
    if (
      previous &&
      previous.pin.title === title &&
      previous.pin.family === family
    ) {
      if (
        previous.pin.latitude !== latitude ||
        previous.pin.longitude !== longitude
      ) {
        previous.marker.setLatLng([latitude, longitude]);
        previous.pin = { ...pin };
      }
      return previous.marker;
    }
    previous?.marker.remove();
    const select = () => this.actions.select(id);
    const drawn = marker([latitude, longitude], {
      icon: pinIcon(title, family),
      title,
    })
      .on('click', select)
      .on('keydown', onEnterOrSpace(select))
      .addTo(this.map);
    this.standalone.set(id, { pin: { ...pin }, marker: drawn });
    return drawn;
  }

  private groupMarker(
    members: readonly (PinPosition & { pin: PlacePin })[],
    latLng: LatLng,
  ): Marker {
    const pins = members.map((member) => member.pin);
    const label = this.actions.groupLabel(pins.map((pin) => pin.title));
    const leafletMap = this.map;
    const bounds = latLngBounds(
      pins.map(({ latitude, longitude }) => [latitude, longitude]),
    );
    // Zoom in until the places part, but keep them all on the map: those
    // still too close then form a smaller group. List the ones that would
    // still be one group at the closest zoom.
    const open = (fromKeyboard: boolean) => {
      const zoom = leafletMap.getZoom();
      const closest = leafletMap.getMaxZoom();
      const scale = 2 ** (closest - zoom);
      const atClosest = members.map(({ id, x, y }) => ({
        id,
        x: x * scale,
        y: y * scale,
      }));
      const target = Math.min(
        zoom + zoomStepsToSeparate(members, PIN_HEIGHT),
        leafletMap.getBoundsZoom(
          bounds,
          false,
          point(2 * PIN_HEIGHT, 2 * PIN_HEIGHT),
        ),
        closest,
      );
      if (groupPins(atClosest, PIN_HEIGHT).length === 1 || target <= zoom) {
        this.actions.list({ latLng, pins });
        return;
      }
      if (fromKeyboard) this.focusNext = members[0].id;
      leafletMap.setView(bounds.getCenter(), target);
    };

    const groupPin = marker(latLng, {
      icon: groupIcon(pins.length),
      title: label,
    })
      .on('add', () => groupPin.getElement()?.setAttribute('aria-label', label))
      .on('click', () => open(false))
      .on(
        'keydown',
        onEnterOrSpace(() => open(true)),
      );
    return groupPin;
  }
}
