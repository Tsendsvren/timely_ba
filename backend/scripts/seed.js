// Хоосон санд жишээ бүртгэл, өгөгдөл нэмнэ: npm run seed
import { connectDb, disconnectDb } from '../src/db.js';
import { seedDemo } from '../src/seed.js';

await connectDb();
console.log((await seedDemo()) ? 'Жишээ өгөгдөл нэмэгдлээ' : 'Санд хэрэглэгч байгаа тул алгаслаа');
await disconnectDb();
