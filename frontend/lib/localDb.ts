// The standalone demo app's own little database (localStorage), so a demo on any phone behaves like the
// real thing without a laptop: complaints you file show up in Activity, your ratings show up on the plate,
// refusals count against the plate. Only used in demo mode (lib/demoData.ts).
const KEY = 'autofair-local-db';

interface Db {
  complaints: any[];
  reviews: Array<{ plate: string; stars: number; tags: string[]; comment?: string; date: string }>;
  rides: any[];
}

// A first-time demo phone starts with a few past fare checks, so Activity and Home aren't empty
const day = 864e5;
const starter = (): Db => ({
  complaints: [],
  reviews: [],
  rides: [
    { _id: 's1', route: { pickup: 'Bandra station (W)', dropoff: 'Linking Road' }, totalFare: 41, expectedFare: 40, verdict: 'fair', plate: 'MH01EF9012', createdAt: new Date(Date.now() - day * 1.2).toISOString() },
    { _id: 's2', route: { pickup: 'Andheri station (E)', dropoff: 'Powai, Hiranandani' }, totalFare: 178, expectedFare: 128, verdict: 'suspicious', plate: 'MH03CD5678', createdAt: new Date(Date.now() - day * 3.6).toISOString() },
    { _id: 's3', route: { pickup: 'Dadar TT circle', dropoff: 'Sion circle' }, totalFare: 63, expectedFare: 61, verdict: 'fair', plate: 'MH02AB1234', createdAt: new Date(Date.now() - day * 6.1).toISOString() },
  ],
});

export const db = (): Db => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { complaints: [], reviews: [], rides: [], ...JSON.parse(raw) } : starter();
  } catch { return starter(); }
};
export const save = (d: Db) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} };
export const id = () => Math.random().toString(36).slice(2, 10);
export const plateKey = (p?: string) => String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** A finished fare check, for Activity (demo mode). */
export const logRide = (ride: { pickup?: string; dropoff?: string; totalFare: number; expectedFare?: number; verdict: string; plate?: string }) => {
  const d = db();
  d.rides.unshift({ _id: id(), route: { pickup: ride.pickup, dropoff: ride.dropoff }, totalFare: ride.totalFare, expectedFare: ride.expectedFare, verdict: ride.verdict, plate: ride.plate, createdAt: new Date().toISOString() });
  d.rides = d.rides.slice(0, 50);
  save(d);
};
