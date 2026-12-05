import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const mongoUri = () => process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/timely';
export const uploadDir = () => path.resolve(process.env.UPLOAD_DIR || path.join(root, 'uploads'));

// JWT_SECRET өгөөгүй бол санамсаргүй түлхүүр үүсгэнэ (restart хийхэд дахин нэвтрэх шаардлагатай болно).
let fallback;
export function jwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (!fallback) {
    fallback = crypto.randomBytes(32).toString('hex');
    console.warn('JWT_SECRET тохируулаагүй тул түр түлхүүр ашиглаж байна.');
  }
  return fallback;
}
