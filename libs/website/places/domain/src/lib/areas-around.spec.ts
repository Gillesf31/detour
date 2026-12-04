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
  it('labels every named Québec area at the point worked out inside it', () => {
    const quebec = areasOnTheMap.filter(({ division }) => division === 'mrc');
    const named = areasOfQuebec.filter(
      (name) => name !== 'Nouveau toponyme à venir',
    );

    expect(quebec.map(({ name }) => name)).toEqual(named);
    expect(quebec.map(({ labelPoint }) => labelPoint)).toEqual(
      named.map((name) => labelPointsInQuebec[name]),
    );
  });

  it('gives no label to the area the official dataset has not named yet', () => {
    expect(areasOnTheMap.map(({ name }) => name)).not.toContain(
      'Nouveau toponyme à venir',
    );
  });

  it('labels Vermont and New Hampshire as outside Québec, at points picked by hand', () => {
    expect(
      areasOnTheMap.filter(({ division }) => division === 'state'),
    ).toEqual([
      {
        name: 'Vermont',
        division: 'state',
        labelPoint: { latitude: 44.6, longitude: -72.6 },
      },
      {
        name: 'New Hampshire',
        division: 'state',
        labelPoint: { latitude: 44.3, longitude: -71.6 },
      },
    ]);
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
        ['Vermont', 'outsideQuebec'],
      ]),
    );
  });
});
