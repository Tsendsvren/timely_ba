// TML-TASK (M03): PATCH, DELETE
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { addDays, today } from '../src/services/dates.js';
import { MISSING, auth } from './helpers.js';

const as = (method, url, user = 'U01') => request(app)[method](url).set(auth(user));
const make = async () => (await as('post', '/api/tasks').send({ title: 'Лаб', deadline: addDays(today(), 5), estimatedMinutes: 90, priority: 'high' })).body.task;

describe('TML-TASK — PATCH/DELETE', () => {
  it('эзэмшигч засна 200; бусад 403; байхгүй 404', async () => {
    const task = await make();
    const res = await as('patch', `/api/tasks/${task.id}`).send({ title: 'Засагдсан', priority: 'low' });
    expect(res.status).toBe(200);
    expect(res.body.task).toMatchObject({ title: 'Засагдсан', priority: 'low', estimatedMinutes: 90 });
    expect((await as('patch', `/api/tasks/${task.id}`, 'U02').send({ title: 'x' })).status).toBe(403);
    expect((await as('patch', `/api/tasks/${MISSING}`).send({ title: 'x' })).status).toBe(404);
    expect((await as('patch', `/api/tasks/${task.id}`).send({ priority: 'x' })).status).toBe(422);
  });

  it('дуусгахад оноо нэг л удаа олгоно', async () => {
    const task = await make();
    const first = await as('patch', `/api/tasks/${task.id}`).send({ status: 'completed' });
    expect(first.body.pointsEarned).toBe(40); // high 30 + хугацаанаас өмнө 10
    await as('patch', `/api/tasks/${task.id}`).send({ status: 'pending' });
    expect((await as('patch', `/api/tasks/${task.id}`).send({ status: 'completed' })).body.pointsEarned).toBe(0);
    expect((await as('get', '/api/auth/me')).body.user.points).toBe(1290);
  });

  it('устгах 204, block нь хамт устна; бусад 403', async () => {
    const task = await make();
    const d = addDays(today(), 1);
    await as('post', '/api/study-blocks').send({ taskId: task.id, start: `${d}T10:00:00Z`, end: `${d}T11:00:00Z` }).expect(201);
    expect((await as('delete', `/api/tasks/${task.id}`, 'U02')).status).toBe(403);
    await as('delete', `/api/tasks/${task.id}`).expect(204);
    await as('get', `/api/tasks/${task.id}`).expect(404);
    expect((await as('get', '/api/study-blocks')).body.blocks).toEqual([]);
  });
});
