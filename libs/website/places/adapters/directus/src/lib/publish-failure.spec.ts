import { noticeFor, reportFailure } from './publish-failure';

const run = 'https://github.test/runs/1';

// What Node prints when the pull or the render stops at a broken place.
const brokenPlace = `32 places and their photos from https://cms.test
file:///work/kept/tools/pull-places.mjs:210
      throw new Error(\`Place \${place.id}: \${error.message}\`);
            ^

Error: Place davignon-park: A place needs at least one photo
    at DirectusPlaceRepository.toPlace (file:///work/kept/tools/pull-places.mjs:210:13)
`;

describe('noticeFor', () => {
  it('names the place that stops the publish, and why, in both languages', () => {
    const notice = noticeFor(brokenPlace, run);

    expect(notice.subject).toContain('Le site n’a pas été mis à jour');
    expect(notice.subject).toContain('The website was not updated');
    expect(notice.message).toMatch(
      /Le lieu « davignon-park » .*A place needs at least one photo/,
    );
    expect(notice.message).toMatch(
      /The place “davignon-park” .*A place needs at least one photo/,
    );
  });

  it('links the notice to the place, so one click opens it', () => {
    expect(noticeFor(brokenPlace, run)).toMatchObject({
      collection: 'places',
      item: 'davignon-park',
    });
  });

  it('keeps the whole reason of a photo that cannot be read', () => {
    const notice = noticeFor(
      'Error: Place round-top: photo https://cms.test/assets/1: Directus answered 404 when reading a photo\n',
      run,
    );

    expect(notice.item).toBe('round-top');
    expect(notice.message).toContain(
      'photo https://cms.test/assets/1: Directus answered 404 when reading a photo',
    );
  });

  it('names a place whose id has a space, which the API lets through', () => {
    expect(
      noticeFor('Error: Place old mill: A place needs an id\n', run).item,
    ).toBe('old mill');
  });

  it('says the change is saved when it names no place, with where to look', () => {
    const notice = noticeFor('upload failed: AccessDenied\n', run);

    expect(notice.message).toContain('Votre modification est enregistrée');
    expect(notice.message).toContain('Your change is saved');
    expect(notice.message).toContain(run);
    expect(notice).not.toHaveProperty('item');
  });

  // docs/about-page-plan.md, rule 4: printed by the About pull
  // (about-adapters-directus), whoever saved the entry or the flag.
  it('says the About text stops the publish, which language is missing and where to write it', () => {
    const notice = noticeFor(
      'Error: About page: the English text is missing\n    at aboutTextOf (file:///work/kept/tools/pull-about.mjs:40:11)\n',
      run,
    );

    expect(notice.message).toMatch(
      /La page À propos .*the English text is missing.*« About »/,
    );
    expect(notice.message).toMatch(
      /The About page .*the English text is missing.*“About”/,
    );
    expect(notice).not.toHaveProperty('item');
  });

  it('does not clear the place of blame when it cannot tell', () => {
    const notice = noticeFor('Error: /fr/lieux/round-top: 302\n', run);

    expect(notice.message).not.toMatch(/not the cause|pas en cause/i);
  });

  it('does the same with no log at all', () => {
    expect(noticeFor('', run).message).toContain('Your change is saved');
  });
});

describe('reportFailure', () => {
  it('posts the notice to whoever saved, as the build user', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () => new Response(null, { status: 204 }),
    );

    await reportFailure({
      url: 'https://cms.test/',
      token: 'build-token',
      recipient: 'user-1',
      log: brokenPlace,
      runUrl: run,
      fetch,
    });

    expect(fetch).toHaveBeenCalledTimes(1);
    const [address, request] = fetch.mock.calls[0];
    expect(address).toBe('https://cms.test/notifications');
    expect(request?.method).toBe('POST');
    expect(request?.headers).toMatchObject({
      Authorization: 'Bearer build-token',
    });
    expect(JSON.parse(request?.body as string)).toMatchObject({
      recipient: 'user-1',
      item: 'davignon-park',
    });
  });

  it('says so when Directus refuses the notice', async () => {
    await expect(
      reportFailure({
        url: 'https://cms.test',
        token: 'build-token',
        recipient: 'user-1',
        log: brokenPlace,
        runUrl: run,
        fetch: async () => new Response(null, { status: 403 }),
      }),
    ).rejects.toThrow('Directus answered 403 to the notice');
  });
});
