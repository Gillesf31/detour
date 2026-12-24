import { TestBed } from '@angular/core/testing';
import { layerGroup } from 'leaflet';
import { BASE_MAP } from './base-map';
import { detourForestLayer } from './detour-forest-layer';
import { libertyStyle } from './liberty-style';

vi.mock('./liberty-style', () => ({ libertyStyle: vi.fn() }));
vi.mock('./detour-forest-layer', () => ({ detourForestLayer: vi.fn() }));

it('builds the default base layer with the downloaded style and requested theme', async () => {
  const style = { version: 8 as const, sources: {}, layers: [] };
  const layer = Object.assign(layerGroup(), { paint: vi.fn() });
  vi.mocked(libertyStyle).mockResolvedValue(style);
  vi.mocked(detourForestLayer).mockReturnValue(layer);

  const baseMap = TestBed.inject(BASE_MAP);
  expect(libertyStyle).not.toHaveBeenCalled();
  expect(await baseMap('dark')).toBe(layer);
  expect(detourForestLayer).toHaveBeenCalledWith(style, 'dark');
});
