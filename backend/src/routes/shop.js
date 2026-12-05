import { Router } from 'express';
import { requireUser } from '../lib/identity.js';
import { validationError } from '../lib/errors.js';
import { isItemOwnedByUser, listActiveShopItems } from '../store/shopItems.js';

export const path = '/api/shop';
const router = Router();
const ITEM_TYPES = new Set(['clothes', 'color', 'accessory']);

router.get('/items', requireUser, (req, res) => {
  const type = req.query.type;
  if (type !== undefined && (typeof type !== 'string' || !ITEM_TYPES.has(type))) {
    throw validationError('type', 'Барааны төрөл буруу байна');
  }

  const items = listActiveShopItems(type).map((item) => ({
    id: item.id,
    name: item.name,
    type: item.type,
    pricePoints: item.pricePoints,
    imageUrl: item.imageUrl,
    owned: isItemOwnedByUser(req.userId, item.id),
  }));
  res.status(200).json({ items });
});

export default router;
