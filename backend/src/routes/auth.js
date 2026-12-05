// L4-AUTH, TML-AUTH, TML-PROFILE (M01)
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { bodyOf, requireEmail, requireNumber, requireString } from '../lib/validate.js';
import { conflict, unauthorized, validationError } from '../lib/errors.js';
import { signToken } from '../lib/token.js';
import { isId } from '../lib/owned.js';
import { requireAuth } from '../middleware/auth.js';
import { User, publicUser, profileUser } from '../models/User.js';
import { ShopItem, serializeItem } from '../models/ShopItem.js';

export const path = '/api/auth';
const router = Router();

const rounds = () => Number(process.env.BCRYPT_ROUNDS) || 10;
const emailTaken = () => conflict('Энэ имэйл бүртгэлтэй байна', 'email');

function requirePassword(body, field) {
  const v = body[field];
  if (typeof v !== 'string' || v.length < 8) throw validationError(field, 'Нууц үг 8-аас дээш тэмдэгт байна');
  if (v.length > 72) throw validationError(field, 'Нууц үг 72 тэмдэгтээс хэтрэхгүй');
  return v;
}

router.post('/signup', async (req, res) => {
  const body = bodyOf(req);
  // 1) validation (422) — өгөгдөл нэмэхээс өмнө. role-ийг body-оос хэзээ ч авахгүй.
  const name = requireString(body, 'name', { label: 'Нэр', min: 2, max: 60 });
  const email = requireEmail(body);
  const password = requirePassword(body, 'password');
  // 2) давхцал (409) — зэрэг ирсэн хүсэлтийг unique index барина
  if (await User.exists({ email })) throw emailTaken();
  const passwordHash = await bcrypt.hash(password, rounds());
  const user = await User.create({ name, email, passwordHash });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const body = bodyOf(req);
  const email = requireEmail(body);
  if (typeof body.password !== 'string' || body.password.length === 0) {
    throw validationError('password', 'Нууц үг заавал оруулна уу');
  }
  const user = await User.findOne({ email }).select('+passwordHash');
  // имэйл байхгүй/нууц үг буруу хоёуланд ижил хариу (имэйл тандахаас сэргийлнэ)
  const ok = user ? await bcrypt.compare(body.password, user.passwordHash) : false;
  if (!ok) throw unauthorized('Имэйл эсвэл нууц үг буруу');
  res.status(200).json({ token: signToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const items = await ShopItem.find({ _id: { $in: req.user.ownedItems } });
  res.status(200).json({ user: { ...profileUser(req.user), ownedDetails: items.map((i) => serializeItem(i, req.user)) } });
});

router.patch('/me', requireAuth, async (req, res) => {
  const body = bodyOf(req);
  const patch = {};
  if (body.name !== undefined) patch.name = requireString(body, 'name', { label: 'Нэр', min: 2, max: 60 });
  if (body.email !== undefined) patch.email = requireEmail(body);
  if (body.gpaTarget !== undefined) patch.gpaTarget = requireNumber(body, 'gpaTarget', { label: 'Зорилтот голч', min: 0, max: 4 });
  if (body.newPassword !== undefined) {
    const next = requirePassword(body, 'newPassword');
    const { passwordHash } = await User.findById(req.userId).select('+passwordHash');
    const ok = typeof body.currentPassword === 'string' && (await bcrypt.compare(body.currentPassword, passwordHash));
    if (!ok) throw validationError('currentPassword', 'Одоогийн нууц үг буруу');
    patch.passwordHash = await bcrypt.hash(next, rounds());
  }
  if (Object.keys(patch).length === 0) throw validationError('name', 'Өөрчлөх утга алга');
  if (patch.email && (await User.exists({ email: patch.email, _id: { $ne: req.userId } }))) throw emailTaken();
  const user = await User.findByIdAndUpdate(req.userId, patch, { returnDocument: 'after', runValidators: true });
  res.status(200).json({ user: publicUser(user) });
});

router.put('/me/equipped', requireAuth, async (req, res) => {
  const { itemIds } = bodyOf(req);
  if (!Array.isArray(itemIds) || itemIds.some((id) => !isId(id)) || new Set(itemIds).size !== itemIds.length) {
    throw validationError('itemIds', 'itemIds буруу байна');
  }
  if (itemIds.some((id) => !req.user.ownedItems.some((own) => String(own) === id))) {
    throw validationError('itemIds', 'Худалдаж аваагүй зүйл байна');
  }
  const items = await ShopItem.find({ _id: { $in: itemIds } });
  if (new Set(items.map((i) => i.type)).size !== itemIds.length) {
    throw validationError('itemIds', 'Нэг төрлөөс нэг л зүйл өмсөнө');
  }
  await User.updateOne({ _id: req.userId }, { equippedItems: itemIds });
  res.status(200).json({ equippedItems: itemIds });
});

export default router;
