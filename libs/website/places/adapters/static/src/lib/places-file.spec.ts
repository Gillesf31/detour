import { type AreaBorder, areaOf } from '@detour/website/places/domain';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import places from '../../places.json';

/** The exact borders the publish finds each place's area with. */
function borders(): AreaBorder[] {
  const folder = join(__dirname, '../../../../../../../tools/areas/borders');
  return readdirSync(folder).map((file) => {
    const { properties, geometry } = JSON.parse(
      readFileSync(join(folder, file), 'utf8'),
    );
    return { name: properties.name, polygons: geometry.coordinates };
  });
}

describe('places.json, the places of development and tests', () => {
  it('gives each place the area its pin is in, as a publish would', () => {
    const all = borders();

    expect(places.map(({ id, area }) => ({ id, area }))).toEqual(
      places.map(({ id, coordinates }) => ({
        id,
        area: areaOf(coordinates, all),
      })),
    );
  });
});
