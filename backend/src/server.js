import app from './app.js';
import { connectDb, disconnectDb } from './db.js';
import { seedDemo } from './seed.js';

const port = Number(process.env.PORT) || 4000;

try {
  await connectDb();
} catch (err) {
  console.error(`MongoDB холбогдсонгүй (MONGODB_URI-г шалгана уу): ${err.message}`);
  process.exit(1);
}
// Жишээ бүртгэл, өгөгдөл: хоосон санд л нэмнэ. SEED_DEMO=false бол алгасна.
if (process.env.SEED_DEMO !== 'false') await seedDemo();

const server = app.listen(port, '0.0.0.0', () => {
  console.log(`Timely backend: http://localhost:${port}  (GET /api/health)`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => disconnectDb().finally(() => process.exit(0))));
}
