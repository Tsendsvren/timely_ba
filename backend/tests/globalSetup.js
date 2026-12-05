// Тестэд түр MongoDB асаана. MONGODB_URI_TEST өгвөл тэр серверийг ашиглана.
// Эхний удаа mongodb-memory-server mongod binary татна (интернэт хэрэгтэй).
export default async function setup(project) {
  if (process.env.MONGODB_URI_TEST) {
    project.provide('mongoUri', process.env.MONGODB_URI_TEST);
    return undefined;
  }
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  const server = await MongoMemoryServer.create();
  project.provide('mongoUri', server.getUri());
  return () => server.stop();
}
