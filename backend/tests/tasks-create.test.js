import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { Task } from '../src/models/Task.js';
import { ID, auth } from './helpers.js';

const countTasks = () => Task.countDocuments();

const future = (days) => new Date(Date.now() + days * 86400000);
const day = (days) => future(days).toISOString().slice(0, 10);

const valid = () => ({
  title: 'Өгөгдлийн сангийн лаб 3',
  course: 'Өгөгдлийн сан',
  kind: 'lab',
  deadline: future(3).toISOString(),
  priority: 'high',
  estimatedMinutes: 90,
});

const post = (body, user = 'U01') => {
  const r = request(app).post('/api/tasks');
  if (user) r.set(auth(user));
  return r.send(body);
};

describe('L4-TASK-CREATE — POST /api/tasks', () => {
  it('зөв өгөгдөлд 201 + id-тай task буцааж, эзэмшигчийг тэмдэглэнэ', async () => {
    const res = await post(valid());
    expect(res.status).toBe(201);
    expect(res.body.task).toMatchObject({
      id: expect.stringMatching(/^[a-f\d]{24}$/),
      userId: ID.U01,
      title: 'Өгөгдлийн сангийн лаб 3',
      kind: 'lab',
      priority: 'high',
      estimatedMinutes: 90,
      actualMinutes: 0,
      status: 'pending',
    });
    expect(await countTasks()).toBe(1);
  });

  it('үүссэн task GET /api/tasks/:id-д харагдана', async () => {
    const created = await post(valid());
    const res = await request(app).get(`/api/tasks/${created.body.task.id}`).set(auth('U01'));
    expect(res.status).toBe(200);
    expect(res.body.task.title).toBe('Өгөгдлийн сангийн лаб 3');
  });

  it('frontend-ийн date (YYYY-MM-DD) deadline болон default утгыг хүлээн авна', async () => {
    const res = await post({ title: '  Бие даалт  ', deadline: day(5), estimatedMinutes: '60' });
    expect(res.status).toBe(201);
    expect(res.body.task).toMatchObject({
      title: 'Бие даалт', // trim хийгдсэн
      kind: 'assignment',
      priority: 'med',
      course: '',
      estimatedMinutes: 60, // string -> number
    });
  });

  it('task бүр өөр id авна', async () => {
    const a = await post(valid());
    const b = await post(valid());
    expect(a.body.task.id).not.toBe(b.body.task.id);
  });

  it('token байхгүй үед 401, task нэмэгдэхгүй', async () => {
    const res = await post(valid(), null);
    expect(res.status).toBe(401);
    expect(await countTasks()).toBe(0);
  });

  describe('буруу оролт → 422 { message, field }, record нэмэгдэхгүй', () => {
    const cases = [
      ['хоосон title', { title: '   ' }, 'title', 'Гарчиг заавал оруулна уу'],
      ['title байхгүй', { title: undefined }, 'title'],
      ['120-аас урт title', { title: 'а'.repeat(121) }, 'title'],
      ['title тоо', { title: 123 }, 'title'],
      ['буруу priority', { priority: 'urgent' }, 'priority'],
      ['буруу kind', { kind: 'homework' }, 'kind'],
      ['deadline байхгүй', { deadline: undefined }, 'deadline'],
      ['deadline хоосон', { deadline: '' }, 'deadline'],
      ['deadline текст биш', { deadline: 'маргааш' }, 'deadline'],
      ['байхгүй огноо (02-30)', { deadline: '2099-02-30' }, 'deadline'],
      ['өнгөрсөн deadline (өдөр)', { deadline: '2020-01-01' }, 'deadline'],
      ['өнгөрсөн deadline (datetime)', { deadline: '2020-01-01T10:00:00Z' }, 'deadline'],
      ['estimatedMinutes = 0', { estimatedMinutes: 0 }, 'estimatedMinutes'],
      ['estimatedMinutes > 1440', { estimatedMinutes: 1441 }, 'estimatedMinutes'],
      ['estimatedMinutes бутархай', { estimatedMinutes: 12.5 }, 'estimatedMinutes'],
      ['estimatedMinutes текст', { estimatedMinutes: 'олон' }, 'estimatedMinutes'],
      ['estimatedMinutes байхгүй', { estimatedMinutes: undefined }, 'estimatedMinutes'],
      ['80-аас урт course', { course: 'а'.repeat(81) }, 'course'],
      ['500-аас урт notes', { notes: 'а'.repeat(501) }, 'notes'],
    ];

    it.each(cases)('%s', async (_name, patch, field, message) => {
      const res = await post({ ...valid(), ...patch });
      expect(res.status).toBe(422);
      expect(res.body.field).toBe(field);
      expect(typeof res.body.message).toBe('string');
      if (message) expect(res.body.message).toBe(message);
      expect(await countTasks()).toBe(0);
    });
  });

  it('body массив/хоосон үед 422 (500 биш)', async () => {
    const res = await request(app).post('/api/tasks').set(auth('U01')).send([]);
    expect(res.status).toBe(422);
    expect(await countTasks()).toBe(0);
  });

  it('буруу JSON бие 400', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set(auth('U01'))
      .set('Content-Type', 'application/json')
      .send('{"title":');
    expect(res.status).toBe(400);
  });
});
