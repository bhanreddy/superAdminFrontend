export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number | null {
  if ([aLat, aLng, bLat, bLng].some((v) => v == null || Number.isNaN(Number(v)))) return null;
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)) * 100) / 100;
}

export function verifyProximity(m: number | null): 'VERIFIED' | 'WARNING' | 'OUTSIDE' | 'NO_SCHOOL_GPS' {
  if (m == null) return 'NO_SCHOOL_GPS';
  if (m <= 150) return 'VERIFIED';
  if (m <= 500) return 'WARNING';
  return 'OUTSIDE';
}
