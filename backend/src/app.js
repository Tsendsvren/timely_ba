import express from 'express';
import { attachUser } from './lib/identity.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { routers } from './routes/index.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use(attachUser);

for (const { path, router } of routers) app.use(path, router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
