import { Router } from 'express';

export const path = '/api/health';
const router = Router();

router.get('/', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'timely-backend', time: new Date().toISOString() });
});

export default router;
