import {
  type AreaMap,
  areaMapOf,
  comingSoonNames,
  kindOfArea,
  namedAreas,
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
    ['Memphrémagog', 'Vermont'],
  ],
};

const mrc = (name: string) => ({ name, division: 'mrc' as const });

describe('kindOfArea', () => {
  it('says there are no places here yet for a Québec MRC that does not border an area with places, and for another Canadian province', () => {
    expect(kindOfArea(mrc('Coaticook'), bromeMissisquoiOnly)).toBe(
      'noPlacesYet',
    );
    expect(
      kindOfArea(
        { name: 'Ontario', division: 'province' },
        bromeMissisquoiOnly,
      ),
    ).toBe('noPlacesYet');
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

  it('says Détour stays in Québec for every US state, Vermont included although it borders areas with places', () => {
    expect(
      kindOfArea({ name: 'Vermont', division: 'state' }, withMemphremagog),
    ).toBe('outsideQuebec');
    expect(
      kindOfArea(
        { name: 'New Hampshire', division: 'state' },
        withMemphremagog,
      ),
    ).toBe('outsideQuebec');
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

  it('never says coming soon for a province, even one that borders an area with places', () => {
    const touchingOntario: AreaMap = {
      unlocked: ['Vaudreuil-Soulanges'],
      touches: [['Vaudreuil-Soulanges', 'Ontario']],
    };

    expect(
      kindOfArea({ name: 'Ontario', division: 'province' }, touchingOntario),
    ).toBe('noPlacesYet');
  });
});

describe('comingSoonNames', () => {
  it('names the coming soon areas in the order of the list it is given', () => {
    const areas = [
      mrc('Coaticook'),
      mrc('Sherbrooke'),
      mrc('Memphrémagog'),
      mrc('La Haute-Yamaska'),
      { name: 'Vermont', division: 'state' as const },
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

describe('namedAreas', () => {
  it('names up to three areas', () => {
    expect(namedAreas([])).toEqual({ named: [], more: 0 });
    expect(namedAreas(['A', 'B', 'C'])).toEqual({
      named: ['A', 'B', 'C'],
      more: 0,
    });
  });

  it('names the first two of four or more, and counts the others', () => {
    expect(namedAreas(['A', 'B', 'C', 'D'])).toEqual({
      named: ['A', 'B'],
      more: 2,
    });
    expect(namedAreas(['A', 'B', 'C', 'D', 'E'])).toEqual({
      named: ['A', 'B'],
      more: 3,
    });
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
