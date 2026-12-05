import jwt from 'jsonwebtoken';
import { jwtSecret } from '../config.js';

export const signToken = (user) => jwt.sign({ sub: String(user.id), role: user.role }, jwtSecret(), { expiresIn: '7d' });
export const verifyToken = (token) => jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] });
