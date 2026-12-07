// The standalone demo app's own little database (localStorage), so a demo on any phone behaves like the
// real thing without a laptop: complaints you file show up in Activity, your ratings show up on the plate,
// refusals count against the plate. Only used in demo mode (lib/demoData.ts).
const KEY = 'autofair-local-db';

interface Db {
  complaints: any[];
  reviews: Array<{ plate: string; stars: number; tags: string[]; comment?: string; date: string }>;
  rides: any[];
}

export const db = (): Db => {
  try { return { complaints: [], reviews: [], rides: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return { complaints: [], reviews: [], rides: [] }; }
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
