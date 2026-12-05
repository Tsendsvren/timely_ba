// L4-SHOP-LIST, TML-SHOP (M05)
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { conflict, notFound, validationError } from '../lib/errors.js';
import { isId } from '../lib/owned.js';
import { ITEM_TYPES, ShopItem, serializeItem } from '../models/ShopItem.js';
import { User } from '../models/User.js';
import { today } from '../services/dates.js';

export const path = '/api/shop';
const router = Router();
router.use(requireAuth);

router.get('/items', async (req, res) => {
  const { type } = req.query;
  if (type !== undefined && !ITEM_TYPES.includes(type)) throw validationError('type', 'Барааны төрөл буруу байна');
  const items = await ShopItem.find({ isActive: true, ...(type ? { type } : {}) }).sort({ createdAt: 1, _id: 1 });
  res.status(200).json({ items: items.map((i) => serializeItem(i, req.user)) });
});

router.post('/items/:id/buy', async (req, res) => {
  const item = isId(req.params.id) ? await ShopItem.findOne({ _id: req.params.id, isActive: true }) : null;
  if (!item) throw notFound();
  // Нэг атом шинэчлэлт: оноо хүрэлцэх ба аваагүй үед л хасаж нэмнэ
  const user = await User.findOneAndUpdate(
    { _id: req.userId, points: { $gte: item.pricePoints }, ownedItems: { $ne: item._id } },
    {
      $inc: { points: -item.pricePoints },
      $addToSet: { ownedItems: item._id },
      $push: { spendLog: { date: today(), amount: item.pricePoints, reason: `Дэлгүүрээс авсан: ${item.name}`, key: `purchase:${item.id}`, sourceId: item.id } },
    },
    { returnDocument: 'after' },
  );
  if (!user) {
    if (await User.exists({ _id: req.userId, ownedItems: item._id })) throw conflict('Энэ зүйлийг аль хэдийн авсан байна');
    throw validationError('points', 'Оноо хүрэхгүй байна');
  }
  res.status(200).json({ points: user.points, ownedItems: user.ownedItems.map(String) });
});

export default router;
