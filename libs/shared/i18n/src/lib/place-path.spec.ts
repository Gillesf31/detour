import { placePath } from './place-path';

describe('placePath', () => {
  it.each([
    ['en', '/en/places/round-top'],
    ['fr', '/fr/lieux/round-top'],
  ] as const)(
    "is the place's own page, in the page's words (%s)",
    (language, path) => {
      expect(placePath('round-top', language)).toBe(path);
    },
  );
});
