// TML-RESCHED (M04)
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { addDays, today, weekday } from '../src/services/dates.js';
import { auth } from './helpers.js';

const as = (method, url, user = 'U01') => request(app)[method](url).set(auth(user));
const from = addDays(today(), 1);
const to = addDays(today(), 3);
const make = async () => {
  const { task } = (await as('post', '/api/tasks').send({ title: 'Лаб', deadline: addDays(today(), 9), estimatedMinutes: 90 })).body;
  return (await as('post', '/api/study-blocks').send({ taskId: task.id, start: `${from}T10:00:00Z`, end: `${from}T11:00:00Z` })).body.block;
};

describe('TML-RESCHED', () => {
  it('шилжүүлэх 200: block scheduled, task rescheduled', async () => {
    const block = await make();
    const res = await as('post', `/api/study-blocks/${block.id}/reschedule`).send({ date: to });
    expect(res.status).toBe(200);
    expect(res.body.block.start.slice(0, 10)).toBe(to);
    expect(res.body.block.status).toBe('scheduled');
    expect(res.body.task.status).toBe('rescheduled');
  });

  it('сул цаггүй өдөр 409, block хэвээр', async () => {
    const block = await make();
    await as('post', '/api/commitments').send({ title: 'Бүтэн өдөр', type: 'job', days: [weekday(to)], start: '00:00', end: '23:59' }).expect(201);
    expect((await as('post', `/api/study-blocks/${block.id}/reschedule`).send({ date: to })).status).toBe(409);
    expect((await as('get', '/api/study-blocks')).body.blocks[0].start).toBe(block.start);
  });

  it('бусдын block 403; буруу date 422; устгах 204', async () => {
    const block = await make();
    expect((await as('post', `/api/study-blocks/${block.id}/reschedule`, 'U02').send({ date: to })).status).toBe(403);
    expect((await as('post', `/api/study-blocks/${block.id}/reschedule`).send({ date: 'x' })).status).toBe(422);
    await as('delete', `/api/study-blocks/${block.id}`).expect(204);
  });
});
