const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL || 'admin@carecircle.app';
  const password = process.env.ADMIN_PASSWORD || 'AdminPass123!';
  const name = process.env.ADMIN_NAME || 'CareCircle Admin';

  await connectDB();
  let admin = await User.findOne({ email: email.toLowerCase() });
  if (!admin) {
    const passwordHash = await bcrypt.hash(password, 10);
    admin = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'admin',
    });
    console.log(`Created admin account: ${admin.email}`);
  } else {
    console.log(`Admin account already exists: ${admin.email}`);
  }
  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error(err);
  process.exit(1);
});
