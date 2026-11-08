import { shareWayOn } from './share-way';

describe('shareWayOn', () => {
  it.each([
    ['Firefox on Windows, without a share menu', false],
    ['Safari on a Mac, with a share menu', true],
  ])(
    'copies on a computer, even when its browser has a share menu (%s)',
    (_, hasShareMenu) => {
      expect(shareWayOn('other', hasShareMenu)).toBe('copy');
    },
  );

  it.each([
    ['an iPhone or an iPad', 'ios'],
    ['an Android phone', 'android'],
  ] as const)(
    'opens the share menu on an iPhone, an iPad or an Android phone whose browser has one (%s)',
    (_, system) => {
      expect(shareWayOn(system, true)).toBe('menu');
    },
  );

  it.each([
    ['an iPhone, in Facebook Messenger', 'ios'],
    ['an Android phone', 'android'],
  ] as const)(
    'copies on a phone whose browser has no share menu, as in an app’s built-in browser (%s)',
    (_, system) => {
      expect(shareWayOn(system, false)).toBe('copy');
    },
  );
});
