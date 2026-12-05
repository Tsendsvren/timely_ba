import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { MISSING, auth } from './helpers.js';

const deadline = () => new Date(Date.now() + 3 * 86400000).toISOString();

const createTask = async (user, title = 'Алгоритмын сорил') => {
  const res = await request(app)
    .post('/api/tasks')
    .set(auth(user))
    .send({ title, kind: 'quiz', deadline: deadline(), priority: 'med', estimatedMinutes: 60 });
  expect(res.status).toBe(201);
  return res.body.task;
};

const get = (id, user) => {
  const r = request(app).get(`/api/tasks/${id}`);
  if (user) r.set(auth(user));
  return r;
};

describe('L4-TASK-DETAIL — GET /api/tasks/:id', () => {
  it('өөрийн task-ыг 200-аар буцаана', async () => {
    const task = await createTask('U01');
    const res = await get(task.id, 'U01');
    expect(res.status).toBe(200);
    expect(res.body.task).toMatchObject({
      id: task.id,
      title: 'Алгоритмын сорил',
      kind: 'quiz',
      priority: 'med',
      estimatedMinutes: 60,
      status: 'pending',
    });
  });

  it('олон task-ын дундаас зөв id-тайг буцаана', async () => {
    await createTask('U01', 'Эхний');
    const second = await createTask('U01', 'Хоёр дахь');
    const res = await get(second.id, 'U01');
    expect(res.status).toBe(200);
    expect(res.body.task.title).toBe('Хоёр дахь');
  });

  it('байхгүй id үед 404', async () => {
    const res = await get(MISSING, 'U01');
    expect(res.status).toBe(404);
    expect(res.body.message).toBeDefined();
  });

  it('бусдын task үед 403', async () => {
    const task = await createTask('U01');
    const res = await get(task.id, 'U02');
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ message: 'Бусдын мэдээлэлд хандах эрхгүй' });
    expect(res.body.task).toBeUndefined(); // өгөгдөл алдагдахгүй
  });

  it('token байхгүй үед 401', async () => {
    const task = await createTask('U01');
    const res = await get(task.id, null);
    expect(res.status).toBe(401);
  });

  it('token байхгүй үед байхгүй id-д ч 404 биш 401 өгнө', async () => {
    const res = await get(MISSING, null);
    expect(res.status).toBe(401);
  });
});
