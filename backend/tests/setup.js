import { afterAll, beforeAll, beforeEach, inject } from 'vitest';
import mongoose from 'mongoose';
import '../src/app.js'; // бүх model бүртгэгдэнэ
import { connectDb, disconnectDb } from '../src/db.js';
import { seedBase } from './helpers.js';

// Тестийн файл бүр өөрийн санд ажиллана
const dbName = `timely_test_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;

beforeAll(async () => {
  const url = new URL(inject('mongoUri'));
  url.pathname = `/${dbName}`;
  await connectDb(url.toString());
});

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  await seedBase();
});

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await disconnectDb();
});
