
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { ID, auth } from './helpers.js';

const validCommitment = {
  title: 'Англи хэлний клуб',
  type: 'club',
  recurringPattern: { daysOfWeek: [0, 3] },
  timeSlot: {
    start: '14:00',
    end: '16:00'
  }
};

describe('L4-COMMIT-CREATE — POST /api/commitments', () => {

  it('зөв өгөгдөлтэй үед 201 буцааж хадгална', async () => {
    const created = await request(app)
      .post('/api/commitments')
      .set(auth('U01'))
      .send(validCommitment);

    expect(created.status).toBe(201);
    expect(created.body.commitment.id).toBeDefined();
    expect(created.body.commitment.title).toBe('Англи хэлний клуб');
    expect(created.body.commitment.userId).toBe(ID.U01);

    const list = await request(app)
      .get('/api/commitments')
      .set(auth('U01'));

    expect(list.status).toBe(200);
    expect(list.body.commitments).toHaveLength(1);
  });

  it('frontend хэлбэрийн commitment үүсгэнэ', async () => {
    const payload = {
      title: 'Бокс',
      type: 'job',
      days: [1, 3, 5],
      start: '18:00',
      end: '19:30'
    };

    const res = await request(app)
      .post('/api/commitments')
      .set(auth('U01'))
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.commitment).toMatchObject({
      userId: ID.U01,
      title: 'Бокс',
      type: 'job',
      days: [1, 3, 5],
      start: '18:00',
      end: '19:30'
    });

    const list = await request(app)
      .get('/api/commitments')
      .set(auth('U01'));

    expect(list.status).toBe(200);
    expect(list.body.commitments).toHaveLength(1);
  });

  it('days хоосон үед 422 бөгөөд өгөгдөл хадгалахгүй', async () => {
    const res = await request(app)
      .post('/api/commitments')
      .set(auth('U01'))
      .send({
        title: 'Бокс',
        type: 'habit',
        days: [],
        start: '18:00',
        end: '19:30'
      });

    expect(res.status).toBe(422);
    expect(res.body.field).toBe('days');

    const list = await request(app)
      .get('/api/commitments')
      .set(auth('U01'));

    expect(list.status).toBe(200);
    expect(list.body.commitments).toHaveLength(0);
  });

  it('token байхгүй үед 401 буцаана', async () => {
    const res = await request(app)
      .post('/api/commitments')
      .send(validCommitment);

    expect(res.status).toBe(401);
  });

  it('хоосон title үед 422 буцаана', async () => {
    const res = await request(app)
      .post('/api/commitments')
      .set(auth('U01'))
      .send({ ...validCommitment, title: '   ' });

    expect(res.status).toBe(422);
    expect(res.body.field).toBe('title');
  });

  it('буруу type үед 422 буцаана', async () => {
    const res = await request(app)
      .post('/api/commitments')
      .set(auth('U01'))
      .send({ ...validCommitment, type: 'invalid' });

    expect(res.status).toBe(422);
    expect(res.body.field).toBe('type');
  });

  it('дуусах цаг эхлэх цагаас өмнө үед 422 буцаана', async () => {
    const res = await request(app)
      .post('/api/commitments')
      .set(auth('U01'))
      .send({
        ...validCommitment,
        timeSlot: { start: '16:00', end: '14:00' }
      });

    expect(res.status).toBe(422);
    expect(res.body.field).toBe('timeSlot.end');

    const list = await request(app)
      .get('/api/commitments')
      .set(auth('U01'));

    expect(list.status).toBe(200);
    expect(list.body.commitments).toHaveLength(0);
  });

});
