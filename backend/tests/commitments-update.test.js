// TML-COMMIT (M04): PATCH, DELETE
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { auth } from './helpers.js';

const as = (method, url, user = 'U01') => request(app)[method](url).set(auth(user));
const make = async () => (await as('post', '/api/commitments').send({
  title: 'Клуб', type: 'club', recurringPattern: { daysOfWeek: [0, 3] }, timeSlot: { start: '16:00', end: '18:00' },
})).body.commitment;

describe('TML-COMMIT — PATCH/DELETE', () => {
  it('цаг засах 200; end <= start 422 field=timeSlot.end', async () => {
    const c = await make();
    const ok = await as('patch', `/api/commitments/${c.id}`).send({ timeSlot: { start: '17:00', end: '19:00' } });
    expect(ok.status).toBe(200);
    expect(ok.body.commitment.timeSlot).toEqual({ start: '17:00', end: '19:00' });
    const bad = await as('patch', `/api/commitments/${c.id}`).send({ timeSlot: { end: '10:00' } });
    expect(bad.status).toBe(422);
    expect(bad.body.field).toBe('timeSlot.end');
  });

  it('бусдын commitment 403; эзэмшигч устгана 204', async () => {
    const c = await make();
    expect((await as('delete', `/api/commitments/${c.id}`, 'U02')).status).toBe(403);
    await as('delete', `/api/commitments/${c.id}`).expect(204);
    expect((await as('get', '/api/commitments')).body.commitments).toEqual([]);
  });
});
