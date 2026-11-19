import type { DeviceSystem } from '@detour/website/places/domain';

/** What a browser says about its device. */
export interface DeviceDescription {
  readonly userAgent: string;
  readonly maxTouchPoints: number;
}

/**
 * The system of a device, from what its browser says. Unsure means `other`,
 * as the links for a computer work anywhere.
 */
export function deviceSystemOf({
  userAgent,
  maxTouchPoints,
}: DeviceDescription): DeviceSystem {
  // iPads describe themselves as Macs by default, but no Mac has a touch screen.
  const iPadPassingForAMac = /Macintosh/.test(userAgent) && maxTouchPoints > 0;
  if (/iPhone|iPad/.test(userAgent) || iPadPassingForAMac) return 'ios';
  return /Android/.test(userAgent) ? 'android' : 'other';
}
