// Shortest road route between two points, found with the A* search algorithm on Mumbai's road network
// (built once by scripts/build-road-graph.js). Fares are charged by distance, so the route minimises
// kilometres, not travel time.
//
// How A* works here:
// - Every junction or bend on a road is a node; every piece of road between two nodes is an edge
//   with its length in metres. One-way streets only have an edge in their allowed direction.
// - We grow the search outwards from the pickup, always continuing from the node with the lowest
//   "distance driven so far + straight-line distance still left to the drop".
// - The straight line is never longer than the real road, so the first time we reach the drop
//   we have the shortest possible road route (that is what makes A* exact, like Dijkstra,
//   but it looks at far fewer roads because it heads towards the drop).
const fs = require('fs');
const path = require('path');

// ROAD_GRAPH_FILE can point elsewhere (tests set it to a missing file to use OSRM only)
const GRAPH_FILE = process.env.ROAD_GRAPH_FILE || path.join(__dirname, '..', 'data', 'road-graph.json');
const MAX_SNAP_METRES = 1000; // a pin further than this from any road is not on our map (a lake or park centre can be ~1 km in)
const CELL = 0.002; // grid cell for finding the nearest road point (~220 m)
const REACH = Math.ceil(MAX_SNAP_METRES / 200); // cells to look in each direction (a cell is at least ~200 m wide here)

const toRad = (d) => (d * Math.PI) / 180;
const metres = (lat1, lon1, lat2, lon2) => {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
};

// Smallest-first queue of node indices, ordered by their A* score
class MinHeap {
  constructor() { this.items = []; this.scores = []; }
  get size() { return this.items.length; }
  push(item, score) {
    const { items, scores } = this;
    let i = items.length;
    items.push(item); scores.push(score);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (scores[parent] <= score) break;
      items[i] = items[parent]; scores[i] = scores[parent];
      i = parent;
    }
    items[i] = item; scores[i] = score;
  }
  pop() {
    const { items, scores } = this;
    const top = items[0];
    const lastItem = items.pop(); const lastScore = scores.pop();
    if (items.length > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1; const r = l + 1;
        let c = i; let cScore = lastScore;
        if (l < items.length && scores[l] < cScore) { c = l; cScore = scores[l]; }
        if (r < items.length && scores[r] < cScore) { c = r; cScore = scores[r]; }
        if (c === i) break;
        items[i] = items[c]; scores[i] = scores[c];
        i = c;
      }
      items[i] = lastItem; scores[i] = lastScore;
    }
    return top;
  }
}

/** Builds the searchable graph from { bbox, nodes: [[lat, lon]], edges: [[from, to, metres]] }. */
const createGraph = ({ bbox, nodes, edges }) => {
  const n = nodes.length;
  const lat = new Float64Array(n);
  const lon = new Float64Array(n);
  nodes.forEach(([a, b], i) => { lat[i] = a; lon[i] = b; });

  // Edges grouped by starting node ("compressed adjacency"): the roads leaving node i are
  // targets[start[i] .. start[i+1]-1], with lengths in the same positions of `lengths`
  const start = new Int32Array(n + 1);
  for (const [from] of edges) start[from + 1]++;
  for (let i = 0; i < n; i++) start[i + 1] += start[i];
  const targets = new Int32Array(edges.length);
  const lengths = new Float32Array(edges.length);
  const fill = start.slice(0, n);
  for (const [from, to, len] of edges) {
    targets[fill[from]] = to;
    lengths[fill[from]] = len;
    fill[from]++;
  }

  // Grid of nodes by area, to find the road point nearest to a pin quickly.
  // Every node on a road is included (also the far end of a one-way street, which only has
  // a road arriving): if a route cannot start or end at one, the next nearest is tried.
  const onRoad = new Uint8Array(n);
  for (const [from, to] of edges) { onRoad[from] = 1; onRoad[to] = 1; }
  const grid = new Map();
  const key = (la, lo) => `${Math.floor(la / CELL)},${Math.floor(lo / CELL)}`;
  for (let i = 0; i < n; i++) {
    if (!onRoad[i]) continue;
    const k = key(lat[i], lon[i]);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  }

  const covers = (p) => p.lat >= bbox.south && p.lat <= bbox.north && p.lon >= bbox.west && p.lon <= bbox.east;

  // The few road points nearest to p (closest first), within MAX_SNAP_METRES
  const nearest = (p, count = 4) => {
    const r0 = Math.floor(p.lat / CELL);
    const c0 = Math.floor(p.lon / CELL);
    const found = [];
    for (let dr = -REACH; dr <= REACH; dr++) {
      for (let dc = -REACH; dc <= REACH; dc++) {
        for (const i of grid.get(`${r0 + dr},${c0 + dc}`) || []) {
          const d = metres(p.lat, p.lon, lat[i], lon[i]);
          if (d <= MAX_SNAP_METRES) found.push([d, i]);
        }
      }
    }
    return found.sort((a, b) => a[0] - b[0]).slice(0, count).map(([, i]) => i);
  };

  // A* from node s to node t. Returns { metres, path: [node indices] } or null if t cannot be reached.
  const aStar = (s, t) => {
    const best = new Float64Array(n).fill(Infinity); // shortest distance found so far to each node
    const cameFrom = new Int32Array(n).fill(-1);
    const done = new Uint8Array(n);
    const open = new MinHeap();
    best[s] = 0;
    open.push(s, metres(lat[s], lon[s], lat[t], lon[t]));
    while (open.size > 0) {
      const u = open.pop();
      if (u === t) {
        const route = [t];
        for (let v = t; v !== s;) { v = cameFrom[v]; route.push(v); }
        return { metres: best[t], path: route.reverse() };
      }
      if (done[u]) continue;
      done[u] = 1;
      for (let e = start[u]; e < start[u + 1]; e++) {
        const v = targets[e];
        const g = best[u] + lengths[e];
        if (g < best[v]) {
          best[v] = g;
          cameFrom[v] = u;
          open.push(v, g + metres(lat[v], lon[v], lat[t], lon[t]));
        }
      }
    }
    return null;
  };

  /**
   * Shortest road route from `from` to `to` ({ lat, lon }), or null when either point is outside
   * the map or not near a road. The nearest road points are tried in turn, in case the closest
   * one is on a small piece of road cut off from the rest (a gated lane, say).
   */
  const shortestRoute = (from, to) => {
    if (!covers(from) || !covers(to)) return null;
    const starts = nearest(from);
    const ends = nearest(to);
    for (const s of starts) {
      for (const t of ends) {
        const found = aStar(s, t);
        if (found) {
          return {
            distanceKm: found.metres / 1000,
            coordinates: found.path.map((i) => [lat[i], lon[i]]),
          };
        }
      }
    }
    return null;
  };

  return { shortestRoute, size: { nodes: n, edges: edges.length } };
};

// Loaded once, the first time a route is asked for. null when the graph file has not been built.
let graph;
const getGraph = () => {
  if (graph !== undefined) return graph;
  try {
    const data = JSON.parse(fs.readFileSync(GRAPH_FILE, 'utf8'));
    graph = createGraph(data);
    console.log(`Road graph loaded: ${graph.size.nodes} points, ${graph.size.edges} road segments`);
  } catch {
    console.warn('No road graph (run `node scripts/build-road-graph.js`); routes use OSRM instead.');
    graph = null;
  }
  return graph;
};

module.exports = { createGraph, getGraph };
