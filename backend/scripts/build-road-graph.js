// One-time setup: downloads Mumbai's road network from OpenStreetMap (Overpass API) and saves it as
// a compact graph in data/road-graph.json, which utils/roadGraph.js loads to find shortest routes with A*.
// Usage: node scripts/build-road-graph.js   (takes a minute or two; re-run to refresh the map data)
// Road data © OpenStreetMap contributors, ODbL.
const fs = require('fs');
const path = require('path');

// Greater Mumbai (island city + suburbs). Trips outside this box use the OSRM routing service instead.
const BBOX = { south: 18.89, west: 72.77, north: 19.3, east: 72.99 };

// Road types an auto-rickshaw can drive on. Motorways are left out: in Mumbai those are the sea links,
// freeways and expressways, where autos are not allowed.
const ROAD_TYPES = [
  'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link',
  'tertiary', 'tertiary_link', 'unclassified', 'residential', 'living_street', 'service',
];

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

const query = `[out:json][timeout:300][maxsize:1073741824];
way["highway"~"^(${ROAD_TYPES.join('|')})$"](${BBOX.south},${BBOX.west},${BBOX.north},${BBOX.east});
out body qt;
>;
out skel qt;`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The public servers are often busy: try each mirror, waiting longer after every failed round
const download = async () => {
  for (let round = 0; round < 4; round++) {
    for (const url of MIRRORS) {
      try {
        console.log(`Downloading road network from ${new URL(url).host} …`);
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'User-Agent': 'AutoFair/1.0 (fare-transparency app)', 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
          signal: AbortSignal.timeout(6 * 60 * 1000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        console.warn(`  failed: ${err.message}`);
      }
    }
    const wait = 15000 * 2 ** round;
    console.log(`All servers busy; retrying in ${wait / 1000} s`);
    await sleep(wait);
  }
  throw new Error('Could not download the road network. Try again later.');
};

// Ways the auto may not use (closed to vehicles or private)
const closed = (t) =>
  ['no', 'private'].includes(t.access) || ['no', 'private'].includes(t.motor_vehicle) || t.vehicle === 'no';

// 1 = one-way in drawing order, -1 = one-way against it, 0 = both directions
const onewayOf = (t) => {
  if (['yes', 'true', '1'].includes(t.oneway)) return 1;
  if (t.oneway === '-1') return -1;
  if (t.oneway === 'no') return 0;
  return t.junction === 'roundabout' ? 1 : 0;
};

const metres = (a, b) => {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
};

(async () => {
  const started = Date.now();
  const { elements } = await download();

  const coords = new Map(); // OSM node id → [lat, lon]
  for (const e of elements) if (e.type === 'node') coords.set(e.id, [e.lat, e.lon]);

  // Give every node on a usable road a small index, and record each road segment as an edge
  const index = new Map(); // OSM node id → our index
  const nodes = []; // [lat, lon] by index
  const edges = []; // [from, to, metres]
  const idx = (id) => {
    if (!index.has(id)) {
      index.set(id, nodes.length);
      const [lat, lon] = coords.get(id);
      nodes.push([+lat.toFixed(6), +lon.toFixed(6)]);
    }
    return index.get(id);
  };

  for (const w of elements) {
    if (w.type !== 'way' || closed(w.tags || {})) continue;
    const dir = onewayOf(w.tags || {});
    for (let i = 1; i < w.nodes.length; i++) {
      if (!coords.has(w.nodes[i - 1]) || !coords.has(w.nodes[i])) continue;
      const a = idx(w.nodes[i - 1]);
      const b = idx(w.nodes[i]);
      const len = Math.round(metres(nodes[a], nodes[b]) * 10) / 10;
      if (dir >= 0) edges.push([a, b, len]);
      if (dir <= 0) edges.push([b, a, len]);
    }
  }

  const out = path.join(__dirname, '..', 'data', 'road-graph.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({
    bbox: BBOX,
    builtAt: new Date().toISOString(),
    attribution: '© OpenStreetMap contributors, ODbL',
    nodes,
    edges,
  }));
  const mb = (fs.statSync(out).size / 1e6).toFixed(1);
  console.log(`Saved ${nodes.length} junctions/points and ${edges.length} road segments (${mb} MB) in ${Math.round((Date.now() - started) / 1000)} s`);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
