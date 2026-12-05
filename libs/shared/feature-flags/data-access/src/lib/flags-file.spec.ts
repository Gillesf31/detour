import { TestBed } from '@angular/core/testing';
import { FLAGS_FILE } from './flags-file';

describe('FLAGS_FILE', () => {
  it('gives no flags file when the shell binds none', async () => {
    expect(await TestBed.inject(FLAGS_FILE)).toBeUndefined();
  });
});
