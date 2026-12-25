import { Map as LeafletMap } from 'leaflet';
import { FakeResizeObserver } from '../../testing/fake-resize-observer';
import { PlacesMapController } from './places-map-controller';

it('disconnects resize and map events before releasing the map', () => {
  const container = document.createElement('div');
  const clicked = vi.fn();
  const moved = vi.fn();
  const zoomed = vi.fn();
  const close = vi.fn();
  const remove = vi.spyOn(LeafletMap.prototype, 'remove');
  const resize = vi.spyOn(LeafletMap.prototype, 'invalidateSize');
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const controller = new PlacesMapController(
    container,
    document.createElement('div'),
    null,
    null,
    {
      clicked,
      moved,
      zoomed,
      close,
      select: vi.fn(),
      list: vi.fn(),
      groupLabel: () => '',
      drawn: vi.fn(),
    },
  );
  FakeResizeObserver.resize(container);
  expect(resize).toHaveBeenCalledTimes(1);
  const map = resize.mock.contexts[0] as LeafletMap;
  zoomed.mockClear();
  resize.mockClear();
  moved.mockClear();

  const ended = vi.fn();
  map.once('moveend', ended);
  map.panBy([20, 0], { animate: true });
  expect(ended).not.toHaveBeenCalled();
  controller.destroy();
  expect(remove).toHaveBeenCalledOnce();
  expect(ended).toHaveBeenCalledOnce();
  expect(moved).not.toHaveBeenCalled();

  FakeResizeObserver.resize(container);
  map.fire('click').fire('zoomstart').fire('zoomend').fire('moveend');
  expect(resize).not.toHaveBeenCalled();
  expect(clicked).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
  expect(zoomed).not.toHaveBeenCalled();
  expect(moved).not.toHaveBeenCalled();
});
