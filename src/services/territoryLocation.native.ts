import * as Location from 'expo-location';
import type { LocationFix } from './territoryService';

export async function captureTerritoryLocation(): Promise<LocationFix> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new Error('Allow location while using NexSyrus to capture the campus fix.');
  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
  return {
    lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy,
    captured_at: new Date(position.timestamp).toISOString(),
  };
}
