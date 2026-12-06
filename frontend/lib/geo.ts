// Great-circle (Haversine) distance and a small trip accumulator for GPS tracking

const EARTH_RADIUS_KM = 6371.0088;
const toRad = (deg: number) => (deg * Math.PI) / 180;

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracy?: number; // metres
  timestamp?: number; // ms
}

/** Haversine distance in kilometres between two coordinates. */
export const haversineKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
};

export const MAX_ACCURACY_M = 50; // ignore fixes worse than this
export const MIN_STEP_KM = 0.005; // ignore jitter smaller than 5 m
export const MAX_SPEED_KMH = 120; // ignore impossible jumps

/** Accumulates distance D = sum of d_i over accepted GPS fixes. */
export class TripTracker {
  private last: GeoPoint | null = null;
  totalKm = 0;
  points: GeoPoint[] = [];

  add(p: GeoPoint): boolean {
    if (p.accuracy !== undefined && p.accuracy > MAX_ACCURACY_M) return false;
    if (!this.last) {
      this.last = p;
      this.points.push(p);
      return true;
    }
    const d = haversineKm(this.last, p);
    if (d < MIN_STEP_KM) return false;
    if (p.timestamp && this.last.timestamp) {
      const hours = (p.timestamp - this.last.timestamp) / 3_600_000;
      if (hours > 0 && d / hours > MAX_SPEED_KMH) return false;
    }
    this.totalKm += d;
    this.last = p;
    this.points.push(p);
    return true;
  }

  reset() {
    this.last = null;
    this.totalKm = 0;
    this.points = [];
  }
}
