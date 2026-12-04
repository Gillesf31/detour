import {
  type AreaMap,
  areaMapOf,
  comingSoonNames,
  kindOfArea,
  unlockedAreas,
} from './area-kinds';
import { touchesInQuebec } from './areas-of-quebec';

/** Brome-Missisquoi the only area with places, as on the site today. */
const bromeMissisquoiOnly: AreaMap = {
  unlocked: ['Brome-Missisquoi'],
  touches: [
    ['Brome-Missisquoi', 'La Haute-Yamaska'],
    ['Brome-Missisquoi', 'Memphrémagog'],
    ['Le Haut-Richelieu', 'Brome-Missisquoi'],
    ['Brome-Missisquoi', 'Rouville'],
    ['Coaticook', 'Memphrémagog'],
  ],
};

/** Memphrémagog unlocked too, with the MRCs it touches (test data). */
const withMemphremagog: AreaMap = {
  unlocked: ['Brome-Missisquoi', 'Memphrémagog'],
  touches: [
    ['Brome-Missisquoi', 'La Haute-Yamaska'],
    ['Brome-Missisquoi', 'Memphrémagog'],
    ['Memphrémagog', 'Sherbrooke'],
    ['Coaticook', 'Memphrémagog'],
    ['Memphrémagog', 'Le Val-Saint-François'],
  ],
};

const mrc = (name: string) => ({ name });

describe('kindOfArea', () => {
  it('says there are no places here yet for a Québec MRC that does not border an area with places', () => {
    expect(kindOfArea(mrc('Coaticook'), bromeMissisquoiOnly)).toBe(
      'noPlacesYet',
    );
  });

  it('says coming soon to Détour for the four MRCs that border Brome-Missisquoi, Le Haut-Richelieu and Rouville in Montérégie included', () => {
    const neighbours = [
      'La Haute-Yamaska',
      'Memphrémagog',
      'Le Haut-Richelieu',
      'Rouville',
    ];

    expect(
      neighbours.map((name) => kindOfArea(mrc(name), bromeMissisquoiOnly)),
    ).toEqual(['comingSoon', 'comingSoon', 'comingSoon', 'comingSoon']);
  });

  it('gives an area with places no label', () => {
    expect(
      kindOfArea(mrc('Brome-Missisquoi'), bromeMissisquoiOnly),
    ).toBeUndefined();
    expect(kindOfArea(mrc('Memphrémagog'), withMemphremagog)).toBeUndefined();
  });

  it('says coming soon for the MRCs that border Memphrémagog once it has a place, whichever way round the border is written', () => {
    const neighbours = ['Sherbrooke', 'Coaticook', 'Le Val-Saint-François'];

    expect(
      neighbours.map((name) => kindOfArea(mrc(name), withMemphremagog)),
    ).toEqual(['comingSoon', 'comingSoon', 'comingSoon']);
  });

  it('puts the label of Memphrémagog back, and its neighbours back to no places yet, once it has no place again', () => {
    const relocked: AreaMap = {
      ...withMemphremagog,
      unlocked: ['Brome-Missisquoi'],
    };

    expect(kindOfArea(mrc('Memphrémagog'), relocked)).toBe('comingSoon');
    expect(kindOfArea(mrc('Coaticook'), relocked)).toBe('noPlacesYet');
  });
});

describe("kindOfArea on Québec's map of which areas touch", () => {
  it('says coming soon for the areas across the water from an unlocked area: Longueuil and Laval from Montréal (open question 10)', () => {
    const montreal = areaMapOf(['Montréal']);

    expect(
      ['Longueuil', 'Laval'].map((name) => kindOfArea({ name }, montreal)),
    ).toEqual(['comingSoon', 'comingSoon']);
  });

  it('says coming soon across the gulf too: Le Rocher-Percé from the Îles-de-la-Madeleine', () => {
    expect(
      kindOfArea(
        { name: 'Le Rocher-Percé' },
        areaMapOf(['Communauté maritime des Îles-de-la-Madeleine']),
      ),
    ).toBe('comingSoon');
  });
});

describe('comingSoonNames', () => {
  it('names the coming soon areas in the order of the list it is given', () => {
    const areas = [
      mrc('Coaticook'),
      mrc('Sherbrooke'),
      mrc('Memphrémagog'),
      mrc('La Haute-Yamaska'),
    ];

    expect(comingSoonNames(areas, withMemphremagog)).toEqual([
      'Coaticook',
      'Sherbrooke',
      'La Haute-Yamaska',
    ]);
  });
});

describe('unlockedAreas', () => {
  it('unlocks each area that has a place, once, the one with the most places first, then in French order', () => {
    expect(
      unlockedAreas([
        { area: 'Memphrémagog' },
        { area: 'Le Haut-Richelieu' },
        { area: 'Brome-Missisquoi' },
        { area: 'Memphrémagog' },
        { area: 'Acton' },
      ]),
    ).toEqual([
      'Memphrémagog',
      'Acton',
      'Brome-Missisquoi',
      'Le Haut-Richelieu',
    ]);
  });

  it('unlocks nothing without places, nor for a place whose area is not known yet', () => {
    expect(unlockedAreas([])).toEqual([]);
    expect(unlockedAreas([{}])).toEqual([]);
  });
});

describe('areaMapOf', () => {
  it("puts the unlocked areas on Québec's map of which areas touch", () => {
    expect(areaMapOf(['Memphrémagog'])).toEqual({
      unlocked: ['Memphrémagog'],
      touches: touchesInQuebec,
    });
  });
});
