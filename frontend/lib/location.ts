// Device location for the fare screen: shows a position instantly and then sharpens it,
// and remembers the places a passenger picked recently.
import type { Place } from './api';
import { Geolocation } from '@capacitor/geolocation';
import { Capacitor } from '@capacitor/core';

// On the phone, location comes from Android's own location service (fast last-known fix, proper permission
// prompt). On the web, from the browser. Both behave like navigator.geolocation.
type Ok = (p: GeolocationPosition) => void;
type Fail = (e: { code: number }) => void;
const nativeWatches = new Map<number, Promise<string>>();
let nextWatch = 1;
const failWith = (fail: Fail) => (e: any) => fail({ code: /denied|permission/i.test(String(e?.message)) ? 1 : 2 });
const geo = {
  available: () => Capacitor.isNativePlatform() || (typeof navigator !== 'undefined' && 'geolocation' in navigator),
  getCurrentPosition(ok: Ok, fail: Fail, opts: PositionOptions) {
    if (!Capacitor.isNativePlatform()) return navigator.geolocation.getCurrentPosition(ok, fail, opts);
    Geolocation.getCurrentPosition(opts).then((p) => ok(p as unknown as GeolocationPosition), failWith(fail));
  },
  watchPosition(ok: Ok, fail: Fail, opts: PositionOptions): number {
    if (!Capacitor.isNativePlatform()) return navigator.geolocation.watchPosition(ok, fail, opts);
    const id = nextWatch++;
    nativeWatches.set(id, Geolocation.watchPosition(opts, (p, err) => (p ? ok(p as unknown as GeolocationPosition) : err && failWith(fail)(err))));
    return id;
  },
  clearWatch(id: number) {
    if (!Capacitor.isNativePlatform()) return navigator.geolocation.clearWatch(id);
    nativeWatches.get(id)?.then((cb) => Geolocation.clearWatch({ id: cb }));
    nativeWatches.delete(id);
  },
};

export type LatLon = [number, number];
export interface Fix { position: LatLon; accuracy: number }

const LAST_KEY = 'autofair-last-position';
const RECENT_KEY = 'autofair-recent-places';
const LAST_MAX_AGE_MS = 30 * 60 * 1000; // a saved position older than this is not shown as "you are here"

/** Position saved from the previous fix, so the map can show it before GPS answers. */
export const lastKnownFix = (): Fix | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    if (saved && Date.now() - saved.at < LAST_MAX_AGE_MS) return { position: saved.position, accuracy: saved.accuracy };
  } catch {}
  return null;
};

const save = (fix: Fix) => localStorage.setItem(LAST_KEY, JSON.stringify({ ...fix, at: Date.now() }));

/**
 * Finds the device's position in two steps and calls onFix for each improvement:
 * 1. a quick fix (the phone's last known position or network location, usually milliseconds),
 * 2. GPS, which can take a few seconds, until it is accurate to ~25 m or 20 s have passed.
 * onError gets the GeolocationPositionError code (1 = permission denied).
 * Returns a function that stops listening.
 */
export const locate = (onFix: (fix: Fix) => void, onError?: (code: number) => void) => {
  if (!geo.available()) {
    onError?.(2);
    return () => {};
  }
  let best = Infinity;
  let stopped = false;
  const accept = (pos: GeolocationPosition) => {
    if (stopped || pos.coords.accuracy >= best) return; // only report better fixes
    best = pos.coords.accuracy;
    const fix: Fix = { position: [pos.coords.latitude, pos.coords.longitude], accuracy: pos.coords.accuracy };
    save(fix);
    onFix(fix);
    if (best <= 25) stop();
  };
  const fail = (err: { code: number }) => {
    if (best === Infinity) onError?.(err.code); // only an error if we never got any position
  };

  // A position the phone already has (up to 10 min old) comes back in milliseconds; GPS then corrects it
  geo.getCurrentPosition(accept, fail, { enableHighAccuracy: false, maximumAge: 600_000, timeout: 5_000 });
  const watchId = geo.watchPosition(accept, fail, { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 });
  const timer = window.setTimeout(() => stop(), 20_000);

  function stop() {
    stopped = true;
    geo.clearWatch(watchId);
    window.clearTimeout(timer);
  }
  return stop;
};

/** One position within a few seconds (last known or network), or null. For SOS, refusals and reports. */
export const quickFix = (): Promise<Fix | null> =>
  new Promise((resolve) => {
    if (!geo.available()) return resolve(lastKnownFix());
    geo.getCurrentPosition(
      (p) => { const fix: Fix = { position: [p.coords.latitude, p.coords.longitude], accuracy: p.coords.accuracy }; save(fix); resolve(fix); },
      () => resolve(lastKnownFix()),
      { enableHighAccuracy: false, maximumAge: 120_000, timeout: 4_000 }
    );
  });

/** Straight-line distance in km (for "1.2 km away" labels). */
export const distanceKm = (a: LatLon, b: LatLon) => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h)));
};

export const formatDistance = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);

/** Places the passenger picked before, newest first (at most 5). */
export const recentPlaces = (): Place[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
  } catch {
    return [];
  }
};

export const rememberPlace = (place: Place) => {
  const same = (p: Place) => p.lat === place.lat && p.lon === place.lon;
  localStorage.setItem(RECENT_KEY, JSON.stringify([place, ...recentPlaces().filter((p) => !same(p))].slice(0, 5)));
};
