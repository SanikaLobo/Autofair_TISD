const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, api, registerUser } = require('./helpers');

before(startDb);
after(stopDb);

test('a ride can be shared, followed publicly and ended', async () => {
  const { token } = await registerUser();
  const auth = { Authorization: `Bearer ${token}` };

  const start = await api().post('/api/trips').set(auth).send({ plate: 'MH 02 AB 1234', startedBy: 'plate' }).expect(201);
  const trip = start.body.data.trip;
  const again = await api().post('/api/trips').set(auth).send({ sos: true }).expect(201);
  assert.equal(again.body.data.trip._id, trip._id); // one running ride at a time
  assert.equal(again.body.data.trip.sos, true);

  const now = Date.now();
  const pts = await api().post(`/api/trips/${trip._id}/points`).set(auth)
    .send({ points: [{ lat: 19.05, lng: 72.83, t: now }, { lat: 19.06, lng: 72.83, t: now + 10000 }] }).expect(200);
  assert.ok(pts.body.data.distanceKm > 1 && pts.body.data.distanceKm < 1.2);

  const tokenPart = trip.shareUrl.split('/t/')[1];
  const page = await api().get(`/t/${tokenPart}`).expect(200);
  assert.match(page.text, /Live ride/);
  const data = await api().get(`/t/${tokenPart}/data`).expect(200);
  assert.equal(data.body.data.points.length, 2);
  assert.equal(data.body.data.plate, 'MH02AB1234');

  await api().post(`/api/trips/${trip._id}/end`).set(auth).expect(200);
  const active = await api().get('/api/trips/active').set(auth).expect(200);
  assert.equal(active.body.data.trip, null);
});

test('unknown share links are 404', async () => {
  await api().get(`/t/${'0'.repeat(32)}/data`).expect(404);
});
