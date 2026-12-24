import 'dotenv/config';
import { ObjectId } from 'mongodb';
import { connectToMongoDB, db, disconnectFromMongoDB } from '../config/db.ts';
import { auth } from '../lib/auth.ts';

type DemoUser = {
  role: 'OPERATOR' | 'CUSTOMER';
  name: string;
  email: string;
  password: string;
  phone: string;
};

const demoUsers: DemoUser[] = [
  {
    role: 'OPERATOR',
    name: 'Demo Operator',
    email: (process.env.DEMO_OPERATOR_EMAIL ?? 'operator@terraloop.com').trim().toLowerCase(),
    password: process.env.DEMO_OPERATOR_PASSWORD ?? 'Operator@12345',
    phone: '01711111111',
  },
  {
    role: 'CUSTOMER',
    name: 'Demo Customer',
    email: (process.env.DEMO_CUSTOMER_EMAIL ?? 'customer@terraloop.com').trim().toLowerCase(),
    password: process.env.DEMO_CUSTOMER_PASSWORD ?? 'Customer@12345',
    phone: '01722222222',
  },
];

async function main() {
  await connectToMongoDB();
  const users = db.collection('user');

  for (const demo of demoUsers) {
    if (demo.password.length < 8) {
      console.error(`Password for ${demo.email} must be at least 8 characters.`);
      process.exit(1);
    }

    const existing = await users.findOne({ email: demo.email });
    if (existing) {
      console.log(`Already exists, skipped: ${demo.email} (${String(existing.role)})`);
      continue;
    }

    const result = await auth.api.signUpEmail({
      body: { name: demo.name, email: demo.email, password: demo.password, phone: demo.phone },
    });
    const userId = result.user.id;
    const filter = ObjectId.isValid(userId) ? { _id: new ObjectId(userId) } : { id: userId };
    await users.updateOne(filter, { $set: { role: demo.role, isActive: true, phone: demo.phone } });
    console.log(`Created demo ${demo.role}: ${demo.email}`);
  }

  await disconnectFromMongoDB();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
