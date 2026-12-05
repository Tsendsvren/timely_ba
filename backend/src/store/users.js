import { registerStore } from './registry.js';

let users = new Map(); // id -> user
let seq = 0;

registerStore(() => { users = new Map(); seq = 0; });

export const nextUserId = () => `U${String(++seq).padStart(2, '0')}`;
export const findUserByEmail = (email) => [...users.values()].find((u) => u.email === email) || null;
export const findUserById = (id) => users.get(id) || null;
export const insertUser = (user) => { users.set(user.id, user); return user; };
export const countUsers = () => users.size;

/** API response-д буцаах нийтийн хэлбэр — passwordHash хэзээ ч гарахгүй. */
export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, points: u.points });
