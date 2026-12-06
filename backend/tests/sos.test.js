const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, api, registerUser } = require('./helpers');

before(startDb);
after(stopDb);

test('SOS needs a location', async () => {
  const { token } = await registerUser();
  const res = await api().post('/api/sos').set('Authorization', `Bearer ${token}`).send({ batteryPercent: 50 });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'VALIDATION_ERROR');
});

test('SOS priority comes from the battery level', async () => {
  const { token } = await registerUser();
  const low = await api().post('/api/sos').set('Authorization', `Bearer ${token}`)
    .send({ location: { lat: 19.07, lng: 72.87 }, batteryPercent: 10, reason: 'unsafe' });
  assert.equal(low.status, 201);
  assert.equal(low.body.data.sos.priority, 'critical');
});

test('a retried SOS with the same clientId is stored once', async () => {
  const { token } = await registerUser();
  const body = { location: { lat: 19.07, lng: 72.87 }, clientId: 'queued-123' };
  const first = await api().post('/api/sos').set('Authorization', `Bearer ${token}`).send(body);
  const second = await api().post('/api/sos').set('Authorization', `Bearer ${token}`).send(body);
  assert.equal(first.status, 201);
  assert.equal(second.status, 200);
  assert.equal(second.body.data.sos._id, first.body.data.sos._id);
  const mine = await api().get('/api/sos/my').set('Authorization', `Bearer ${token}`);
  assert.equal(mine.body.data.alerts.length, 1);
});
