// TML-ADMIN (M05): зөвхөн role = admin
import { Router } from 'express';
import { adminOnly } from '../middleware/auth.js';
import { bodyOf, requireNumber, requireOneOf, requireString } from '../lib/validate.js';
import { conflict, notFound, validationError } from '../lib/errors.js';
import { isId } from '../lib/owned.js';
import { ITEM_TYPES, ShopItem, serializeItem } from '../models/ShopItem.js';
import { User } from '../models/User.js';

export const path = '/api/admin/shop/items';
const router = Router();
router.use(adminOnly);

const HEX = /^#[0-9a-f]{6}$/i;

function parseLook(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw validationError('look', 'look буруу байна');
  const look = {};
  for (const [key, value] of Object.entries(raw)) {
    if (['hat', 'color', 'colorDark'].includes(key) && typeof value === 'string' && HEX.test(value)) look[key] = value;
    else if (['glasses', 'crown'].includes(key) && typeof value === 'boolean') look[key] = value;
    else throw validationError('look', 'look буруу байна');
  }
  return look;
}

const FIELDS = {
  name: (b) => requireString(b, 'name', { label: 'Нэр', min: 2, max: 60 }),
  type: (b) => requireOneOf(b, 'type', ITEM_TYPES, { label: 'Төрөл' }),
  pricePoints: (b) => requireNumber(b, 'pricePoints', { label: 'Үнэ', min: 1, max: 1000000, integer: true }),
  imageUrl: (b) => {
    const v = requireString(b, 'imageUrl', { label: 'Зургийн зам', max: 300 });
    if (!/^(\/uploads\/[\w.-]+|https:\/\/\S+)$/.test(v)) throw validationError('imageUrl', 'Зургийн зам /uploads/... эсвэл https URL байна');
    return v;
  },
  look: (b) => parseLook(b.look),
};

async function assertUniqueName(name, ignoreId) {
  const clash = await ShopItem.findOne({ name, ...(ignoreId ? { _id: { $ne: ignoreId } } : {}) })
    .collation({ locale: 'en', strength: 2 });
  if (clash) throw conflict('Энэ нэртэй бараа байна', 'name');
}

const findItem = async (id) => {
  const item = isId(id) ? await ShopItem.findById(id) : null;
  if (!item) throw notFound();
  return item;
};

router.get('/', async (req, res) => {
  const items = await ShopItem.find().sort({ createdAt: 1, _id: 1 });
  res.status(200).json({ items: items.map((i) => serializeItem(i, req.user)) });
});

router.post('/', async (req, res) => {
  const body = bodyOf(req);
  const input = {
    name: FIELDS.name(body),
    type: FIELDS.type(body),
    pricePoints: FIELDS.pricePoints(body),
    imageUrl: FIELDS.imageUrl(body),
    look: body.look === undefined ? {} : FIELDS.look(body),
  };
  await assertUniqueName(input.name);
  const item = await ShopItem.create({ ...input, createdBy: req.userId });
  res.status(201).json({ item: serializeItem(item, req.user) });
});

router.patch('/:id', async (req, res) => {
  const item = await findItem(req.params.id);
  const body = bodyOf(req);
  const patch = {};
  for (const [field, parse] of Object.entries(FIELDS)) if (body[field] !== undefined) patch[field] = parse(body);
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') throw validationError('isActive', 'isActive буруу байна');
    patch.isActive = body.isActive;
  }
  if (Object.keys(patch).length === 0) throw validationError('body', 'Өөрчлөх утга алга');
  if (patch.name) await assertUniqueName(patch.name, item._id);
  item.set(patch);
  await item.save();
  res.status(200).json({ item: serializeItem(item, req.user) });
});

// Авсан хүнтэй бол нуух (аватар эвдрэхгүй), үгүй бол устгана
router.delete('/:id', async (req, res) => {
  const item = await findItem(req.params.id);
  if (await User.exists({ ownedItems: item._id })) {
    item.isActive = false;
    await item.save();
  } else await item.deleteOne();
  res.status(204).end();
});

export default router;
