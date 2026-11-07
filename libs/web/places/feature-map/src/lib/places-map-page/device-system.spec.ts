import { deviceSystemOf } from './device-system';

// Real browser descriptions.
const MAC_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
const WINDOWS_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

describe('deviceSystemOf', () => {
  it.each([
    ['a Mac', MAC_SAFARI, 0],
    ['a Windows computer', WINDOWS_CHROME, 0],
    ['a Windows laptop with a touch screen', WINDOWS_CHROME, 10],
    ['an iPad showing no touch screen', MAC_SAFARI, 0],
    ['no information at all', '', 0],
  ])(
    'takes a Mac, a Windows computer, an iPad showing no touch screen and any device it does not know for a computer: %s',
    (_device, userAgent, maxTouchPoints) => {
      expect(deviceSystemOf({ userAgent, maxTouchPoints })).toBe('other');
    },
  );

  it.each([
    [
      'Safari on an iPhone',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    ],
    [
      'Chrome on an iPhone',
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1',
    ],
    [
      'an older iPad',
      'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1 Mobile/15E148 Safari/604.1',
    ],
  ])(
    'recognises an iPhone and an iPad that says it is one: %s',
    (_device, userAgent) => {
      expect(deviceSystemOf({ userAgent, maxTouchPoints: 5 })).toBe('ios');
    },
  );

  it('recognises an iPad that passes for a Mac by its touch screen', () => {
    expect(deviceSystemOf({ userAgent: MAC_SAFARI, maxTouchPoints: 5 })).toBe(
      'ios',
    );
  });

  it.each([
    [
      'Chrome on a Pixel',
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
    ],
    [
      'Chrome on a Samsung tablet',
      'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    ],
  ])('recognises an Android phone or tablet: %s', (_device, userAgent) => {
    expect(deviceSystemOf({ userAgent, maxTouchPoints: 5 })).toBe('android');
  });
});
