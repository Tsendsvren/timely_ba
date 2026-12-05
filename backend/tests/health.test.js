import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

describe('L4-HEALTH — GET /api/health', () => {
  it('200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', service: 'timely-backend' });
  });

  it('олдохгүй зам 404 JSON буцаана', async () => {
    const res = await request(app).get('/api/baikhgui');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: 'Олдсонгүй' });
  });

  it('буруу JSON бие 400 буцаана', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('JSON буруу байна');
  });
});
