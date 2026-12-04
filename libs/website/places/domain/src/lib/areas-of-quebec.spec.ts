import { areaMapOf, comingSoonNames } from './area-kinds';
import { areasAroundTheRegion } from './areas-around';
import { areasOfQuebec, touchesInQuebec } from './areas-of-quebec';

describe('areasOfQuebec and touchesInQuebec', () => {
  it('give Brome-Missisquoi exactly the four neighbours it had before', () => {
    expect(
      touchesInQuebec.filter((pair) => pair.includes('Brome-Missisquoi')),
    ).toEqual([
      ['Brome-Missisquoi', 'La Haute-Yamaska'],
      ['Brome-Missisquoi', 'Le Haut-Richelieu'],
      ['Brome-Missisquoi', 'Memphrémagog'],
      ['Brome-Missisquoi', 'Rouville'],
    ]);
  });

  it('spell every MRC labelled on the map as the official list does', () => {
    const mrcs = areasAroundTheRegion.filter(
      ({ division }) => division === 'mrc',
    );

    expect(mrcs.filter(({ name }) => !areasOfQuebec.includes(name))).toEqual(
      [],
    );
  });

  it('make the four neighbours of Brome-Missisquoi the coming soon areas, as before', () => {
    expect(
      comingSoonNames(areasAroundTheRegion, areaMapOf(['Brome-Missisquoi'])),
    ).toEqual([
      'La Haute-Yamaska',
      'Memphrémagog',
      'Le Haut-Richelieu',
      'Rouville',
    ]);
  });
});
