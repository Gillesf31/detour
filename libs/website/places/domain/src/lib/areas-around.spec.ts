import { areaMapOf, kindOfArea } from './area-kinds';
import { areasAroundTheRegion } from './areas-around';

/** Each area's name and the kind its label tells. */
function namesAndKinds(): [string, string | undefined][] {
  return areasAroundTheRegion.map((area) => [
    area.name,
    kindOfArea(area, areaMapOf(['Brome-Missisquoi'])),
  ]);
}

describe('areasAroundTheRegion', () => {
  it('lists the four MRCs that border Brome-Missisquoi as coming soon, and Vermont as outside Québec', () => {
    expect(namesAndKinds()).toEqual(
      expect.arrayContaining([
        ['La Haute-Yamaska', 'comingSoon'],
        ['Memphrémagog', 'comingSoon'],
        ['Le Haut-Richelieu', 'comingSoon'],
        ['Rouville', 'comingSoon'],
        ['Vermont', 'outsideQuebec'],
      ]),
    );
  });

  it('also labels the nearby MRCs whose names are settled as having no places yet, and New Hampshire as outside Québec', () => {
    expect(namesAndKinds()).toEqual(
      expect.arrayContaining([
        ['Le Val-Saint-François', 'noPlacesYet'],
        ['Acton', 'noPlacesYet'],
        ['Coaticook', 'noPlacesYet'],
        ['La Vallée-du-Richelieu', 'noPlacesYet'],
        ['Les Maskoutains', 'noPlacesYet'],
        ['New Hampshire', 'outsideQuebec'],
      ]),
    );
  });
});
