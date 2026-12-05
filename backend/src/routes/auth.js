import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { bodyOf, requireEmail, requireString } from '../lib/validate.js';
import { conflict, unauthorized, validationError } from '../lib/errors.js';
import { signToken } from '../lib/token.js';
import { findUserByEmail, insertUser, nextUserId, publicUser } from '../store/users.js';

export const path = '/api/auth';
const router = Router();

const rounds = () => Number(process.env.BCRYPT_ROUNDS) || 10;

router.post('/signup', async (req, res) => {
  const body = bodyOf(req);
  // 1) validation (422) — өгөгдөл нэмэхээс өмнө
  const name = requireString(body, 'name', { label: 'Нэр', min: 2, max: 60 });
  const email = requireEmail(body);
  if (typeof body.password !== 'string' || body.password.length < 8) {
    throw validationError('password', 'Нууц үг 8-аас дээш тэмдэгт байна');
  }
  // 2) давхцал (409)
  if (findUserByEmail(email)) throw conflict('Энэ имэйл бүртгэлтэй байна', 'email');

  const passwordHash = await bcrypt.hash(body.password, rounds());
  // hash хийх хооронд ижил имэйл орсон эсэхийг дахин шалгана
  if (findUserByEmail(email)) throw conflict('Энэ имэйл бүртгэлтэй байна', 'email');
  const user = insertUser({ id: nextUserId(), name, email, passwordHash, role: 'member', points: 0 });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const body = bodyOf(req);
  const email = requireEmail(body);
  if (typeof body.password !== 'string' || body.password.length === 0) {
    throw validationError('password', 'Нууц үг заавал оруулна уу');
  }
  const user = findUserByEmail(email);
  // имэйл байхгүй/нууц үг буруу хоёуланд ижил хариу (имэйл тандахаас сэргийлнэ)
  const ok = user ? await bcrypt.compare(body.password, user.passwordHash) : false;
  if (!ok) throw unauthorized('Имэйл эсвэл нууц үг буруу');
  res.status(200).json({ token: signToken(user), user: publicUser(user) });
});

export default router;
