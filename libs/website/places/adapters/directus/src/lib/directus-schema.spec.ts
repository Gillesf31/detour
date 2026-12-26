import { CATEGORIES, familyOf } from '@detour/website/places/domain';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DIRECTUS_PLACE_FIELDS } from './directus-place';

interface SchemaField {
  readonly collection: string;
  readonly field: string;
  readonly meta: {
    readonly options: {
      readonly choices?: readonly { text: string; value: string }[];
    } | null;
  };
}

interface SchemaRelation {
  readonly collection: string;
  readonly field: string;
  readonly related_collection: string;
  readonly meta: { readonly one_field: string | null } | null;
}

const schema: {
  fields: readonly SchemaField[];
  relations: readonly SchemaRelation[];
} = JSON.parse(
  readFileSync(
    resolve(import.meta.dirname, '../../../../../../../cms/schema/schema.json'),
    'utf8',
  ),
);

function fieldOf(collection: string, field: string) {
  return schema.fields.find(
    (f) => f.collection === collection && f.field === field,
  );
}

function choicesOf(field: string) {
  return fieldOf('places', field)?.meta.options?.choices ?? [];
}

describe('the Directus model', () => {
  it.each(DIRECTUS_PLACE_FIELDS.split(','))(
    'provides the requested place field %s',
    (path) => {
      let collection = 'places';
      const fields = path.split('.');
      for (const [index, field] of fields.entries()) {
        expect(
          fieldOf(collection, field),
          `${collection}.${field}`,
        ).toBeDefined();
        if (index === fields.length - 1) break;

        // Directus records a one-to-many relation on the child collection.
        const relation = schema.relations.find(
          (r) =>
            r.related_collection === collection && r.meta?.one_field === field,
        );
        if (!relation)
          throw new Error(`Missing relation for ${collection}.${field}`);
        collection = relation.collection;
        expect(
          fieldOf(collection, relation.field),
          `${collection}.${relation.field}`,
        ).toBeDefined();
      }
    },
  );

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
