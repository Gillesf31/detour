/** A point on the globe, in decimal degrees. */
export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}

export function createCoordinates({
  latitude,
  longitude,
}: Coordinates): Coordinates {
  if (!(latitude >= -90 && latitude <= 90)) {
    throw new RangeError(`Latitude ${latitude} is not between -90 and 90`);
  }
  if (!(longitude >= -180 && longitude <= 180)) {
    throw new RangeError(`Longitude ${longitude} is not between -180 and 180`);
  }
  return { latitude, longitude };
}
