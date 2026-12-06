const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startDb, stopDb, api, registerUser } = require('./helpers');

before(startDb);
after(stopDb);

// A tiny valid PNG used as a meter photo
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

test('a fare complaint stores the server-computed verdict, route and high priority', async () => {
  const { token } = await registerUser();
  const res = await api().post('/api/complaints').set('Authorization', `Bearer ${token}`)
    .field('type', 'fare')
    .field('categories', JSON.stringify(['overcharging', 'routeManipulation']))
    .field('autoPlate', 'MH 02 AB 1234')
    .field('description', 'Meter ran fast')
    .field('expectedFare', '100')
    .field('actualFare', '150')
    .field('waitingMinutes', '4')
    .field('route', JSON.stringify({ pickup: 'Bandra', dropoff: 'Andheri', distance: 5.2 }))
    .field('location', JSON.stringify({ lat: 19.05, lng: 72.84 }))
    .attach('meterImage', PNG, { filename: 'meter.png', contentType: 'image/png' });

  assert.equal(res.status, 201, JSON.stringify(res.body));
  const c = res.body.data.complaint;
  assert.equal(c.verdict, 'likely_overcharged');
  assert.equal(c.difference, 50);
  assert.equal(c.differencePercent, 50);
  assert.equal(c.priority, 'high');
  assert.equal(c.route.pickup, 'Bandra');
  assert.equal(c.waitingMinutes, 4);
  assert.deepEqual(c.categories, ['overcharging', 'route_manipulation']);
  assert.match(c.meterImage, /^data:image\/png;base64,/);
});

test('a fair fare complaint gets low priority; a safety complaint gets high priority', async () => {
  const { token } = await registerUser();
  const fair = await api().post('/api/complaints').set('Authorization', `Bearer ${token}`)
    .field('type', 'fare').field('expectedFare', '100').field('actualFare', '105');
  assert.equal(fair.status, 201);
  assert.equal(fair.body.data.complaint.verdict, 'fair');
  assert.equal(fair.body.data.complaint.priority, 'low');

  const safety = await api().post('/api/complaints').set('Authorization', `Bearer ${token}`)
    .field('type', 'misconduct').field('categories', JSON.stringify(['physicalThreat']));
  assert.equal(safety.status, 201);
  assert.equal(safety.body.data.complaint.priority, 'high');
  assert.equal(safety.body.data.complaint.verdict, null);
});

test('complaints need login and a valid type', async () => {
  const anon = await api().post('/api/complaints').field('type', 'fare');
  assert.equal(anon.status, 401);
  const { token } = await registerUser();
  const bad = await api().post('/api/complaints').set('Authorization', `Bearer ${token}`).field('type', 'nonsense');
  assert.equal(bad.status, 400);
  assert.equal(bad.body.code, 'VALIDATION_ERROR');
});

test('the passenger sees their complaint in /my', async () => {
  const { token } = await registerUser();
  await api().post('/api/complaints').set('Authorization', `Bearer ${token}`).field('type', 'misconduct');
  const res = await api().get('/api/complaints/my').set('Authorization', `Bearer ${token}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.complaints.length, 1);
});
