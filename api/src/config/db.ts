import mongoose from 'mongoose';
import { MongoClient } from 'mongodb';
import { env } from './env.ts';

export const mongoClient = new MongoClient(env.mongodbUri);

export function getDbNameFromUri(uri: string): string {
  try {
    const parsed = new URL(uri);
    const dbName = parsed.pathname.replace(/^\//, '').split('?')[0];
    return dbName || 'terraloop';
  } catch {
    return 'terraloop';
  }
}

export const db = mongoClient.db(getDbNameFromUri(env.mongodbUri));

let mongooseConnecting: Promise<void> | null = null;

// Safe to call many times: connects once, then reuses the connection.
export async function ensureMongoose(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;
  if (!mongooseConnecting) {
    mongooseConnecting = mongoose
      .connect(env.mongodbUri, {
        dbName: getDbNameFromUri(env.mongodbUri),
        serverSelectionTimeoutMS: 15000,
      })
      .then(() => undefined)
      .catch((err) => {
        mongooseConnecting = null;
        throw err;
      });
  }
  await mongooseConnecting;
}

export async function connectToMongoDB() {
  await Promise.all([ensureMongoose(), mongoClient.connect()]);
  console.log('Connected to MongoDB');
  return mongoose.connection;
}

export async function disconnectFromMongoDB() {
  await Promise.all([mongoose.disconnect(), mongoClient.close()]);
}
