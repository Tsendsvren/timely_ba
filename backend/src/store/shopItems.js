import { registerStore } from './registry.js';

const initialItems = [
  {
    id: 'S01',
    name: 'Улаан малгай',
    type: 'clothes',
    pricePoints: 200,
    imageUrl: '/uploads/hat-red.png',
    isActive: true,
  },
  {
    id: 'S02',
    name: 'Нил ягаан өнгө',
    type: 'color',
    pricePoints: 150,
    imageUrl: '/uploads/color-purple.png',
    isActive: true,
  },
  {
    id: 'S03',
    name: 'Нарны шил',
    type: 'accessory',
    pricePoints: 300,
    imageUrl: '/uploads/glasses.png',
    isActive: true,
  },
  {
    id: 'S04',
    name: 'Ягаан өнгө',
    type: 'color',
    pricePoints: 150,
    imageUrl: '/uploads/color-pink.png',
    isActive: true,
  },
  {
    id: 'S05',
    name: 'Оюутны титэм',
    type: 'accessory',
    pricePoints: 1200,
    imageUrl: '/uploads/crown.png',
    isActive: true,
  },
  {
    id: 'S06',
    name: 'Ногоон өнгө',
    type: 'color',
    pricePoints: 150,
    imageUrl: '/uploads/color-green.png',
    isActive: true,
  },
  {
    id: 'S07',
    name: 'Цэнхэр малгай',
    type: 'clothes',
    pricePoints: 250,
    imageUrl: '/uploads/hat-blue.png',
    isActive: true,
  },
  {
    id: 'S08',
    name: 'Алтан малгай',
    type: 'clothes',
    pricePoints: 500,
    imageUrl: '/uploads/hat-gold.png',
    isActive: true,
  },
];

let items = [];
let ownedItemsByUser = new Map();

function resetShopItems() {
  items = initialItems.map((item) => ({ ...item }));
  ownedItemsByUser = new Map([['U01', new Set(['S01', 'S02'])]]);
}

registerStore(resetShopItems);
resetShopItems();

export const listActiveShopItems = (type) =>
  items.filter((item) => item.isActive && (!type || item.type === type));

export const isItemOwnedByUser = (userId, itemId) =>
  ownedItemsByUser.get(userId)?.has(itemId) ?? false;
