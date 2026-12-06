// Place search, reverse geocoding and road distance for the fare estimator.
// These used to be Next.js route handlers; they live here so the static mobile build can use them too.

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

// GET /api/geo/search?q=bandra  →  [{ display_name, lat, lon }]
const searchPlaces = async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.status(400).json({ success: false, message: 'Search text is required.', code: 'VALIDATION_ERROR' });
  }
  try {
    const url = `${PHOTON_URL}/api/?q=${encodeURIComponent(q)}&limit=8&lat=${MUMBAI.lat}&lon=${MUMBAI.lon}`;
    const results = await cached(`s:${q.toLowerCase()}`, async () => {
      const data = await fetchJson(url);
      return (data.features || []).map((f) => ({
        display_name: placeName(f.properties),
        lat: String(f.geometry.coordinates[1]),
        lon: String(f.geometry.coordinates[0]),
      }));
    });
    return res.json(results);
  } catch (error) {
    console.error('Place search failed:', error.message);
    return res.status(502).json({ success: false, message: 'Place search is unavailable. Try again.', code: 'UPSTREAM_ERROR' });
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
// → { distanceKm, durationMin, coordinates: [[lat, lon], ...], source: 'osrm' | 'straight_line' }
const getRoute = async (req, res) => {
  const from = { lat: toNumber(req.query.fromLat), lon: toNumber(req.query.fromLon) };
  const to = { lat: toNumber(req.query.toLat), lon: toNumber(req.query.toLon) };
  if ([from.lat, from.lon, to.lat, to.lon].includes(null)) {
    return res.status(400).json({ success: false, message: 'fromLat, fromLon, toLat and toLon are required.', code: 'VALIDATION_ERROR' });
  }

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
    // Routing service down or slow: fall back to an approximate road distance so the estimate still works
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

module.exports = { searchPlaces, reverseGeocode, getRoute, haversineKm };
