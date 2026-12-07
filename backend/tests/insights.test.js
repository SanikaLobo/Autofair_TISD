const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, api, registerUser } = require('./helpers');
const User = require('../models/User');
const { cellOf } = require('../controllers/insightsController');

before(startDb);
after(stopDb);

test('nearby reports land in the same ~500 m cell', () => {
  assert.deepEqual(cellOf(19.0601, 72.8361), cellOf(19.0612, 72.8372));
});

test('heatmap counts refusals and offenders list repeat plates (JSON and CSV)', async () => {
  const p = await registerUser();
  const auth = { Authorization: `Bearer ${p.token}` };
  for (let i = 0; i < 3; i++) {
    await api().post('/api/plates/refusal').set(auth).send({ plate: 'MH02AB1234', location: { lat: 19.06, lng: 72.836 } }).expect(201);
  }
  const heat = await api().get('/api/insights/heatmap').set(auth).expect(200);
  assert.equal(heat.body.data.cells[0].refusal, 3);
  assert.equal(heat.body.data.hours.reduce((a, b) => a + b, 0), 3);

  await User.create({ name: 'Admin', email: 'rto@example.com', passwordHash: 'Password123', role: 'admin' });
  const login = await api().post('/api/auth/login').send({ email: 'rto@example.com', password: 'Password123' });
  const admin = { Authorization: `Bearer ${login.body.data.token}` };
  const off = await api().get('/api/admin/offenders').set(admin).expect(200);
  assert.equal(off.body.data.offenders[0].plate, 'MH02AB1234');
  assert.equal(off.body.data.offenders[0].refusals, 3);
  const csv = await api().get('/api/admin/offenders?format=csv').set(admin).expect(200);
  assert.match(csv.text, /^plate,complaints/);
  await api().get('/api/admin/offenders').set(auth).expect(403);
});
