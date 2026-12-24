import { map, Marker } from 'leaflet';
import { PinLayer, pinLayout } from './pin-layer';
import type { PlacePin } from './map-types';

const beach = { id: 'beach', title: 'Beach', latitude: 45, longitude: -72 };
const shop = { ...beach, id: 'shop', title: 'Shop' };

function setup() {
  const container = document.createElement('div');
  const leafletMap = map(container, { maxZoom: 18 }).setView([45, -72], 10);
  onTestFinished(() => {
    leafletMap.remove();
  });
  const select = vi.fn();
  const list = vi.fn();
  const layer = new PinLayer(leafletMap, {
    select,
    list,
    groupLabel: (names) => names.join(', '),
  });
  function show(pins: PlacePin[], selected: string | null = null) {
    layer.show(pinLayout(leafletMap, leafletMap.getZoom(), pins, selected));
  }
  const buttons = () => [
    ...container.querySelectorAll<HTMLElement>(
      '.leaflet-marker-pane [role="button"]',
    ),
  ];
  function latitudes() {
    const locations: number[] = [];
    leafletMap.eachLayer((layer) => {
      if (layer instanceof Marker) locations.push(layer.getLatLng().lat);
    });
    return locations;
  }
  return { show, buttons, select, list, latitudes };
}

it('keeps a standalone pin through filtering without duplicating keyboard events', () => {
  const { show, buttons, select } = setup();
  show([beach, { ...shop, latitude: 46 }]);
  const pin = buttons().find((button) => button.title === beach.title);
  show([{ ...beach }], beach.id);
  expect(buttons()).toHaveLength(1);
  expect(buttons()[0]).toBe(pin);
  buttons()[0].dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
  );
  expect(select.mock.calls).toEqual([[beach.id]]);
});

it('moves the same marker when a new array contains a pin edited in place', () => {
  const { show, buttons, latitudes } = setup();
  const pin = { ...beach };
  show([pin]);
  const button = buttons()[0];
  for (const latitude of [46, 47]) {
    pin.latitude = latitude;
    show([pin]);
    expect(buttons()[0]).toBe(button);
    expect(latitudes()).toEqual([latitude]);
  }
});

it('refreshes the title, family and coordinates of a changed place', () => {
  const { show, buttons, latitudes } = setup();
  show([beach]);
  show([{ ...beach, title: 'Plage', family: 'nature', latitude: 46 }]);
  expect(buttons()).toHaveLength(1);
  expect(buttons()[0].title).toBe('Plage');
  expect(buttons()[0].textContent?.trim()).toBe('Plage');
  expect(buttons()[0].classList).toContain('text-pin-nature');
  expect(latitudes()).toEqual([46]);
});

it('lists overlapping places and splits out the selected place until deselected', () => {
  const { show, buttons, list } = setup();
  show([beach, shop]);
  expect(buttons()[0].getAttribute('aria-label')).toBe('Beach, Shop');
  buttons()[0].click();
  expect(list).toHaveBeenCalledWith(
    expect.objectContaining({ pins: [beach, shop] }),
  );
  show([beach, shop], shop.id);
  expect(buttons()).toHaveLength(2);
  expect(
    buttons().find((button) => button.title === shop.title)?.classList,
  ).toContain('text-accent');
  show([beach, shop]);
  expect(buttons()).toHaveLength(1);
  expect(buttons()[0].textContent).toBe('2');
});
