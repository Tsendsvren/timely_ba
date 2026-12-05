import { describe, it, expect } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { countUsers, findUserByEmail } from '../src/store/users.js';

const valid = { name: 'Болормаа', email: 'Bolormaa@must.edu.mn', password: 'Secret123' };
const signup = (body = valid) => request(app).post('/api/auth/signup').send(body);
const login = (body) => request(app).post('/api/auth/login').send(body);

describe('L4-AUTH — POST /api/auth/signup', () => {
  it('201: token + нийтийн user, passwordHash буцаахгүй', async () => {
    const res = await signup();
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ id: 'U01', name: 'Болормаа', email: 'bolormaa@must.edu.mn', role: 'member', points: 0 });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|Secret123/);
    expect(jwt.verify(res.body.token, 'test-secret')).toMatchObject({ sub: 'U01', role: 'member' });
  });

  it('нууц үг plain биш, bcrypt hash-ээр хадгалагдана', async () => {
    await signup();
    const stored = findUserByEmail('bolormaa@must.edu.mn');
    expect(stored.passwordHash).not.toBe('Secret123');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('409: бүртгэлтэй имэйл, шинэ record үүсэхгүй (том/жижиг үсэг үл хамаарна)', async () => {
    await signup();
    const res = await signup({ ...valid, email: 'BOLORMAA@must.edu.mn', name: 'Өөр хүн' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ message: 'Энэ имэйл бүртгэлтэй байна', field: 'email' });
    expect(countUsers()).toBe(1);
  });

  it.each([
    ['хоосон нэр', { ...valid, name: '   ' }, 'name'],
    ['1 тэмдэгттэй нэр', { ...valid, name: 'Б' }, 'name'],
    ['61 тэмдэгттэй нэр', { ...valid, name: 'a'.repeat(61) }, 'name'],
    ['буруу имэйл', { ...valid, email: 'buruu-email' }, 'email'],
    ['имэйл байхгүй', { name: 'Болормаа', password: 'Secret123' }, 'email'],
    ['богино нууц үг', { ...valid, password: '1234567' }, 'password'],
    ['нууц үг тоо төрөлтэй', { ...valid, password: 12345678 }, 'password'],
  ])('422: %s', async (_label, body, field) => {
    const res = await signup(body);
    expect(res.status).toBe(422);
    expect(res.body.field).toBe(field);
    expect(res.body.message).toEqual(expect.any(String));
    expect(countUsers()).toBe(0); // өгөгдөл нэмэгдээгүй
  });

  it('422: бие огт байхгүй', async () => {
    const res = await request(app).post('/api/auth/signup');
    expect(res.status).toBe(422);
    expect(countUsers()).toBe(0);
  });
});

describe('L4-AUTH — POST /api/auth/login', () => {
  it('200: зөв имэйл/нууц үг (имэйлийн үсгийн хэмжээ үл хамаарна)', async () => {
    await signup();
    const res = await login({ email: 'BOLORMAA@must.edu.mn', password: 'Secret123' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: 'U01', email: 'bolormaa@must.edu.mn' });
    expect(res.body.token).toEqual(expect.any(String));
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
  });

  it('401: буруу нууц үг, token олгохгүй', async () => {
    await signup();
    const res = await login({ email: valid.email, password: 'Wrong1234' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: 'Имэйл эсвэл нууц үг буруу' });
    expect(res.body.token).toBeUndefined();
  });

  it('401: бүртгэлгүй имэйл (буруу нууц үгтэй ижил хариу)', async () => {
    const res = await login({ email: 'nobody@must.edu.mn', password: 'Secret123' });
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ message: 'Имэйл эсвэл нууц үг буруу' });
  });

  it('422: буруу имэйл формат', async () => {
    const res = await login({ email: 'buruu', password: 'Secret123' });
    expect(res.status).toBe(422);
    expect(res.body).toEqual({ message: 'Имэйл хаяг буруу байна', field: 'email' });
  });

  it('422: нууц үг байхгүй', async () => {
    const res = await login({ email: valid.email });
    expect(res.status).toBe(422);
    expect(res.body.field).toBe('password');
  });
});
