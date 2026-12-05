// TML-TIMER (M03)
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { FocusSession } from '../src/models/FocusSession.js';
import { addDays, today } from '../src/services/dates.js';
import { auth } from './helpers.js';

const as = (method, url, user = 'U01') => request(app)[method](url).set(auth(user));
const make = async () => (await as('post', '/api/tasks').send({ title: 'Лаб', deadline: addDays(today(), 5), estimatedMinutes: 90 })).body.task;
const rewind = (id, minutes) => FocusSession.updateOne({ _id: id }, { startedAt: new Date(Date.now() - minutes * 60000) });

describe('TML-TIMER', () => {
  it('start 201, давхар start 409, stop 200 + оноо, давхар stop 409', async () => {
    const task = await make();
    const start = await as('post', '/api/focus-sessions').send({ taskId: task.id, plannedMinutes: 90 });
    expect(start.status).toBe(201);
    expect((await as('post', '/api/focus-sessions').send({ taskId: task.id })).status).toBe(409);
    const { id } = start.body.session;
    expect((await as('post', `/api/focus-sessions/${id}/stop`, 'U02')).status).toBe(403);
    await rewind(id, 54);
    const stop = await as('post', `/api/focus-sessions/${id}/stop`).send({});
    expect(stop.status).toBe(200);
    expect(stop.body.session).toMatchObject({ minutes: 54, focusPointsEarned: 54 });
    expect(stop.body.pointsEarned).toBe(59); // 54 + streak 5
    expect(stop.body.points).toBe(1309);
    expect((await as('post', `/api/focus-sessions/${id}/stop`)).status).toBe(409);
    expect((await as('get', `/api/tasks/${task.id}`)).body.task.actualMinutes).toBe(54);
    expect((await as('get', '/api/focus-sessions')).body.sessions).toHaveLength(1);
  });

  it('бусдын эсвэл байхгүй task 404; буруу хугацаа 422', async () => {
    const task = await make();
    expect((await as('post', '/api/focus-sessions', 'U02').send({ taskId: task.id })).status).toBe(404);
    expect((await as('post', '/api/focus-sessions').send({ taskId: task.id, plannedMinutes: 0 })).status).toBe(422);
  });
});
