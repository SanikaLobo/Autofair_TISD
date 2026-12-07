// Offline map of Mumbai. Map tiles go into the app's cache (Cache Storage) two ways:
// - every tile you look at is kept, so places you've seen work offline
// - "Download Mumbai map" fetches the whole city at zoom 10–15 (~1,500 tiles, about 25–35 MB)
// Set NEXT_PUBLIC_TILE_URL to a tile server you're allowed to bulk-download from
// (OpenStreetMap's own servers do not allow bulk downloads in a released app).
export const TILE_URL = process.env.NEXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const CACHE = 'autofair-tiles';
const DONE_KEY = 'autofair-offline-map';
const MUMBAI = { north: 19.3, south: 18.89, west: 72.77, east: 73.05 };
const ZOOMS = [10, 11, 12, 13, 14, 15];

export const tileUrl = (z: number, x: number, y: number) =>
  TILE_URL.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)).replace('{s}', 'abc'[(x + y) % 3]);

const tileXY = (lat: number, lng: number, z: number) => {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n)];
};

export const mumbaiTiles = () => {
  const list: string[] = [];
  for (const z of ZOOMS) {
    const [x0, y0] = tileXY(MUMBAI.north, MUMBAI.west, z);
    const [x1, y1] = tileXY(MUMBAI.south, MUMBAI.east, z);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) list.push(tileUrl(z, x, y));
  }
  return list;
};

const cache = () => (typeof caches !== 'undefined' ? caches.open(CACHE) : Promise.reject(new Error('No cache storage')));

/** A tile from the cache, or from the network (then kept for next time). Resolves to an image URL. */
export async function cachedTile(url: string): Promise<string> {
  try {
    const c = await cache();
    let res = await c.match(url);
    if (!res) {
      res = await fetch(url);
      if (res.ok) await c.put(url, res.clone());
    }
    return URL.createObjectURL(await res.blob());
  } catch {
    return url; // no cache available: plain network tile
  }
}

export const offlineMapInfo = () => {
  try { return JSON.parse(localStorage.getItem(DONE_KEY) || 'null') as { at: number; tiles: number; bytes: number } | null; }
  catch { return null; }
};

/** Downloads every Mumbai tile not cached yet, 4 at a time. onProgress(done, total). */
export async function downloadMumbai(onProgress: (done: number, total: number) => void, signal: AbortSignal) {
  const c = await cache();
  const urls = mumbaiTiles();
  let done = 0;
  let bytes = 0;
  const queue = [...urls];
  const worker = async () => {
    while (queue.length && !signal.aborted) {
      const url = queue.shift()!;
      const have = await c.match(url);
      if (have) bytes += Number(have.headers.get('content-length')) || 20_000;
      else {
        const res = await fetch(url, { signal }).catch(() => null);
        if (res?.ok) { bytes += Number(res.headers.get('content-length')) || 20_000; await c.put(url, res); }
      }
      onProgress(++done, urls.length);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (!signal.aborted) localStorage.setItem(DONE_KEY, JSON.stringify({ at: Date.now(), tiles: urls.length, bytes }));
}

export async function deleteOfflineMap() {
  localStorage.removeItem(DONE_KEY);
  if (typeof caches !== 'undefined') await caches.delete(CACHE);
}
