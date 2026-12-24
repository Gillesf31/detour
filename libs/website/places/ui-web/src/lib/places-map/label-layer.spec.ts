import { map } from 'leaflet';
import { LabelLayer, areaMarkers } from './label-layer';
import type { AreaLabel } from './map-types';

const area: AreaLabel = {
  name: 'Rouville',
  kind: 'comingSoon',
  latitude: 45,
  longitude: -73,
};

function setup() {
  const container = document.createElement('div');
  Object.defineProperties(container, {
    clientWidth: { value: 800 },
    clientHeight: { value: 600 },
  });
  const leaflet = map(container).setView([45, -73], 10);
  onTestFinished(() => {
    leaflet.remove();
    vi.restoreAllMocks();
  });
  const layer = new LabelLayer(leaflet);
  const texts = () =>
    Array.from(
      container.querySelectorAll('.leaflet-marker-icon'),
      (el) => el.textContent,
    );
  return { layer, leaflet, texts };
}

it('adds nearby labels together before measuring and keeps the higher priority label', () => {
  const { layer, texts } = setup();
  const labels = areaMarkers(
    [
      { ...area, name: 'Nearby', kind: 'noPlacesYet' },
      area,
      { ...area, name: 'Far', latitude: 58 },
    ],
    () => 'Message',
  );
  const measured: number[] = [];
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(
    () => {
      measured.push(texts().length);
      return 100;
    },
  );
  layer.show(labels, { zoom: 10, occupied: [] });
  expect(measured).toEqual([2, 2]);
  expect(texts()).toEqual(['Rouville · Message']);
});

it('reserves the full measured width against occupied boxes until the layout changes', () => {
  const { layer, leaflet, texts } = setup();
  const labels = areaMarkers([area], () => 'Message');
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
  const { x, y } = leaflet.project([45, -73], 10);
  const occupied = [{ left: x + 49, right: x + 93, top: y - 44, bottom: y }];
  layer.show(labels, { zoom: 10, occupied });
  expect(texts()).toEqual([]);
  layer.show(labels, { zoom: 10, occupied: [] });
  expect(texts()).toEqual(['Rouville · Message']);
});

it('waits for pin boxes at the new zoom before measuring labels again', () => {
  const { layer, leaflet, texts } = setup();
  const labels = areaMarkers([area], () => 'Message');
  const { x, y } = leaflet.project([45, -73], 10);
  layer.show(labels, {
    zoom: 10,
    occupied: [{ left: x - 22, right: x + 22, top: y - 44, bottom: y }],
  });
  expect(texts()).toEqual([]);

  leaflet.setZoom(11);
  const measure = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get');
  layer.refresh();
  expect(measure).not.toHaveBeenCalled();

  layer.show(labels, { zoom: 11, occupied: [] });
  expect(measure).toHaveBeenCalled();
  expect(texts()).toEqual(['Rouville · Message']);
});
