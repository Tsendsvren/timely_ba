import { unauthorized } from './errors.js';

export function attachUser(req, _res, next) {
  const id = req.get('x-user-id');
  req.userId = id && id.trim() ? id.trim() : null;
  next();
}

export function requireUser(req, _res, next) {
  if (!req.userId) return next(unauthorized());
  next();
}
