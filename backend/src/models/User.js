// TML-AUTH, TML-PROFILE (M01)
import { Schema, model, ref, options } from './base.js';

const logEntry = new Schema(
  { date: String, amount: Number, reason: String, key: String, sourceId: String },
  { _id: false },
);

const schema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['member', 'admin'], default: 'member' },
  points: { type: Number, default: 0, min: 0 }, // зарцуулж болох үлдэгдэл
  pointsLog: [logEntry], // яагаад оноо авсан
  spendLog: [logEntry], // яагаад оноо зарцуулсан
  ownedItems: [ref('ShopItem', false)],
  equippedItems: [ref('ShopItem', false)],
  gpaTarget: { type: Number, default: 3.5, min: 0, max: 4 },
}, options);

export const User = model('User', schema);

/** API response-д буцаах нийтийн хэлбэр — passwordHash хэзээ ч гарахгүй. */
export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, points: u.points });

export const profileUser = (u) => ({
  ...publicUser(u),
  earnedPoints: u.pointsLog.reduce((total, e) => total + e.amount, 0),
  gpaTarget: u.gpaTarget,
  ownedItems: u.ownedItems.map(String),
  equippedItems: u.equippedItems.map(String),
  pointsLog: u.pointsLog.map((e) => ({ date: e.date, amount: e.amount, reason: e.reason, key: e.key, sourceId: e.sourceId })),
});
