import mongoose from 'mongoose';

import { env } from './env.js';

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.MONGODB_URI);

  console.log('MongoDB connected successfully.');
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('MongoDB disconnected.');
  }
}