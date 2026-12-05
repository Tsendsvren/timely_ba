import { validationError } from './errors.js';

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** req.body нь объект биш (хоосон, массив, string) үед хоосон объект буцаана. */
export const bodyOf = (req) =>
  req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};

/** Заавал бөглөх текст: trim хийж, урт шалгаад цэвэрлэсэн утгыг буцаана. */
export function requireString(body, field, { label = field, min = 1, max = 500 } = {}) {
  const raw = body[field];
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw validationError(field, `${label} заавал оруулна уу`);
  }
  const v = raw.trim();
  if (v.length < min) throw validationError(field, `${label} дор хаяж ${min} тэмдэгт байна`);
  if (v.length > max) throw validationError(field, `${label} ${max} тэмдэгтээс хэтрэхгүй`);
  return v;
}

export function requireEmail(body, field = 'email') {
  const raw = typeof body[field] === 'string' ? body[field].trim().toLowerCase() : '';
  if (!EMAIL.test(raw)) throw validationError(field, 'Имэйл хаяг буруу байна');
  return raw;
}

/** Тоон утга, [min, max] хүрээнд (хоёр захыг оруулан). */
export function requireNumber(body, field, { label = field, min = -Infinity, max = Infinity, integer = false } = {}) {
  const raw = body[field];
  const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw validationError(field, `${label} тоо байх ёстой`);
  if (integer && !Number.isInteger(n)) throw validationError(field, `${label} бүхэл тоо байх ёстой`);
  if (n < min || n > max) throw validationError(field, `${label} ${min}…${max} хүрээнд байна`);
  return n;
}

/** YYYY-MM-DD эсэх (бодит огноо). */
export function requireDate(body, field, { label = field } = {}) {
  const raw = body[field];
  const ok = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw))
    && new Date(raw).toISOString().slice(0, 10) === raw;
  if (!ok) throw validationError(field, `${label} буруу байна (YYYY-MM-DD)`);
  return raw;
}

export function requireOneOf(body, field, allowed, { label = field } = {}) {
  if (!allowed.includes(body[field])) {
    throw validationError(field, `${label} нь ${allowed.join(' / ')}-ийн нэг байна`);
  }
  return body[field];
}

export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Заавал биш текст: байхгүй бол fallback, байвал string ба урт шалгана. */
export function optionalString(body, field, { label = field, max = 500, fallback = '' } = {}) {
  const raw = body[field];
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== 'string') throw validationError(field, `${label} текст байх ёстой`);
  const v = raw.trim();
  if (v.length > max) throw validationError(field, `${label} ${max} тэмдэгтээс хэтрэхгүй`);
  return v;
}

/** Давтагдах өдрүүд: 0–6, дор хаяж нэг, давхардахгүй. */
export function requireDays(raw, field = 'days') {
  if (!Array.isArray(raw) || raw.length === 0) throw validationError(field, 'Дор хаяж нэг өдөр сонгоно уу');
  if (raw.some((d) => !Number.isInteger(d) || d < 0 || d > 6) || new Set(raw).size !== raw.length) {
    throw validationError(field, 'Давтагдах өдрүүд буруу байна');
  }
  return [...raw].sort((a, b) => a - b);
}

/** { start, end } "HH:mm", end > start. */
export function requireTimeRange(source, prefix = '') {
  const start = typeof source.start === 'string' ? source.start : '';
  const end = typeof source.end === 'string' ? source.end : '';
  if (!TIME.test(start)) throw validationError(`${prefix}start`, 'Эхлэх цаг HH:mm форматтай байх ёстой');
  if (!TIME.test(end) || end <= start) throw validationError(`${prefix}end`, 'Дуусах цаг эхлэх цагаас хойш байх ёстой');
  return { start, end };
}
