// Place search, nearby places, reverse geocoding and road distance for the fare estimator.
// These used to be Next.js route handlers; they live here so the static mobile build can use them too.
const { getGraph } = require('../utils/roadGraph');

const PHOTON_URL = 'https://photon.komoot.io';
const OSRM_URL = 'https://router.project-osrm.org';
const USER_AGENT = 'AutoFair/1.0 (fare-transparency app)';
const MUMBAI = { lat: 19.076, lon: 72.8777 };
const TIMEOUT_MS = 8000;
const ROAD_FACTOR = 1.3; // straight line → typical Mumbai road distance, used only when routing is down

// Small in-memory cache so repeated searches do not hit the public services again.
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;
const cache = new Map();
const cached = async (key, load) => {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;
  const value = await load();
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { at: Date.now(), value });
  return value;
};

const fetchJson = async (url) => {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Upstream responded ${res.status}`);
  return res.json();
};

const toNumber = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

const placeName = (props) =>
  [props.name, props.street, props.district, props.city, props.state].filter(Boolean).join(', ');

// A Photon result as the app shows it: a short name in bold and the rest of the address below,
// like ride-hailing apps do. display_name keeps the full text.
const toPlace = (f) => {
  const p = f.properties;
  const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ') || p.district || p.city || 'Unnamed place';
  const address = [p.name ? p.street : null, p.district, p.city].filter((x) => x && x !== name).join(', ');
  return {
    name,
    address,
    display_name: placeName(p) || name,
    lat: String(f.geometry.coordinates[1]),
    lon: String(f.geometry.coordinates[0]),
  };
};

// Optional "near me" point from the query string, else Mumbai's centre
const biasPoint = (query) => {
  const lat = toNumber(query.lat);
  const lon = toNumber(query.lon);
  return lat !== null && lon !== null ? { lat, lon } : MUMBAI;
};

// GET /api/geo/search?q=bandra[&lat=..&lon=..]  →  [{ name, address, display_name, lat, lon }]
// With lat/lon, places near the passenger rank higher.
const searchPlaces = async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.status(400).json({ success: false, message: 'Search text is required.', code: 'VALIDATION_ERROR' });
  }
  const near = biasPoint(req.query);
  try {
    const url = `${PHOTON_URL}/api/?q=${encodeURIComponent(q)}&limit=8&lat=${near.lat}&lon=${near.lon}`;
    // Bias point rounded to ~1 km so nearby passengers share cached results
    const key = `s:${q.toLowerCase()}:${near.lat.toFixed(2)},${near.lon.toFixed(2)}`;
    const results = await cached(key, async () => (await fetchJson(url)).features?.map(toPlace) || []);
    return res.json(results);
  } catch (error) {
    console.error('Place search failed:', error.message);
    return res.status(502).json({ success: false, message: 'Place search is unavailable. Try again.', code: 'UPSTREAM_ERROR' });
  }
};

// Kinds of map features that make poor pickup/drop suggestions (platform parts, paths, bare buildings)
const NOT_A_PLACE = new Set(['platform', 'stop', 'stop_position', 'footway', 'path', 'steps', 'yes', 'entrance']);

// GET /api/geo/nearby?lat=..&lon=..  →  up to 6 named places within about 1 km, nearest first
const nearbyPlaces = async (req, res) => {
  const lat = toNumber(req.query.lat);
  const lon = toNumber(req.query.lon);
  if (lat === null || lon === null) {
    return res.status(400).json({ success: false, message: 'lat and lon are required.', code: 'VALIDATION_ERROR' });
  }
  try {
    const key = `n:${lat.toFixed(3)},${lon.toFixed(3)}`;
    const places = await cached(key, async () => {
      const data = await fetchJson(`${PHOTON_URL}/reverse?lat=${lat}&lon=${lon}&radius=1&limit=40`);
      const seen = new Set();
      return (data.features || [])
        .filter((f) => f.properties.name && !NOT_A_PLACE.has(f.properties.osm_value))
        .map(toPlace)
        .filter((p) => {
          const k = p.name.toLowerCase();
          if (seen.has(k)) return false; // the same station appears several times
          seen.add(k);
          return true;
        })
        .slice(0, 6);
    });
    return res.json(places);
  } catch (error) {
    console.error('Nearby places failed:', error.message);
    return res.json([]); // suggestions are optional: the passenger can still search
  }
};

// GET /api/geo/reverse?lat=..&lon=..  →  { display_name }
const reverseGeocode = async (req, res) => {
  const lat = toNumber(req.query.lat);
  const lon = toNumber(req.query.lon);
  if (lat === null || lon === null) {
    return res.status(400).json({ success: false, message: 'lat and lon are required.', code: 'VALIDATION_ERROR' });
  }
  try {
    const key = `r:${lat.toFixed(4)},${lon.toFixed(4)}`;
    const displayName = await cached(key, async () => {
      const data = await fetchJson(`${PHOTON_URL}/reverse?lat=${lat}&lon=${lon}`);
      const props = data.features?.[0]?.properties;
      return props ? placeName(props) : 'Current Location';
    });
    return res.json({ display_name: displayName || 'Current Location' });
  } catch (error) {
    console.error('Reverse geocode failed:', error.message);
    return res.json({ display_name: 'Current Location' });
  }
};

const haversineKm = (a, b) => {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h)));
};

// GET /api/geo/route?fromLat=..&fromLon=..&toLat=..&toLon=..
// → { distanceKm, durationMin, coordinates: [[lat, lon], ...], source: 'astar' | 'osrm' | 'straight_line' }
const getRoute = async (req, res) => {
  const from = { lat: toNumber(req.query.fromLat), lon: toNumber(req.query.fromLon) };
  const to = { lat: toNumber(req.query.toLat), lon: toNumber(req.query.toLon) };
  if ([from.lat, from.lon, to.lat, to.lon].includes(null)) {
    return res.status(400).json({ success: false, message: 'fromLat, fromLon, toLat and toLon are required.', code: 'VALIDATION_ERROR' });
  }

  // 1. Our own shortest-distance route: A* on the Mumbai road graph (utils/roadGraph.js)
  const graph = getGraph();
  const shortest = graph && graph.shortestRoute(from, to);
  if (shortest) {
    return res.json({
      success: true,
      data: { distanceKm: shortest.distanceKm, durationMin: null, coordinates: shortest.coordinates, source: 'astar' },
    });
  }

  // 2. Outside our map (or no graph built): the OSRM routing service
  try {
    const url = `${OSRM_URL}/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`;
    const data = await fetchJson(url);
    const route = data.routes?.[0];
    if (!route) throw new Error('No route found');
    return res.json({
      success: true,
      data: {
        distanceKm: route.distance / 1000,
        durationMin: route.duration / 60,
        coordinates: route.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
        source: 'osrm',
      },
    });
  } catch (error) {
    // 3. Routing service down or slow: an approximate road distance, so the estimate still works
    console.warn('Routing failed, using straight-line estimate:', error.message);
    return res.json({
      success: true,
      data: {
        distanceKm: haversineKm(from, to) * ROAD_FACTOR,
        durationMin: null,
        coordinates: [[from.lat, from.lon], [to.lat, to.lon]],
        source: 'straight_line',
      },
    });
  }
};

module.exports = { searchPlaces, nearbyPlaces, reverseGeocode, getRoute, haversineKm };
