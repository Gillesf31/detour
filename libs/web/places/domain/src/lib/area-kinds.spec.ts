import { kindOfArea } from './area-kinds';

describe('kindOfArea', () => {
  it('says there are no places here yet for a Québec MRC that does not border Brome-Missisquoi, and for another Canadian province', () => {
    expect(kindOfArea({ name: 'Coaticook', division: 'mrc' })).toBe(
      'noPlacesYet',
    );
    expect(kindOfArea({ name: 'Ontario', division: 'province' })).toBe(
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
      neighbours.map((name) => kindOfArea({ name, division: 'mrc' })),
    ).toEqual(['comingSoon', 'comingSoon', 'comingSoon', 'comingSoon']);
  });

  it('says Détour stays in Québec for every US state, Vermont included although it borders Brome-Missisquoi', () => {
    expect(kindOfArea({ name: 'Vermont', division: 'state' })).toBe(
      'outsideQuebec',
    );
    expect(kindOfArea({ name: 'New Hampshire', division: 'state' })).toBe(
      'outsideQuebec',
    );
  });

  it('gives Brome-Missisquoi itself no label', () => {
    expect(
      kindOfArea({ name: 'Brome-Missisquoi', division: 'mrc' }),
    ).toBeUndefined();
  });
});
