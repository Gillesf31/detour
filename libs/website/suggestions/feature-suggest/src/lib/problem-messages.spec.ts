import { TestBed } from '@angular/core/testing';
import { provideI18nTesting } from '@detour/shared/i18n/testing';
import {
  PROBLEM_KINDS,
  SUGGESTION_FIELDS,
} from '@detour/website/suggestions/domain';
import { TranslocoService } from '@jsverse/transloco';
import { messageOf } from './problem-messages';

describe('messageOf', () => {
  it('has a message in both languages for every problem a field can have', () => {
    TestBed.configureTestingModule({ providers: [provideI18nTesting('en')] });
    const transloco = TestBed.inject(TranslocoService);

    const untold = SUGGESTION_FIELDS.flatMap((field) =>
      PROBLEM_KINDS.flatMap((kind) =>
        (['en', 'fr'] as const)
          .filter((language) => {
            const key = messageOf({ field, kind });
            const message = transloco.translate(key, {}, language);
            return !message || message === key;
          })
          .map((language) => `${field} ${kind} (${language})`),
      ),
    );

    expect(untold).toEqual([]);
  });
});
