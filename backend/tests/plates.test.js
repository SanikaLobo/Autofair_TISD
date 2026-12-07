const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, api, registerUser } = require('./helpers');
const { badgeFor, normalizePlate } = require('../utils/plate');

before(startDb);
after(stopDb);

test('plates are normalised and badges follow the rules', () => {
  assert.equal(normalizePlate('mh 02 ab-1234'), 'MH02AB1234');
  assert.equal(badgeFor({ avg: null, reviews: 0, recentComplaints: 0 }), 'new');
  assert.equal(badgeFor({ avg: 4.5, reviews: 4, recentComplaints: 0 }), 'good');
  assert.equal(badgeFor({ avg: 4.5, reviews: 4, recentComplaints: 3 }), 'avoid');
  assert.equal(badgeFor({ avg: 2, reviews: 3, recentComplaints: 0 }), 'avoid');
});

test('reviews and refusals show up on the plate profile', async () => {
  const a = await registerUser();
  const b = await registerUser();
  const auth = (u) => ({ Authorization: `Bearer ${u.token}` });

  await api().post('/api/plates/MH 02 AB 1234/reviews').set(auth(a)).send({ stars: 5, tags: ['used_meter'] }).expect(201);
  await api().post('/api/plates/MH02AB1234/reviews').set(auth(a)).send({ stars: 4 }).expect(201); // replaces, not adds
  await api().post('/api/plates/mh02ab1234/reviews').set(auth(b)).send({ stars: 2, comment: 'took a long route' }).expect(201);
  await api().post('/api/plates/refusal').set(auth(b)).send({ plate: 'MH 02 AB 1234' }).expect(201);

  const res = await api().get('/api/plates/MH02AB1234').set(auth(a)).expect(200);
  assert.equal(res.body.data.reviewCount, 2);
  assert.equal(res.body.data.rating, 3);
  assert.equal(res.body.data.refusals, 1);
  assert.equal(res.body.data.badge, 'new');
});

test('junk plates are rejected', async () => {
  const a = await registerUser();
  const res = await api().get('/api/plates/hello').set('Authorization', `Bearer ${a.token}`);
  assert.equal(res.status, 400);
});
