import { Router } from 'express';
import mongoose from 'mongoose';

export const path = '/api/health';
const router = Router();

router.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'timely-backend',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  });
});

export default router;
