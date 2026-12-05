import mongoose from 'mongoose';
import { mongoUri } from './config.js';

export async function connectDb(uri = mongoUri()) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all(Object.values(mongoose.models).map((model) => model.init())); // index-үүд
  return mongoose.connection;
}

export const disconnectDb = () => mongoose.disconnect();
