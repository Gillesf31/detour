import { areaMapOf, kindOfArea } from './area-kinds';
import { areasOnTheMap } from './areas-around';
import { areasOfQuebec, labelPointsInQuebec } from './areas-of-quebec';

/** Each area's name and the kind its label tells, Brome-Missisquoi unlocked. */
function namesAndKinds(): [string, string | undefined][] {
  return areasOnTheMap.map((area) => [
    area.name,
    kindOfArea(area, areaMapOf(['Brome-Missisquoi'])),
  ]);
}

describe('areasOnTheMap', () => {
  it('labels every named Québec area at the point worked out inside it, and no province or state (open question 7)', () => {
    const named = areasOfQuebec.filter(
      (name) => name !== 'Nouveau toponyme à venir',
    );

    expect(areasOnTheMap.map(({ name }) => name)).toEqual(named);
    expect(areasOnTheMap.map(({ labelPoint }) => labelPoint)).toEqual(
      named.map((name) => labelPointsInQuebec[name]),
    );
  });

  it('gives no label to the area the official dataset has not named yet', () => {
    expect(areasOnTheMap.map(({ name }) => name)).not.toContain(
      'Nouveau toponyme à venir',
    );
  });

  it('says coming soon for the four neighbours of Brome-Missisquoi, no places yet further away, and gives Brome-Missisquoi no label', () => {
    expect(namesAndKinds()).toEqual(
      expect.arrayContaining([
        ['Brome-Missisquoi', undefined],
        ['La Haute-Yamaska', 'comingSoon'],
        ['Memphrémagog', 'comingSoon'],
        ['Le Haut-Richelieu', 'comingSoon'],
        ['Rouville', 'comingSoon'],
        ['Coaticook', 'noPlacesYet'],
        ['Montréal', 'noPlacesYet'],
      ]),
    );
  });
});
