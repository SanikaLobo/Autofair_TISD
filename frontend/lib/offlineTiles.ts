// The map: OpenFreeMap's light "positron" vector style (free, no key) drawn by MapLibre.
// Every map file (style, tiles, fonts, icons) goes through the app's cache, so:
// - places you've already looked at work offline
// - "Download Mumbai map" saves the whole city (zoom 0–14 vector tiles, about 15–25 MB) once
import type { StyleSpecification } from 'maplibre-gl';

export const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE || 'https://tiles.openfreemap.org/styles/positron';
const CACHE = 'autofair-map';
const DONE_KEY = 'autofair-offline-map';
const MUMBAI = { north: 19.3, south: 18.89, west: 72.77, east: 73.05 };

const openCache = () => (typeof caches !== 'undefined' ? caches.open(CACHE) : null);

/** Cache first, then network (and keep it). */
export async function cachedFetch(url: string, signal?: AbortSignal): Promise<Response> {
  const c = await openCache()?.catch(() => null);
  const hit = c && (await c.match(url));
  if (hit) return hit;
  const res = await fetch(url, { signal });
  if (res.ok && c) await c.put(url, res.clone()).catch(() => {});
  return res;
}

const toCached = (u: string) => u.replace(/^https:\/\//, 'cached://');
export const fromCached = (u: string) => u.replace(/^cached:\/\//, 'https://');

let tileTemplate = '';

/** The style with every URL pointing through the cache (cached:// is handled in components/map/AutoMap.tsx). */
export async function loadStyle(): Promise<StyleSpecification> {
  const style = await (await cachedFetch(STYLE_URL)).json();
  for (const src of Object.values<any>(style.sources)) {
    if (src.type === 'vector' && src.url) {
      const tj = await (await cachedFetch(src.url)).json();
      tileTemplate = tj.tiles[0];
      delete src.url;
      Object.assign(src, { tiles: tj.tiles.map(toCached), minzoom: tj.minzoom ?? 0, maxzoom: tj.maxzoom ?? 14, attribution: tj.attribution });
    }
  }
  if (style.glyphs) style.glyphs = toCached(style.glyphs);
  if (typeof style.sprite === 'string') style.sprite = toCached(style.sprite);
  return style;
}

const tileXY = (lat: number, lng: number, z: number) => {
  const n = 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [Math.floor(((lng + 180) / 360) * n), Math.floor(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n)];
};

export const offlineMapInfo = () => {
  try { return JSON.parse(localStorage.getItem(DONE_KEY) || 'null') as { at: number; tiles: number; bytes: number } | null; }
  catch { return null; }
};

/** Saves every Mumbai tile at zoom 0–14 (MapLibre draws closer zooms from zoom 14). onProgress(done, total). */
export async function downloadMumbai(onProgress: (done: number, total: number) => void, signal: AbortSignal) {
  if (!tileTemplate) await loadStyle();
  const urls: string[] = [];
  for (let z = 0; z <= 14; z++) {
    const [x0, y0] = tileXY(MUMBAI.north, MUMBAI.west, z);
    const [x1, y1] = tileXY(MUMBAI.south, MUMBAI.east, z);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      urls.push(tileTemplate.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)));
    }
  }
  let done = 0;
  let bytes = 0;
  const queue = [...urls];
  const worker = async () => {
    while (queue.length && !signal.aborted) {
      const res = await cachedFetch(queue.shift()!, signal).catch(() => null);
      if (res) bytes += Number(res.headers.get('content-length')) || 30_000;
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
