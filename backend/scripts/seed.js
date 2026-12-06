require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');

// Creates the first admin account. Credentials come from the environment,
// never from the code: SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 8 characters).
const seedAdmin = async () => {
  const email = (process.env.SEED_ADMIN_EMAIL || '').toLowerCase().trim();
  const password = process.env.SEED_ADMIN_PASSWORD || '';

  if (!email || password.length < 8) {
    console.error('❌ Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 8 characters) in backend/.env first.');
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/autofair');
    console.log('Connected to MongoDB');

    const existing = await User.findOne({ email });
    if (existing) {
      console.log('✅ Admin already exists:', existing.email);
      process.exit(0);
    }

    await User.create({
      name: 'AutoFair Admin',
      email,
      passwordHash: password, // hashed by the User model's pre-save hook
      role: 'admin',
      language: 'en',
      isActive: true,
    });

    console.log(`✅ Admin created: ${email}`);
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding error:', error.message);
    process.exit(1);
  }
};

seedAdmin();
