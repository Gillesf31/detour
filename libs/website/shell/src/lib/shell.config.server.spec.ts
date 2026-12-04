import { REQUEST_CONTEXT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  CARRIED_UNLOCKED_AREAS,
  PLACE_REPOSITORY,
} from '@detour/website/places/data-access';
import { shellServerConfig } from './shell.config.server';
import { placesFile } from './testing/places-file';

describe('shellServerConfig', () => {
  const rendering = (context: unknown) =>
    TestBed.configureTestingModule({
      providers: [
        shellServerConfig.providers,
        { provide: REQUEST_CONTEXT, useValue: context },
      ],
    });

  it('reads the places the renderer hands over with the request', async () => {
    rendering({ places: placesFile });
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    const places = await TestBed.inject(PLACE_REPOSITORY).findAll();

    expect(places.map(({ id }) => id)).toEqual(['test-lookout']);
    expect(fetch).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('works out the unlocked areas from the places it renders with, the one with the most places first', () => {
    rendering({
      places: [
        { ...placesFile[0], id: 'a', area: 'Memphrémagog' },
        { ...placesFile[0], id: 'b', area: 'Brome-Missisquoi' },
        { ...placesFile[0], id: 'c', area: 'Memphrémagog' },
      ],
    });

    expect(TestBed.inject(CARRIED_UNLOCKED_AREAS)).toEqual([
      'Memphrémagog',
      'Brome-Missisquoi',
    ]);
  });

  it('says so when the renderer hands over no places', async () => {
    rendering(null);

    await expect(TestBed.inject(PLACE_REPOSITORY).findAll()).rejects.toThrow(
      'The renderer gave no places with the request',
    );
  });
});
