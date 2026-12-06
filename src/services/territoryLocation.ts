import type { LocationFix } from './territoryService';

export async function captureTerritoryLocation(): Promise<LocationFix> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Location is unavailable. Open the portal over HTTPS and enable location access.');
  }
  return new Promise((resolve,reject) => navigator.geolocation.getCurrentPosition(
    ({ coords, timestamp }) => resolve({
      lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, captured_at: new Date(timestamp).toISOString(),
    }),
    () => reject(new Error('Location could not be captured. Check browser permissions and try outdoors.')),
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
  ));
}
