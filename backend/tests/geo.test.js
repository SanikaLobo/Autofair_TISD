const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { api } = require('./helpers');
const { haversineKm } = require('../controllers/geoController');

const realFetch = global.fetch;
afterEach(() => { global.fetch = realFetch; });

const fakeFetch = (body, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => body });

test('route uses OSRM when it answers', async () => {
  global.fetch = fakeFetch({
    routes: [{ distance: 5200, duration: 900, geometry: { coordinates: [[72.84, 19.05], [72.85, 19.11]] } }],
  });
  const res = await api().get('/api/geo/route').query({ fromLat: 19.05, fromLon: 72.84, toLat: 19.11, toLon: 72.85 });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.source, 'osrm');
  assert.equal(res.body.data.distanceKm, 5.2);
  assert.deepEqual(res.body.data.coordinates[0], [19.05, 72.84]); // flipped to [lat, lon]
});

test('route falls back to an approximate distance when OSRM fails', async () => {
  global.fetch = async () => { throw new Error('timeout'); };
  const q = { fromLat: 19.0544, fromLon: 72.8406, toLat: 19.1136, toLon: 72.8697 };
  const res = await api().get('/api/geo/route').query(q);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.source, 'straight_line');
  const expected = haversineKm({ lat: q.fromLat, lon: q.fromLon }, { lat: q.toLat, lon: q.toLon }) * 1.3;
  assert.ok(Math.abs(res.body.data.distanceKm - expected) < 1e-9);
});

test('route and search validate their input', async () => {
  const route = await api().get('/api/geo/route').query({ fromLat: 'x' });
  assert.equal(route.status, 400);
  const search = await api().get('/api/geo/search');
  assert.equal(search.status, 400);
});

test('search maps Photon results to { name, address, display_name, lat, lon }', async () => {
  global.fetch = fakeFetch({
    features: [{ properties: { name: 'Bandra', street: 'Station Rd', city: 'Mumbai' }, geometry: { coordinates: [72.84, 19.05] } }],
  });
  const res = await api().get('/api/geo/search').query({ q: 'bandra-test' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body[0], {
    name: 'Bandra', address: 'Station Rd, Mumbai', display_name: 'Bandra, Station Rd, Mumbai', lat: '19.05', lon: '72.84',
  });
});

test('search ranks places near the passenger when lat/lon are given', async () => {
  let asked;
  global.fetch = async (url) => { asked = url; return { ok: true, status: 200, json: async () => ({ features: [] }) }; };
  await api().get('/api/geo/search').query({ q: 'station-near-test', lat: 19.2, lon: 72.85 });
  assert.match(asked, /lat=19\.2&lon=72\.85/);
  await api().get('/api/geo/search').query({ q: 'station-mumbai-test' });
  assert.match(asked, /lat=19\.076&lon=72\.8777/); // no position: Mumbai centre
});

test('nearby lists named places once each, without platforms and footpaths', async () => {
  const f = (name, osm_value) => ({ properties: { name, osm_value, district: 'H/W Ward' }, geometry: { coordinates: [72.84, 19.05] } });
  global.fetch = fakeFetch({
    features: [
      f('Bandra Station', 'railway'), f('Platform 2,3', 'platform'), f('Bandra', 'stop'),
      f('Bandra Station', 'station'), f('Bandra Skywalk', 'footway'), f('Hill Road', 'tertiary'),
      { properties: { osm_value: 'residential' }, geometry: { coordinates: [72.84, 19.05] } }, // no name
    ],
  });
  const res = await api().get('/api/geo/nearby').query({ lat: 19.0551, lon: 72.8406 });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.map((p) => p.name), ['Bandra Station', 'Hill Road']);
});

test('nearby returns an empty list when the place service is down', async () => {
  global.fetch = async () => { throw new Error('down'); };
  const res = await api().get('/api/geo/nearby').query({ lat: 19.5, lon: 72.5 });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
  assert.equal((await api().get('/api/geo/nearby').query({ lat: 'x' })).status, 400);
});

test('reverse geocode never fails the page: falls back to "Current Location"', async () => {
  global.fetch = async () => { throw new Error('down'); };
  const res = await api().get('/api/geo/reverse').query({ lat: 1.2345, lon: 2.3456 });
  assert.equal(res.status, 200);
  assert.equal(res.body.display_name, 'Current Location');
});

test('haversine: 1° of latitude is about 111 km', () => {
  assert.ok(Math.abs(haversineKm({ lat: 0, lon: 0 }, { lat: 1, lon: 0 }) - 111.19) < 0.1);
});
