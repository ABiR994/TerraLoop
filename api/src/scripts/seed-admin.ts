import 'dotenv/config';
import { ObjectId } from 'mongodb';
import { connectToMongoDB, db, disconnectFromMongoDB } from '../config/db.ts';
import { auth } from '../lib/auth.ts';

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || 'TerraLoop Admin';
  const phone = process.env.ADMIN_PHONE?.trim() || '';

  if (!email || !password || password.length < 8) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) in .env before running seed:admin.');
    process.exit(1);
  }

  await connectToMongoDB();

  const users = db.collection('user');
  const existing = await users.findOne({ email });

  if (existing) {
    await users.updateOne(
      { _id: existing._id },
      { $set: { role: 'ADMIN', isActive: true, name, ...(phone ? { phone } : {}) } }
    );
    console.log(`Updated existing account to ADMIN: ${email}`);
  } else {
    const result = await auth.api.signUpEmail({
      body: { name, email, password, phone },
    });
    const userId = result.user.id;
    const filter = ObjectId.isValid(userId) ? { _id: new ObjectId(userId) } : { id: userId };
    await users.updateOne(filter, { $set: { role: 'ADMIN', isActive: true } });
    console.log(`Created initial ADMIN account: ${email}`);
  }

  await disconnectFromMongoDB();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
