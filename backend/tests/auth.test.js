const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, api, registerUser } = require('./helpers');

before(startDb);
after(stopDb);

test('register returns a token and sets the session cookie', async () => {
  const res = await api().post('/api/auth/register').send({ name: 'Asha', email: 'asha@example.com', password: 'Password123' });
  assert.equal(res.status, 201);
  assert.ok(res.body.data.token);
  assert.equal(res.body.data.user.passwordHash, undefined);
  assert.match(res.headers['set-cookie'][0], /autofair_token=.*HttpOnly/);
});

test('register rejects a short password with a validation error', async () => {
  const res = await api().post('/api/auth/register').send({ name: 'Ravi', email: 'ravi@example.com', password: 'short' });
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'VALIDATION_ERROR');
});

test('register rejects a duplicate email', async () => {
  await registerUser({ email: 'dup@example.com' });
  const res = await api().post('/api/auth/register').send({ name: 'Dup', email: 'dup@example.com', password: 'Password123' });
  assert.equal(res.status, 409);
});

test('/auth/me works with the cookie (web) and with a Bearer token (mobile)', async () => {
  const { token, cookie } = await registerUser();
  const viaCookie = await api().get('/api/auth/me').set('Cookie', cookie);
  assert.equal(viaCookie.status, 200);
  const viaBearer = await api().get('/api/auth/me').set('Authorization', `Bearer ${token}`);
  assert.equal(viaBearer.status, 200);
  assert.equal(viaBearer.body.data.user.email, viaCookie.body.data.user.email);
});

test('/auth/me without a token or with a bad token is 401', async () => {
  const none = await api().get('/api/auth/me');
  assert.equal(none.status, 401);
  assert.equal(none.body.code, 'UNAUTHENTICATED');
  const bad = await api().get('/api/auth/me').set('Authorization', 'Bearer not-a-token');
  assert.equal(bad.status, 401);
});

test('login with the wrong password is 401, with the right one returns a token', async () => {
  await registerUser({ email: 'login@example.com' });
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
