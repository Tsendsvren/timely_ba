// Лаб 6: Authorization: Bearer <JWT>. Хэрэглэгч, эрхийг сервер дээр л тогтооно.
import { User } from '../models/User.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import { verifyToken } from '../lib/token.js';

export async function requireAuth(req, _res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
  if (!match) throw unauthorized();
  let payload;
  try {
    payload = verifyToken(match[1]);
  } catch {
    throw unauthorized('Token хүчингүй эсвэл хугацаа дууссан');
  }
  const user = /^[a-f\d]{24}$/i.test(payload.sub) ? await User.findById(payload.sub) : null;
  if (!user) throw unauthorized();
  req.user = user;
  req.userId = user.id;
  next();
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') throw forbidden('Админы эрх шаардлагатай');
  next();
}

export const adminOnly = [requireAuth, requireAdmin];
