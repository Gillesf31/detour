import { TestBed } from '@angular/core/testing';
import { StaticPlaceRepository } from '@detour/web/places/adapters/static';
import { PLACE_REPOSITORY } from '@detour/web/places/data-access';
import { TranslocoService } from '@jsverse/transloco';
import { shellConfig } from './shell.config';
import { SITE_URL } from '@detour/shared/page-head';

describe('shellConfig', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({ providers: shellConfig.providers }),
  );

  it('binds the place repository to the curated places', () => {
    expect(TestBed.inject(PLACE_REPOSITORY)).toBeInstanceOf(
      StaticPlaceRepository,
    );
  });

  it('provides the UI translations, in French until a route says otherwise', () => {
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('fr');
  });

  it('gives the address the site is published at', () => {
    expect(TestBed.inject(SITE_URL)).toBe('https://detour.quebec');
  });
});
