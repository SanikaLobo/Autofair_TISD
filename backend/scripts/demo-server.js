// Runs the backend for a live demo with its own MongoDB, so nothing needs installing:
// the database is kept in backend/data/demo-db between runs. Also makes sure the command-center
// admin account exists. Started by ../../start-command-center.sh
process.env.NODE_ENV = process.env.NODE_ENV || 'development';
const path = require('path');
const fs = require('fs');
const { MongoMemoryServer } = require('mongodb-memory-server');

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@autofair.demo';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'AutoFair@2026';

(async () => {
  const dbPath = path.join(__dirname, '..', 'data', 'demo-db');
  fs.mkdirSync(dbPath, { recursive: true });
  console.log('Starting the database (the first run downloads it once, about a minute)…');
  const mongo = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', port: 27027 } });
  process.env.MONGODB_URI = mongo.getUri('autofair');
  process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3005';

  require('../server');
  const mongoose = require('mongoose');
  const User = require('../models/User');
  mongoose.connection.once('open', async () => {
    if (!(await User.findOne({ email: ADMIN_EMAIL }))) {
      await User.create({ name: 'RTO Command Center', email: ADMIN_EMAIL, passwordHash: ADMIN_PASSWORD, role: 'admin' });
    }
    if (process.env.DEMO_DATA !== 'off' && (await require('./demo-data')())) console.log('Added sample reports, ratings and SOS alerts for the demo.');
    console.log(`Command center login: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  });

  const stop = async () => { await mongoose.disconnect().catch(() => {}); await mongo.stop({ doCleanup: false }); process.exit(0); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch((e) => { console.error('Could not start the demo server:', e.message); process.exit(1); });
