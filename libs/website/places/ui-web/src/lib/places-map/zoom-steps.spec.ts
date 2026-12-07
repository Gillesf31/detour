import { map, type Map as LeafletMap } from 'leaflet';
import { zoomStepsOf } from './zoom-steps';

// jsdom has no transitions, so Leaflet zooms at once there: its own events
// stand in for a zoom it is easing.
describe('zoomStepsOf', () => {
  let leafletMap: LeafletMap;

  beforeEach(() => {
    leafletMap = map(document.createElement('div'), {
      minZoom: 8,
      maxZoom: 12,
    }).setView([45.2, -72.75], 9);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    leafletMap.remove();
  });

  /** Leaflet easing each zoom asked for, until `land` ends it. */
  function easeZooms() {
    let target: number | undefined;
    const setZoom = leafletMap.setZoom.bind(leafletMap);
    vi.spyOn(leafletMap, 'setZoom').mockImplementation((zoom) => {
      target ??= zoom;
      return leafletMap;
    });
    return {
      land: () => {
        const zoom = target;
        target = undefined;
        if (zoom !== undefined) setZoom(zoom, { animate: false });
      },
    };
  }

  it('zooms by a step, in or out', () => {
    const zoomBy = zoomStepsOf(leafletMap);

    zoomBy(1);
    expect(leafletMap.getZoom()).toBe(10);

    zoomBy(-1);
    expect(leafletMap.getZoom()).toBe(9);
  });

  it('keeps the steps asked for while the map eases a zoom', () => {
    const { land } = easeZooms();
    const zoomBy = zoomStepsOf(leafletMap);

    zoomBy(1);
    zoomBy(1);
    land();
    land();

    expect(leafletMap.getZoom()).toBe(11);
  });

  it('comes back when the other way is asked for while the map eases', () => {
    const { land } = easeZooms();
    const zoomBy = zoomStepsOf(leafletMap);

    zoomBy(1);
    zoomBy(-1);
    land();
    land();

    expect(leafletMap.getZoom()).toBe(9);
  });

  it('forgets a step past the closest zoom', () => {
    const zoomBy = zoomStepsOf(leafletMap);
    leafletMap.setZoom(12);

    zoomBy(1);
    leafletMap.setZoom(10);

    expect(leafletMap.getZoom()).toBe(10);
  });
});
