// TML-PROFILE (M01)
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { ITEM, auth } from './helpers.js';

const patch = (body, user = 'U01') => request(app).patch('/api/auth/me').set(auth(user)).send(body);
const equip = (itemIds) => request(app).put('/api/auth/me/equipped').set(auth('U01')).send({ itemIds });
const me = () => request(app).get('/api/auth/me').set(auth('U01'));

describe('TML-PROFILE', () => {
  it('нэрээ засах 200', async () => {
    const res = await patch({ name: 'Шинэ нэр' });
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Шинэ нэр');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('бусдын имэйл рүү солих 409', async () => {
    expect((await patch({ email: 'u02@test.mn' })).status).toBe(409);
  });

  it('нууц үг солих: одоогийнх буруу бол 422', async () => {
    const signup = await request(app).post('/api/auth/signup').send({ name: 'Сүх', email: 's@test.mn', password: 'Secret123' });
    const bearer = { Authorization: `Bearer ${signup.body.token}` };
    const wrong = await request(app).patch('/api/auth/me').set(bearer).send({ currentPassword: 'x', newPassword: 'NewSecret456' });
    expect(wrong.status).toBe(422);
    expect(wrong.body.field).toBe('currentPassword');
    await request(app).patch('/api/auth/me').set(bearer).send({ currentPassword: 'Secret123', newPassword: 'NewSecret456' }).expect(200);
    await request(app).post('/api/auth/login').send({ email: 's@test.mn', password: 'NewSecret456' }).expect(200);
  });

  it('авсан зүйлээ өмсөнө; аваагүй зүйл 422 бөгөөд өөрчлөгдөхгүй', async () => {
    await equip([ITEM.S01]).expect(200);
    const res = await equip([ITEM.S05]);
    expect(res.status).toBe(422);
    expect((await me()).body.user.equippedItems).toEqual([ITEM.S01]);
  });
});
