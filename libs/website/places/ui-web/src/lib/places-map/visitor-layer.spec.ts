import { map, Marker } from 'leaflet';
import { VisitorLayer } from './visitor-layer';

it('moves the same non-interactive dot and keeps the zoom chosen between requests', () => {
  const container = document.createElement('div');
  const leafletMap = map(container).setView([45, -72], 8);
  onTestFinished(() => {
    leafletMap.remove();
  });
  const visitor = new VisitorLayer(leafletMap);
  const dot = () => container.querySelector('[data-testid="visitor-position"]');

  visitor.show(null);
  expect(dot()).toBeNull();

  visitor.show({ latitude: 45.1, longitude: -72.6 });
  const first = dot();
  expect(first).not.toBeNull();
  expect(first?.classList.contains('leaflet-interactive')).toBe(false);
  expect(first?.hasAttribute('tabindex')).toBe(false);

  leafletMap.setZoom(12);
  visitor.show({ latitude: 45.5, longitude: -73.6 });
  const markers: Marker[] = [];
  leafletMap.eachLayer((layer) => {
    if (layer instanceof Marker) markers.push(layer);
  });
  expect(markers).toHaveLength(1);
  expect(markers[0].getLatLng().equals([45.5, -73.6])).toBe(true);
  expect(dot()).toBe(first);
  expect(leafletMap.getCenter().equals([45.5, -73.6])).toBe(true);
  expect(leafletMap.getZoom()).toBe(12);

  leafletMap.setView([46, -73], 11);
  visitor.show(null);
  expect(dot()).toBe(first);
  expect(leafletMap.getCenter().equals([46, -73])).toBe(true);
  expect(leafletMap.getZoom()).toBe(11);
});
