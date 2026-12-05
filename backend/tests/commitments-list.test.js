
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { ID, auth } from './helpers.js';
import { Commitment } from '../src/models/Commitment.js';

const insertCommitment = ({ userId, id, ...rest }) =>
  Commitment.create({ ...rest, user: ID[userId], recurringPattern: { daysOfWeek: [1] } });

describe('L4-COMMIT-LIST — GET /api/commitments', () => {
  it('x-user-id байхгүй үед 401 буцаана', async () => {
    const res = await request(app).get('/api/commitments');

    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('message');
  });

  it('өөрийн commitment-үүдийг л буцаана', async () => {
    await insertCommitment({
      id: 'C01',
      userId: 'U01',
      title: 'Англи хэл',
      type: 'habit',
      timeSlot: { start: '09:00', end: '10:00' }
    });

    await insertCommitment({
      id: 'C02',
      userId: 'U02',
      title: 'Гитар',
      type: 'habit',
      timeSlot: { start: '11:00', end: '12:00' }
    });

    const res = await request(app)
      .get('/api/commitments')
      .set(auth('U01'));

    expect(res.status).toBe(200);
    expect(res.body.commitments).toHaveLength(1);
    expect(res.body.commitments[0].title).toBe('Англи хэл');
    expect(res.body.commitments[0].userId).toBe(ID.U01);
  });

  it('өгөгдөл байхгүй үед хоосон массив буцаана', async () => {
    const res = await request(app)
      .get('/api/commitments')
      .set(auth('U01'));

    expect(res.status).toBe(200);
    expect(res.body.commitments).toEqual([]);
  });
});
