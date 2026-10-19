import { InjectionToken } from '@angular/core';

/** Where the site is published, without a trailing slash: `https://example.com`. */
export const SITE_URL = new InjectionToken<string>('SITE_URL');
