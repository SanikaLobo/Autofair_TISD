const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const loadJwt = (env) => spawnSync(process.execPath, ['-e', "require('./utils/jwt')"], {
  cwd: path.join(__dirname, '..'),
  env: { PATH: process.env.PATH, ...env },
  encoding: 'utf8',
});

test('refuses to start in production without JWT_SECRET', () => {
  const r = loadJwt({ NODE_ENV: 'production' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /JWT_SECRET must be set/);
});

test('starts in production when JWT_SECRET is set, and in development without it', () => {
  assert.equal(loadJwt({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(32) }).status, 0);
  assert.equal(loadJwt({ NODE_ENV: 'development' }).status, 0);
});
