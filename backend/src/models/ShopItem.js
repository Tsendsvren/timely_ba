// TML-SHOP, TML-ADMIN (M05)
import { Schema, model, ref, options } from './base.js';

export const ITEM_TYPES = ['clothes', 'color', 'accessory'];

const schema = new Schema({
  name: { type: String, required: true, unique: true, trim: true, minlength: 2, maxlength: 60 },
  type: { type: String, enum: ITEM_TYPES, required: true },
  pricePoints: { type: Number, required: true, min: 1 },
  imageUrl: { type: String, required: true },
  look: { type: Schema.Types.Mixed, default: {} }, // аватар зурах өнгө/хэрэгсэл
  isActive: { type: Boolean, default: true },
  createdBy: ref('User', false),
}, { ...options, minimize: false });
schema.index({ createdAt: 1 });

export const ShopItem = model('ShopItem', schema);

export const serializeItem = (item, user) => ({
  id: item.id, name: item.name, type: item.type, pricePoints: item.pricePoints,
  imageUrl: item.imageUrl, look: item.look || {}, isActive: item.isActive,
  owned: Boolean(user?.ownedItems.some((id) => String(id) === item.id)),
});
