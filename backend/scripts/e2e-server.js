// Integration (e2e) тестэд: шинэ, түр MongoDB + demo seed-тэй backend асаана.
// MONGODB_URI_TEST өгвөл тэр серверийг ашиглана (тухайн сан дахь өгөгдлийг устгана).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';

let uri = process.env.MONGODB_URI_TEST;
let memory;
if (uri) {
  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
} else {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memory = await MongoMemoryServer.create();
  uri = memory.getUri('timely_e2e');
  process.once('exit', () => memory.instanceInfo?.instance.mongodProcess?.kill());
}

process.env.MONGODB_URI = uri;
process.env.PORT ||= '4100';
process.env.JWT_SECRET ||= 'e2e-secret';
process.env.UPLOAD_DIR ||= mkdtempSync(path.join(tmpdir(), 'timely-e2e-'));
process.env.SEED_DEMO = 'true';

await import('../src/server.js');
