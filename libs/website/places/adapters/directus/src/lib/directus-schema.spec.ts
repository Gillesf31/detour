import { CATEGORIES, familyOf } from '@detour/website/places/domain';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface SchemaField {
  readonly collection: string;
  readonly field: string;
  readonly meta: {
    readonly options: {
      readonly choices?: readonly { text: string; value: string }[];
    } | null;
  };
}

const schema: { fields: readonly SchemaField[] } = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../../../../cms/schema/schema.json'),
    'utf8',
  ),
);

function choicesOf(field: string) {
  return (
    schema.fields.find((f) => f.collection === 'places' && f.field === field)
      ?.meta.options?.choices ?? []
  );
}

describe('the Directus model', () => {
  it.each(['category', 'other_categories'])(
    'offers editors every category of the domain, and no other, in %s',
    (field) => {
      expect(choicesOf(field).map(({ value }) => value)).toEqual([
        ...CATEGORIES,
      ]);
    },
  );

  it('names each category after its family first, so editors find it', () => {
    const families = {
      nature: 'Nature and outdoors',
      foodAndDrink: 'Food and drink',
      culture: 'Culture and heritage',
      hiddenGem: 'Hidden gems',
    };

    for (const { text, value } of choicesOf('category')) {
      expect(text).toMatch(
        new RegExp(
          `^${families[familyOf(value as (typeof CATEGORIES)[number])]} · `,
        ),
      );
    }
  });
});
