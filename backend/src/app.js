import express from 'express';
import { uploadDir } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { routers } from './routes/index.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
// UPLOAD_DIR-ийг хүсэлтийн үед уншина (тест, орчны тохиргоо)
let statics;
app.use('/uploads', (req, res, next) => {
  const dir = uploadDir();
  if (statics?.dir !== dir) statics = { dir, serve: express.static(dir, { setHeaders: (r) => r.set('X-Content-Type-Options', 'nosniff') }) };
  statics.serve(req, res, next);
});

for (const { path, router } of routers) app.use(path, router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
