require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/autofair');
    console.log('Connected to MongoDB');

    // Check if admin already exists
    const existing = await User.findOne({ email: 'admin@autofair.in' });
    if (existing) {
      console.log('✅ Admin already exists:', existing.email);
      process.exit(0);
    }

    const admin = await User.create({
      name: 'AutoFair Admin',
      email: 'admin@autofair.in',
      passwordHash: 'Admin@AutoFair2024',
      role: 'admin',
      language: 'en',
      isActive: true,
    });

    console.log('✅ Admin seeded successfully!');
    console.log('   Email: admin@autofair.in');
    console.log('   Password: Admin@AutoFair2024');
    console.log('   Role: admin');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding error:', error.message);
    process.exit(1);
  }
};

seedAdmin();
