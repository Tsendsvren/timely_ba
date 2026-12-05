// TML-ADMIN (M05)
import { Router } from 'express';
import { adminOnly } from '../middleware/auth.js';
import { ShopItem } from '../models/ShopItem.js';
import { User } from '../models/User.js';

export const path = '/api/admin/stats';
const router = Router();
router.use(adminOnly);

router.get('/', async (_req, res) => {
  const [items, activeUsers, bought] = await Promise.all([
    ShopItem.countDocuments({ isActive: true }),
    User.countDocuments({ role: 'member' }),
    User.aggregate([{ $group: { _id: null, n: { $sum: { $size: { $ifNull: ['$spendLog', []] } } } } }]),
  ]);
  res.status(200).json({ items, purchases: bought[0]?.n ?? 0, activeUsers });
});

export default router;
