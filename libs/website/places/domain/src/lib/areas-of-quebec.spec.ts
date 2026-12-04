import { areaMapOf, comingSoonNames } from './area-kinds';
import { areasOnTheMap } from './areas-around';
import { touchesInQuebec } from './areas-of-quebec';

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

  it('make the four neighbours of Brome-Missisquoi the coming soon areas, as before', () => {
    expect(
      comingSoonNames(areasOnTheMap, areaMapOf(['Brome-Missisquoi'])),
    ).toEqual([
      'La Haute-Yamaska',
      'Le Haut-Richelieu',
      'Memphrémagog',
      'Rouville',
    ]);
  });
});
