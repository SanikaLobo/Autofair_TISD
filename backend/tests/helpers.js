// Shared test setup: an in-memory MongoDB and the Express app (no Socket.IO, no real network).
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.ROAD_GRAPH_FILE = '/nonexistent/road-graph.json'; // route tests cover the OSRM path; A* has its own tests

const fs = require('fs');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const { createApp } = require('../app');

// Use the locally installed mongod when there is one, instead of downloading a binary
if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync('/opt/homebrew/bin/mongod')) {
  process.env.MONGOMS_SYSTEM_BINARY = '/opt/homebrew/bin/mongod';
}

let mongo;

const startDb = async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
};

const stopDb = async () => {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
};

const app = createApp();
const api = () => request(app);

let counter = 0;
// Registers a fresh user and returns { token, user }
const registerUser = async (overrides = {}) => {
  counter += 1;
  const res = await api().post('/api/auth/register').send({
    name: 'Test Passenger',
    email: `passenger${counter}@example.com`,
    password: 'Password123',
    ...overrides,
  });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { token: res.body.data.token, user: res.body.data.user, cookie: res.headers['set-cookie'][0] };
};

module.exports = { startDb, stopDb, api, registerUser };
