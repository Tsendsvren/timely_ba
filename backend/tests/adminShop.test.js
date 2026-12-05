// TML-ADMIN, TML-SHOP (M05)
import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import app from '../src/app.js';
import { ITEM, auth } from './helpers.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timely-up-'));
process.env.UPLOAD_DIR = dir;
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const as = (method, url, user = 'U99') => request(app)[method](url).set(auth(user));
const item = { name: 'Шар малгай', type: 'clothes', pricePoints: 250, imageUrl: '/uploads/hat-yellow.png' };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const upload = (buf, user = 'U99') => as('post', '/api/uploads/image', user).attach('image', buf, 'a.png');

describe('TML-ADMIN', () => {
  it('админ нэмэх 201 → дэлгүүрт харагдана → засах → устгах', async () => {
    const created = await as('post', '/api/admin/shop/items').send(item);
    expect(created.status).toBe(201);
    const { id } = created.body.item;
    expect((await as('get', '/api/shop/items', 'U01')).body.items.some((i) => i.id === id)).toBe(true);
    expect((await as('post', '/api/admin/shop/items').send(item)).status).toBe(409);
    expect((await as('patch', `/api/admin/shop/items/${id}`).send({ pricePoints: 300 })).body.item.pricePoints).toBe(300);
    await as('delete', `/api/admin/shop/items/${id}`).expect(204);
  });

  it('pricePoints=0 422; member 403', async () => {
    expect((await as('post', '/api/admin/shop/items').send({ ...item, pricePoints: 0 })).status).toBe(422);
    expect((await as('post', '/api/admin/shop/items', 'U01').send(item)).status).toBe(403);
  });

  it('авсан бараа устгахад идэвхгүй болно', async () => {
    await as('delete', `/api/admin/shop/items/${ITEM.S01}`).expect(204);
    const all = (await as('get', '/api/admin/shop/items')).body.items;
    expect(all.find((i) => i.id === ITEM.S01).isActive).toBe(false);
  });

  it('upload: png 201; 3MB 413; зураг биш 422', async () => {
    const ok = await upload(PNG);
    expect(ok.status).toBe(201);
    await request(app).get(ok.body.url).expect(200);
    expect((await upload(Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]))).status).toBe(413);
    expect((await upload(Buffer.from('<script>'))).status).toBe(422);
  });
});

describe('TML-SHOP — buy', () => {
  const buy = (id, user = 'U01') => as('post', `/api/shop/items/${id}/buy`, user);
  it('200 оноо хасна; давхар 409; оноо хүрэхгүй 422', async () => {
    const res = await buy(ITEM.S03);
    expect(res.status).toBe(200);
    expect(res.body.points).toBe(950);
    expect((await buy(ITEM.S03)).status).toBe(409);
    expect((await buy(ITEM.S05)).status).toBe(422);
    expect((await buy(ITEM.S03, 'U02')).status).toBe(422);
  });

  it('зэрэг ирсэн хоёр хүсэлт нэг л удаа хасна', async () => {
    const results = await Promise.all([buy(ITEM.S04), buy(ITEM.S04)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});
