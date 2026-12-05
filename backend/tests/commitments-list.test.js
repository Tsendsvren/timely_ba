
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { insertCommitment } from '../src/store/commitments.js';

describe('L4-COMMIT-LIST — GET /api/commitments', () => {
  it('x-user-id байхгүй үед 401 буцаана', async () => {
    const res = await request(app).get('/api/commitments');

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('өөрийн commitment-үүдийг л буцаана', async () => {
    insertCommitment({
      id: 'C01',
      userId: 'U01',
      title: 'Англи хэл',
      type: 'habit',
      timeSlot: { start: '09:00', end: '10:00' }
    });

    insertCommitment({
      id: 'C02',
      userId: 'U02',
      title: 'Гитар',
      type: 'habit',
      timeSlot: { start: '11:00', end: '12:00' }
    });

    const res = await request(app)
      .get('/api/commitments')
      .set('x-user-id', 'U01');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('Англи хэл');
    expect(res.body[0].userId).toBe('U01');
  });

  it('өгөгдөл байхгүй үед хоосон массив буцаана', async () => {
    const res = await request(app)
      .get('/api/commitments')
      .set('x-user-id', 'U01');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
