import { TestBed } from '@angular/core/testing';
import { StaticPlaceRepository } from '@bm-map/web/places/adapters/static';
import { PLACE_REPOSITORY } from '@bm-map/web/places/data-access';
import { shellConfig } from './shell.config';

describe('shellConfig', () => {
  it('binds the place repository to the curated places', () => {
    TestBed.configureTestingModule({ providers: shellConfig.providers });

    expect(TestBed.inject(PLACE_REPOSITORY)).toBeInstanceOf(
      StaticPlaceRepository,
    );
  });
});
