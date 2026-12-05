// TML-PLAN, TML-DASH (M02)
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { addDays, today, weekday } from '../src/services/dates.js';
import { auth } from './helpers.js';

const as = (method, url, user = 'U01') => request(app)[method](url).set(auth(user));
const date = addDays(today(), 2);
const makeTask = async (user = 'U01') =>
  (await as('post', '/api/tasks', user).send({ title: 'Лаб', deadline: addDays(today(), 10), estimatedMinutes: 90 })).body.task;
const slot = (taskId, start = '11:00', end = '12:30') => ({ taskId, start: `${date}T${start}:00Z`, end: `${date}T${end}:00Z` });

describe('TML-PLAN — study blocks', () => {
  it('201; давхцвал 409; бусдын task 404; end < start 422', async () => {
    const task = await makeTask();
    const created = await as('post', '/api/study-blocks').send(slot(task.id));
    expect(created.status).toBe(201);
    expect(created.body.block).toMatchObject({ taskId: task.id, status: 'scheduled' });
    expect((await as('post', '/api/study-blocks').send(slot(task.id, '12:00', '13:00'))).status).toBe(409);
    expect((await as('post', '/api/study-blocks', 'U02').send(slot(task.id, '15:00', '16:00'))).status).toBe(404);
    const bad = await as('post', '/api/study-blocks').send(slot(task.id, '13:00', '12:00'));
    expect(bad.status).toBe(422);
    expect(bad.body.field).toBe('end');
    expect((await as('get', '/api/study-blocks')).body.blocks).toHaveLength(1);
  });

  it('commitment-ийн цагт block товлохгүй', async () => {
    const task = await makeTask();
    await as('post', '/api/commitments').send({ title: 'Клуб', type: 'club', days: [weekday(date)], start: '11:00', end: '12:00' }).expect(201);
    expect((await as('post', '/api/study-blocks').send(slot(task.id))).status).toBe(409);
  });

  it('planner: 7 өдөр ба санал; буруу weekStart 422', async () => {
    await makeTask();
    const res = await as('get', '/api/planner');
    expect(res.status).toBe(200);
    expect(res.body.days).toHaveLength(7);
    expect(res.body.suggestions.length).toBeGreaterThan(0);
    expect((await as('get', '/api/planner?weekStart=abc')).status).toBe(422);
    expect((await as('post', '/api/planner/replan').send({})).body).toEqual({ created: 0, moved: 0 });
  });

  it('suggestions: estimatedMinutes буруу бол 422', async () => {
    expect((await as('get', '/api/study-blocks/suggestions?estimatedMinutes=0')).status).toBe(422);
    expect((await as('get', '/api/study-blocks/suggestions?estimatedMinutes=60')).status).toBe(200);
  });

  it('хичээлийн хуваарь: CRUD ба давхцал 409', async () => {
    const lesson = { title: 'Алгоритм', kind: 'lecture', room: 'А-1', days: [0, 2], start: '09:00', end: '10:30' };
    const created = await as('post', '/api/lessons').send(lesson);
    expect(created.status).toBe(201);
    expect(created.body.lessons).toHaveLength(2);
    expect((await as('post', '/api/lessons').send({ ...lesson, title: 'Өөр' })).status).toBe(409);
    const id = created.body.lessons[0].group;
    expect((await as('delete', `/api/lessons/${id}`, 'U02')).status).toBe(403);
    await as('put', `/api/lessons/${id}`).send({ ...lesson, days: [1] }).expect(200);
    await as('delete', `/api/lessons/${id}`).expect(204);
  });
});

describe('TML-DASH', () => {
  it('schedule цагаар эрэмбэлэгдэнэ; хоосон өдөр []; буруу date 422', async () => {
    const task = await makeTask();
    await as('post', '/api/study-blocks').send(slot(task.id, '15:00', '16:00'));
    await as('post', '/api/study-blocks').send(slot(task.id, '09:00', '10:00'));
    const res = await as('get', `/api/dashboard?date=${date}`);
    expect(res.status).toBe(200);
    expect(res.body.schedule.map((i) => i.start.slice(11, 16))).toEqual(['09:00', '15:00']);
    expect((await as('get', `/api/dashboard?date=${date}`, 'U02')).body.schedule).toEqual([]);
    expect((await as('get', '/api/dashboard?date=x')).status).toBe(422);
  });

  it('block-ийг дууссан гэж тэмдэглэх 200; бусдынх 403; буруу status 422', async () => {
    const task = await makeTask();
    const { block } = (await as('post', '/api/study-blocks').send(slot(task.id))).body;
    expect((await as('patch', `/api/study-blocks/${block.id}`, 'U02').send({ status: 'done' })).status).toBe(403);
    expect((await as('patch', `/api/study-blocks/${block.id}`).send({ status: 'x' })).status).toBe(422);
    expect((await as('patch', `/api/study-blocks/${block.id}`).send({ status: 'done' })).body.block.status).toBe('done');
  });
});
