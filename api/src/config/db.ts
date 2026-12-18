import mongoose from 'mongoose';
import { MongoClient } from 'mongodb';
import { env } from './env.ts';

export const mongoClient = new MongoClient(env.mongodbUri);

export async function connectToMongoDB() {
  await Promise.all([
    mongoose.connect(env.mongodbUri),
    mongoClient.connect(),
  ]);
  console.log('Connected to MongoDB');
  return mongoose.connection;
}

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

export async function disconnectFromMongoDB() {
  await Promise.all([mongoose.disconnect(), mongoClient.close()]);
}
