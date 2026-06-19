import mongoose from 'mongoose';
import config from '../config/index.js';
import { connectDB } from '../config/db.js';
import { Admin } from '../models/index.js';

/**
 * Creates (or updates) the default administrator account using the
 * credentials defined in the .env file. Run with: `npm run seed`.
 */
async function run() {
  await connectDB();

  const existing = await Admin.findOne({ email: config.admin.email.toLowerCase() });
  if (existing) {
    console.log(`[seed] Admin already exists: ${existing.email}`);
  } else {
    await Admin.create({
      name: config.admin.name,
      email: config.admin.email,
      password: config.admin.password,
      role: 'super-admin',
    });
    console.log('[seed] Default admin created:');
    console.log(`        email:    ${config.admin.email}`);
    console.log(`        password: ${config.admin.password}`);
  }

  await mongoose.connection.close();
  process.exit(0);
}

run().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
