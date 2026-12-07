// Starting and ending a ride. On the phone the tracking runs natively in the background
// (RideService: GPS every ~10 s, uploads every 30 s, stops itself after 10 idle minutes).
// On the website it only runs while the page is open.
import { apiBase } from './server';
import { getToken } from './authToken';
import { tripApi } from './trip';
import { AutoFairNative } from './autofairNative';
import { isNative } from './native';
import { useRideStore, useFareStore } from '@/store';
import { calculateFare } from './fare';

let webWatch: number | null = null;
let webTimer: number | null = null;
let webBuffer: Array<{ lat: number; lng: number; t: number }> = [];

export async function startRide(opts: { plate?: string; startedBy?: 'manual' | 'plate' | 'detected' | 'sos' } = {}) {
  const trip = await tripApi.start(opts);
  const { gestures, setTrip } = useRideStore.getState();
  setTrip({ id: trip._id, shareUrl: trip.shareUrl, plate: trip.plate, startedAt: trip.createdAt });

  if (isNative()) {
    await AutoFairNative.startRide({ tripId: trip._id, apiBase: apiBase(), token: getToken(), gestures });
  } else if ('geolocation' in navigator && webWatch === null) {
    webWatch = navigator.geolocation.watchPosition(
      (p) => { if (p.coords.accuracy <= 50) webBuffer.push({ lat: p.coords.latitude, lng: p.coords.longitude, t: p.timestamp }); },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5_000 }
    );
    webTimer = window.setInterval(() => {
      if (!webBuffer.length) return;
      const batch = webBuffer;
      webBuffer = [];
      tripApi.points(trip._id, batch).catch(() => { webBuffer = batch.concat(webBuffer); });
    }, 30_000);
  }
  return trip;
}

/**
 * Ends the ride. If the passenger never estimated a route, the distance the GPS tracked
 * becomes the estimate, so the meter can still be checked without typing anything.
 */
export async function endRide() {
  const { trip, setTrip } = useRideStore.getState();
  let distanceKm = 0;
  if (isNative()) distanceKm = (await AutoFairNative.stopRide().catch(() => ({ distanceKm: 0 }))).distanceKm;
  const fare = useFareStore.getState();
  if (!fare.estimatedFare && distanceKm >= 0.3 && trip) {
    const input = { distance: Math.round(distanceKm * 100) / 100, departureTime: new Date(trip.startedAt) };
    const result = calculateFare(input);
    fare.setFareInput(input);
    fare.setEstimate(result.totalFare, result.breakdown);
    fare.setRoute('', '', input.distance);
  }
  if (webWatch !== null) navigator.geolocation.clearWatch(webWatch);
  if (webTimer !== null) window.clearInterval(webTimer);
  webWatch = webTimer = null;
  webBuffer = [];
  if (trip) await tripApi.end(trip.id).catch(() => {});
  setTrip(null);
}

/** At startup: forget a saved ride the tracker is no longer running (e.g. it stopped after idling). */
export async function syncRide() {
  const { trip, setTrip } = useRideStore.getState();
  if (!trip || !isNative()) return;
  const state = await AutoFairNative.rideState().catch(() => null);
  if (state && !state.active) {
    await tripApi.end(trip.id).catch(() => {});
    setTrip(null);
  }
}
