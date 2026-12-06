const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createGraph } = require('../utils/roadGraph');
const { haversineKm } = require('../controllers/geoController');

const bbox = { south: 18.9, west: 72.7, north: 19.2, east: 72.95 };
const km = (a, b) => haversineKm({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] });
const at = ([lat, lon]) => ({ lat, lon });

// A square of roads A-B-C-D with a diagonal A-E-C through the middle (E is the centre point)
const A = [19.0, 72.8];
const B = [19.0, 72.81];
const C = [19.01, 72.81];
const D = [19.01, 72.8];
const E = [19.005, 72.805];
const nodes = [A, B, C, D, E];
const road = (i, j, oneWay = false) => {
  const len = km(nodes[i], nodes[j]) * 1000;
  return oneWay ? [[i, j, len]] : [[i, j, len], [j, i, len]];
};
const square = [...road(0, 1), ...road(1, 2), ...road(0, 3), ...road(3, 2)];

test('A* takes the shortest road (the diagonal, not around the square)', () => {
  const g = createGraph({ bbox, nodes, edges: [...square, ...road(0, 4), ...road(4, 2)] });
  const r = g.shortestRoute(at(A), at(C));
  assert.deepEqual(r.coordinates, [A, E, C]);
  assert.ok(Math.abs(r.distanceKm - (km(A, E) + km(E, C))) < 0.001);
});

test('A* never drives the wrong way down a one-way street', () => {
  // The diagonal only runs C → E → A
  const g = createGraph({ bbox, nodes, edges: [...square, ...road(4, 0, true), ...road(2, 4, true)] });
  const there = g.shortestRoute(at(A), at(C));
  assert.notDeepEqual(there.coordinates, [A, E, C]); // must go round the square
  assert.equal(there.coordinates.length, 3);
  const back = g.shortestRoute(at(C), at(A));
  assert.deepEqual(back.coordinates, [C, E, A]); // allowed direction uses the diagonal
});

test('no route outside the map or far from any road', () => {
  const g = createGraph({ bbox, nodes, edges: square });
  assert.equal(g.shortestRoute({ lat: 18.5, lon: 73.8 }, at(C)), null); // Pune: outside the box
  assert.equal(g.shortestRoute({ lat: 19.1, lon: 72.9 }, at(C)), null); // inside, but km from a road
});

test('a pin closest to a cut-off lane still gets a route from the next nearest road', () => {
  // F-G: a short lane not connected to anything, right next to A
  const F = [19.0001, 72.8001];
  const G = [19.0002, 72.8002];
  const all = [...nodes, F, G];
  const lane = [[5, 6, km(F, G) * 1000], [6, 5, km(F, G) * 1000]];
  const g = createGraph({ bbox, nodes: all, edges: [...square, ...lane] });
  const r = g.shortestRoute({ lat: 19.00008, lon: 72.80008 }, at(C));
  assert.ok(r, 'expected a route');
  assert.deepEqual(r.coordinates[0], A);
});

// Plain Dijkstra (checks every road), to compare A* against on random maps
const dijkstra = (n, edges, s, t) => {
  const dist = new Array(n).fill(Infinity);
  const done = new Array(n).fill(false);
  dist[s] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && (u === -1 || dist[i] < dist[u])) u = i;
    if (u === -1 || dist[u] === Infinity) return Infinity;
    if (u === t) return dist[t];
    done[u] = true;
    for (const [a, b, len] of edges) if (a === u && dist[u] + len < dist[b]) dist[b] = dist[u] + len;
  }
};

test('A* finds the same shortest distance as Dijkstra on random road maps', () => {
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  for (let trial = 0; trial < 40; trial++) {
    // 8 × 8 grid of junctions ~150 m apart, random roads, some one-way, some a bit winding (longer)
    const pts = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) pts.push([19.0 + r * 0.0014, 72.8 + c * 0.0014]);
    const edges = [];
    pts.forEach((p, i) => {
      for (const j of [i + 1, i + 8]) {
        if (j >= pts.length || (j === i + 1 && (i + 1) % 8 === 0) || rand() < 0.25) continue;
        const len = km(p, pts[j]) * 1000 * (1 + rand() * 0.5);
        if (rand() < 0.8) edges.push([i, j, len]);
        if (rand() < 0.8) edges.push([j, i, len]);
      }
    });
    const g = createGraph({ bbox, nodes: pts, edges });
    const s = Math.floor(rand() * 64);
    const t = Math.floor(rand() * 64);
    const expected = dijkstra(64, edges, s, t);
    const r = g.shortestRoute(at(pts[s]), at(pts[t]));
    if (expected === Infinity) continue; // unreachable: another nearby pair may be used instead
    assert.ok(r, `trial ${trial}: expected a route`);
    assert.deepEqual(r.coordinates[0], pts[s]);
    assert.deepEqual(r.coordinates.at(-1), pts[t]);
    assert.ok(Math.abs(r.distanceKm * 1000 - expected) < 0.5, `trial ${trial}: A* ${r.distanceKm * 1000} m vs Dijkstra ${expected} m`);
  }
});
