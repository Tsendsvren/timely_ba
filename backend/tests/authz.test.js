// TML-AUTH (M01) — Лаб 6: нэвтрээгүй 401, эрхгүй 403
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { ID, MISSING, auth } from './helpers.js';

const PROTECTED = [
  ['get', '/api/auth/me'], ['patch', '/api/auth/me'], ['put', '/api/auth/me/equipped'],
  ['get', '/api/tasks'], ['post', '/api/tasks'], ['get', `/api/tasks/${MISSING}`], ['patch', `/api/tasks/${MISSING}`], ['delete', `/api/tasks/${MISSING}`],
  ['get', '/api/commitments'], ['post', '/api/commitments'], ['patch', `/api/commitments/${MISSING}`], ['delete', `/api/commitments/${MISSING}`],
  ['get', '/api/lessons'], ['post', '/api/lessons'], ['put', `/api/lessons/${MISSING}`], ['delete', `/api/lessons/${MISSING}`],
  ['get', '/api/study-blocks'], ['get', '/api/study-blocks/suggestions'], ['post', '/api/study-blocks'], ['patch', `/api/study-blocks/${MISSING}`],
  ['post', `/api/study-blocks/${MISSING}/reschedule`], ['delete', `/api/study-blocks/${MISSING}`],
  ['get', '/api/planner'], ['post', '/api/planner/replan'], ['get', '/api/dashboard'],
  ['get', '/api/focus-sessions'], ['post', '/api/focus-sessions'], ['post', `/api/focus-sessions/${MISSING}/stop`],
  ['get', '/api/grades'], ['post', '/api/grades'], ['patch', `/api/grades/${MISSING}`], ['delete', `/api/grades/${MISSING}`], ['post', `/api/grades/${MISSING}/what-if`],
  ['get', '/api/semesters'], ['put', '/api/semesters/1'], ['delete', '/api/semesters/1'], ['get', '/api/gpa-goal'],
  ['get', '/api/shop/items'], ['post', `/api/shop/items/${MISSING}/buy`],
];
const ADMIN = [
  ['get', '/api/admin/shop/items'], ['post', '/api/admin/shop/items'], ['patch', `/api/admin/shop/items/${MISSING}`],
  ['delete', `/api/admin/shop/items/${MISSING}`], ['post', '/api/uploads/image'], ['get', '/api/admin/stats'],
];

describe('Лаб 6 — authentication', () => {
  it.each([...PROTECTED, ...ADMIN])('%s %s: token-гүй 401', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
  });

  it('x-user-id header дангаараа нэвтрүүлэхгүй', async () => {
    const res = await request(app).get('/api/tasks').set('x-user-id', ID.U01);
    expect(res.status).toBe(401);
  });

  it('өөр түлхүүрээр гарын үсэг зурсан token 401', async () => {
    const token = jwt.sign({ sub: ID.U01, role: 'admin' }, 'wrong-secret');
    const res = await request(app).get('/api/tasks').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
  });

  it('signup-ийн token-оор /me 200, passwordHash гарахгүй', async () => {
    const signup = await request(app).post('/api/auth/signup').send({ name: 'Шинэ', email: 'new@test.mn', password: 'Secret123', role: 'admin' });
    expect(signup.body.user.role).toBe('member'); // role-ийг body-оос авахгүй
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${signup.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('new@test.mn');
    expect(JSON.stringify(me.body)).not.toMatch(/passwordHash/);
  });
});

describe('Лаб 6 — role-based authorization', () => {
  it.each(ADMIN)('%s %s: member 403', async (method, url) => {
    const res = await request(app)[method](url).set(auth('U01'));
    expect(res.status).toBe(403);
  });

  it('token доторх role-д итгэхгүй, сангийн role-оор шийднэ', async () => {
    const token = jwt.sign({ sub: ID.U01, role: 'admin' }, 'test-secret');
    const res = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
