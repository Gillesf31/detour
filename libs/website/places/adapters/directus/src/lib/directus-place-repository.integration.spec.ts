import { placeRepositoryContract } from '@detour/website/places/application/testing';
import { DirectusPlaceRepository } from './directus-place-repository';

// Runs only against a real Directus holding at least one published place:
// DIRECTUS_URL=http://localhost:8055 DIRECTUS_TOKEN=… pnpm nx test places-adapters-directus --skip-nx-cache
const url = process.env['DIRECTUS_URL'];
const token = process.env['DIRECTUS_TOKEN'];

describe.skipIf(!url || !token)('DirectusPlaceRepository on Directus', () => {
  const repository = () =>
    new DirectusPlaceRepository({ url: url ?? '', token: token ?? '' });

  placeRepositoryContract(repository);

  it('gives each place photos Directus serves as WebP', async () => {
    for (const { photos } of await repository().findAll()) {
      for (const { src } of photos) {
        const response = await fetch(src, {
          headers: { authorization: `Bearer ${token}` },
        });

        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe('image/webp');
      }
    }
  });
});
