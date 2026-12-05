// Тестийн тогтмол хэрэглэгчид: U01, U02 (member), U99 (admin)
import { User } from '../src/models/User.js';
import { ShopItem } from '../src/models/ShopItem.js';
import { SHOP_ITEMS } from '../src/seed.js';
import { signToken } from '../src/lib/token.js';

const oid = (n) => n.toString(16).padStart(24, '0');
export const ID = { U01: oid(0x01), U02: oid(0x02), U99: oid(0x99) };
export const ITEM = Object.fromEntries(SHOP_ITEMS.map((_, i) => [`S0${i + 1}`, oid(0x100 + i)]));
export const MISSING = oid(0xdead);

const roleOf = (key) => (key === 'U99' ? 'admin' : 'member');
export const auth = (key = 'U01') => ({ Authorization: `Bearer ${signToken({ id: ID[key], role: roleOf(key) })}` });

export async function seedBase() {
  await ShopItem.create(SHOP_ITEMS.map((item, i) => ({ ...item, _id: ITEM[`S0${i + 1}`] })));
  await User.create(Object.keys(ID).map((key) => ({
    _id: ID[key], name: `Тест ${key}`, email: `${key.toLowerCase()}@test.mn`, passwordHash: 'x', role: roleOf(key),
    points: key === 'U01' ? 1250 : 0,
    pointsLog: key === 'U01' ? [{ date: '2026-01-01', amount: 1250, reason: 'seed', key: 'seed' }] : [],
    ownedItems: key === 'U01' ? [ITEM.S01, ITEM.S02] : [],
  })));
}
