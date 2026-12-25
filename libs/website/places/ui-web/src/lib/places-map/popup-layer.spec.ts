import { latLng, map } from 'leaflet';
import { PopupLayer } from './popup-layer';

const pin = { id: 'first', position: latLng(45, -73) };
const other = latLng(45.1, -72.9);
const sheet = { left: 20, top: 450, right: 820, bottom: 650 };

function setup() {
  const container = document.createElement('div');
  const leaflet = map(container).setView(pin.position, 10);
  const popup = document.createElement('div');
  vi.spyOn(container, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(20, 50, 800, 600),
  );
  vi.spyOn(popup, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(10, 200, 300, 200),
  );
  const pan = vi.spyOn(leaflet, 'panBy').mockReturnThis();
  const layer = new PopupLayer(leaflet, popup);
  onTestFinished(() => {
    layer.destroy();
    leaflet.remove();
  });
  return { leaflet, popup, layer, pan };
}

it('anchors a new selection immediately but waits for a fresh desktop measurement to pan', () => {
  const { layer, pan, popup, leaflet } = setup();
  layer.show({ wide: true, pin, cardArea: sheet });
  expect(pan).toHaveBeenCalledWith([-26, -54]);
  pan.mockClear();
  layer.show({
    wide: true,
    pin: { id: 'second', position: other },
    cardArea: sheet,
  });
  expect(popup.style.left).toBe(`${leaflet.latLngToContainerPoint(other).x}px`);
  expect(pan).not.toHaveBeenCalled();

  layer.show({
    wide: true,
    pin: { id: 'second', position: other },
    cardArea: { ...sheet },
  });
  expect(pan).toHaveBeenCalledExactlyOnceWith([-26, -54]);
});

it('centres the phone pin in the uncovered space and clears the desktop glide', () => {
  const { layer, popup, leaflet, pan } = setup();
  layer.show({ wide: true, pin, cardArea: null });
  leaflet.fire('zoomanim', { center: other, zoom: 11 });
  expect(popup.dataset['zooming']).toBeDefined();

  layer.show({ wide: false, pin, cardArea: sheet });
  leaflet.fire('move');
  expect(popup.style.left).toBe('');
  expect(popup.style.top).toBe('');
  expect(popup.dataset['zooming']).toBeUndefined();
  const tip = leaflet.latLngToContainerPoint(pin.position);
  expect(pan).toHaveBeenCalledExactlyOnceWith([tip.x - 400, tip.y - 222]);

  layer.show({ wide: true, pin, cardArea: sheet });
  expect(popup.style.left).toBe(`${tip.x}px`);
  expect(pan).toHaveBeenCalledTimes(1);
});

it('follows only the current stack or pin and detaches on destruction', () => {
  const { layer, leaflet } = setup();
  const follow = vi.spyOn(leaflet, 'latLngToContainerPoint');
  layer.show({ wide: true, pin, cardArea: null });
  layer.show({ wide: true, pin, stack: other, cardArea: null });
  follow.mockClear();
  leaflet.fire('move');
  expect(follow).toHaveBeenCalledExactlyOnceWith(other);

  layer.show({ wide: true, pin, cardArea: null });
  follow.mockClear();
  leaflet.fire('resize');
  expect(follow).toHaveBeenCalledExactlyOnceWith(pin.position);

  layer.destroy();
  follow.mockClear();
  leaflet.fire('move');
  expect(follow).not.toHaveBeenCalled();
});

it('leaves the phone view alone when a stack closes over an unchanged selection', () => {
  const { layer, pan } = setup();
  layer.show({ wide: false, pin, cardArea: sheet });
  pan.mockClear();
  layer.show({ wide: false, pin, stack: other, cardArea: sheet });
  layer.show({ wide: false, pin, cardArea: sheet });
  expect(pan).not.toHaveBeenCalled();
});

it('keeps an animated zoom in progress when equivalent pin data arrives', () => {
  const { layer, leaflet, popup } = setup();
  layer.show({ wide: true, pin, cardArea: null });
  leaflet.fire('zoomanim', { center: other, zoom: 11 });
  const destination = popup.style.left;
  layer.show({
    wide: true,
    pin: { ...pin, position: latLng(45, -73) },
    cardArea: null,
  });
  expect(popup.dataset['zooming']).toBeDefined();
  expect(popup.style.left).toBe(destination);
});

it('frames a freshly measured desktop stack even without a selected pin', () => {
  const { layer, pan } = setup();
  layer.show({ wide: true, stack: other, cardArea: null });
  expect(pan).not.toHaveBeenCalled();
  layer.show({ wide: true, stack: other, cardArea: sheet });
  expect(pan).toHaveBeenCalledExactlyOnceWith([-26, -54]);
});

it('recentres the same phone selection when its coordinates change', () => {
  const { layer, pan, leaflet } = setup();
  layer.show({ wide: false, pin, cardArea: sheet });
  pan.mockClear();

  layer.show({
    wide: false,
    pin: { ...pin, position: other },
    cardArea: sheet,
  });

  const tip = leaflet.latLngToContainerPoint(other);
  expect(pan).toHaveBeenCalledExactlyOnceWith([tip.x - 400, tip.y - 222]);
});
