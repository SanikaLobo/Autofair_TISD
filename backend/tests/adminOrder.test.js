const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const { startDb, stopDb, api, registerUser } = require('./helpers');

before(startDb);
after(stopDb);

// Makes an admin directly in the database and returns its token
const adminToken = async () => {
  await User.create({ name: 'Admin', email: 'admin@example.com', passwordHash: 'Password123', role: 'admin' });
  const res = await api().post('/api/auth/login').send({ email: 'admin@example.com', password: 'Password123' });
  assert.equal(res.status, 200);
  return res.body.data.token;
};

let admin;
test('setup admin', async () => {
  admin = await adminToken();
});

test('admin SOS list shows the most urgent alerts first', async () => {
  const { token } = await registerUser();
  const location = { lat: 19.05, lng: 72.84 };
  // Battery decides SOS priority: <15% critical, <30% high, otherwise normal
  for (const batteryPercent of [50, 10, 20]) {
    const res = await api().post('/api/sos').set('Authorization', `Bearer ${token}`).send({ location, batteryPercent });
    assert.equal(res.status, 201);
  }
  const res = await api().get('/api/admin/sos').set('Authorization', `Bearer ${admin}`);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data.alerts.map((a) => a.priority), ['critical', 'high', 'normal']);
});

test('admin complaint list shows the most urgent complaints first', async () => {
  const { user } = await registerUser();
  for (const priority of ['normal', 'low', 'critical', 'high']) {
    await Complaint.create({ userId: user._id || user.id, type: 'misconduct', categories: ['other'], priority });
  }
  const res = await api().get('/api/admin/complaints').set('Authorization', `Bearer ${admin}`);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data.complaints.map((c) => c.priority), ['critical', 'high', 'normal', 'low']);
});
