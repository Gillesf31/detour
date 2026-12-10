import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ABOUT_FIELDS, aboutToPublish } from './about-to-publish';

const cms = 'https://cms.test';

/** A Directus that answers the About entry with `data`, and notes each request. */
function directus(data: unknown, status = 200) {
  const asked: { url: string; authorization: string | null }[] = [];
  const fetch = async (url: string | URL | Request, init?: RequestInit) => {
    asked.push({
      url: String(url),
      authorization: new Headers(init?.headers).get('authorization'),
    });
    return new Response(JSON.stringify({ data }), { status });
  };
  return { fetch: fetch as typeof globalThis.fetch, asked };
}

const written = {
  id: 1,
  title_fr: 'À propos de Détour',
  body_fr: '<p>Pourquoi Détour existe.</p>',
  title_en: 'About Détour',
  body_en: '<p>Why Détour exists.</p>',
};

describe('aboutToPublish', () => {
  it('publishes nothing while the about flag is off, without asking Directus', async () => {
    const { fetch, asked } = directus(written);

    const about = await aboutToPublish({
      flags: { about: false },
      url: cms,
      token: 'build',
      fetch,
    });

    expect(about).toBeNull();
    expect(asked).toEqual([]);
  });

  it('publishes nothing when there is no flags file', async () => {
    const { fetch, asked } = directus(written);

    expect(
      await aboutToPublish({
        flags: undefined,
        url: cms,
        token: 'build',
        fetch,
      }),
    ).toBeNull();
    expect(asked).toEqual([]);
  });

  it('reads the entry with the build token and gives both languages while the flag is on', async () => {
    const { fetch, asked } = directus(written);

    const about = await aboutToPublish({
      flags: { about: true },
      url: `${cms}/`,
      token: 'build',
      fetch,
    });

    expect(about).toEqual({
      fr: {
        title: 'À propos de Détour',
        body: '<p>Pourquoi Détour existe.</p>',
      },
      en: { title: 'About Détour', body: '<p>Why Détour exists.</p>' },
    });
    expect(asked).toEqual([
      {
        url: `${cms}/items/about?fields=${ABOUT_FIELDS.join(',')}`,
        authorization: 'Bearer build',
      },
    ]);
  });

  it('refuses the publish when a language is missing while the flag is on', async () => {
    const { fetch } = directus({ ...written, body_en: '<p></p>' });

    await expect(
      aboutToPublish({ flags: { about: true }, url: cms, token: 'b', fetch }),
    ).rejects.toThrow('About page: the English text is missing');
  });

  it('refuses the publish when the entry was never saved and the flag is on', async () => {
    // What Directus answers for a singleton nobody has saved.
    const { fetch } = directus({ id: null });

    await expect(
      aboutToPublish({ flags: { about: true }, url: cms, token: 'b', fetch }),
    ).rejects.toThrow('About page: the French and English texts are missing');
  });

  it('stops when Directus does not give the entry', async () => {
    const { fetch } = directus(null, 403);

    await expect(
      aboutToPublish({ flags: { about: true }, url: cms, token: 'b', fetch }),
    ).rejects.toThrow('Directus answered 403 when reading the About entry');
  });
});

describe('the Directus model', () => {
  const schema: { fields: readonly { collection: string; field: string }[] } =
    JSON.parse(
      readFileSync(
        resolve(
          import.meta.dirname,
          '../../../../../../../cms/schema/schema.json',
        ),
        'utf8',
      ),
    );

  it('has every field of the About entry the publish reads', () => {
    const fields = schema.fields
      .filter(({ collection }) => collection === 'about')
      .map(({ field }) => field);

    expect(fields).toEqual(expect.arrayContaining([...ABOUT_FIELDS]));
  });
});
