import { InjectionToken } from '@angular/core';
import type { ContactBox } from '@detour/website/about/application';

export const CONTACT_BOX = new InjectionToken<ContactBox | null>('ContactBox', {
  providedIn: 'root',
  factory: () => null,
});
