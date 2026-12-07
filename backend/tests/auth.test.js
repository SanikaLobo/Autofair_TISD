const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, api, registerUser } = require('./helpers');
const User = require('../models/User');

before(startDb);
after(stopDb);

test('a new phone number asks for a name, then signs in with a token and cookie', async () => {
  const first = await api().post('/api/auth/phone').send({ proof: 'dev:9876543210:123456' });
  assert.equal(first.status, 200);
  assert.equal(first.body.data.needsName, true);
  const res = await api().post('/api/auth/phone').send({ proof: 'dev:9876543210:123456', name: 'Asha' });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.token);
  assert.equal(res.body.data.user.phone, '9876543210');
  assert.match(res.headers['set-cookie'][0], /autofair_token=.*HttpOnly/);
});

test('a wrong OTP is rejected', async () => {
  const res = await api().post('/api/auth/phone').send({ proof: 'dev:9876543210:000000', name: 'Ravi' });
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 'BAD_OTP');
});

test('the same phone number always gets the same account', async () => {
  const { user } = await registerUser({ phone: '9123456789' });
  const again = await api().post('/api/auth/phone').send({ proof: 'dev:9123456789:123456' });
  assert.equal(again.body.data.user._id, user._id);
});

test('/auth/me works with the cookie (web) and with a Bearer token (mobile)', async () => {
  const { token, cookie } = await registerUser();
  const viaCookie = await api().get('/api/auth/me').set('Cookie', cookie);
  assert.equal(viaCookie.status, 200);
  const viaBearer = await api().get('/api/auth/me').set('Authorization', `Bearer ${token}`);
  assert.equal(viaBearer.status, 200);
  assert.equal(viaBearer.body.data.user.phone, viaCookie.body.data.user.phone);
});

test('/auth/me without a token or with a bad token is 401', async () => {
  const none = await api().get('/api/auth/me');
  assert.equal(none.status, 401);
  assert.equal(none.body.code, 'UNAUTHENTICATED');
  const bad = await api().get('/api/auth/me').set('Authorization', 'Bearer not-a-token');
  assert.equal(bad.status, 401);
});

test('admin login with the wrong password is 401, with the right one returns a token', async () => {
  await User.create({ name: 'Admin', email: 'login@example.com', passwordHash: 'Password123', role: 'admin' });
  const wrong = await api().post('/api/auth/login').send({ email: 'login@example.com', password: 'WrongPass1' });
  assert.equal(wrong.status, 401);
  const right = await api().post('/api/auth/login').send({ email: 'LOGIN@example.com', password: 'Password123' });
  assert.equal(right.status, 200);
  assert.ok(right.body.data.token);
});

test('logout works even without a valid session', async () => {
  const res = await api().post('/api/auth/logout');
  assert.equal(res.status, 200);
});

test('unknown routes return the standard error shape', async () => {
  const res = await api().get('/api/nope');
  assert.equal(res.status, 404);
  assert.deepEqual(Object.keys(res.body).sort(), ['code', 'message', 'success']);
});
