// L4-TASK-LIST (M02 — B242270134): GET /api/tasks
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { insertTask } from '../src/store/tasks.js';

const seed = () => {
  insertTask({ id: 'T01', userId: 'U01', title: 'Өгөгдлийн сангийн лаб 3', course: 'Өгөгдлийн сан', kind: 'lab', deadline: '2026-10-23T23:59:00Z', priority: 'high', estimatedMinutes: 90 });
  insertTask({ id: 'T02', userId: 'U01', title: 'Веб бие даалт', deadline: '2026-10-20T12:00:00Z', estimatedMinutes: 120, status: 'completed' });
  insertTask({ id: 'T03', userId: 'U01', title: 'Математик сорил', kind: 'quiz', deadline: '2026-10-28T09:00:00Z', estimatedMinutes: 45 });
  insertTask({ id: 'T04', userId: 'U02', title: 'Бусдын даалгавар', deadline: '2026-10-21T10:00:00Z', estimatedMinutes: 30 });
};

const get = (query = '', user = 'U01') => {
  const r = request(app).get(`/api/tasks${query}`);
  return user ? r.set('x-user-id', user) : r;
};

describe('L4-TASK-LIST — GET /api/tasks', () => {
  beforeEach(seed);

  describe('амжилттай (200)', () => {
    it('зөвхөн өөрийн task-уудыг deadline-аар эрэмбэлж буцаана', async () => {
      const res = await get();
      expect(res.status).toBe(200);
      expect(res.body.tasks.map((t) => t.id)).toEqual(['T02', 'T01', 'T03']);
      expect(res.body.tasks.every((t) => t.userId === 'U01')).toBe(true);
      expect(res.body).toMatchObject({ page: 1, limit: 20, total: 3 });
    });

    it('task бүр гэрээнд заасан талбартай, default утга бөглөгдсөн', async () => {
      const res = await get();
      const t02 = res.body.tasks.find((t) => t.id === 'T02');
      expect(t02).toMatchObject({ title: 'Веб бие даалт', kind: 'assignment', priority: 'med', actualMinutes: 0, status: 'completed' });
    });

    it('өөр хэрэглэгч зөвхөн өөрийнхөө task-ыг харна', async () => {
      const res = await get('', 'U02');
      expect(res.status).toBe(200);
      expect(res.body.tasks.map((t) => t.id)).toEqual(['T04']);
    });

    it('task-гүй хэрэглэгчид хоосон массив', async () => {
      const res = await get('', 'U99');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ tasks: [], page: 1, limit: 20, total: 0 });
    });

    it('?status=pending шүүлт (Focus Timer ашиглана)', async () => {
      const res = await get('?status=pending');
      expect(res.status).toBe(200);
      expect(res.body.tasks.map((t) => t.id)).toEqual(['T01', 'T03']);
      expect(res.body.total).toBe(2);
    });

    it('?from&to огнооны хүрээгээр шүүнэ (to өдрийг бүхэлд нь оруулна)', async () => {
      const res = await get('?from=2026-10-21&to=2026-10-23');
      expect(res.status).toBe(200);
      expect(res.body.tasks.map((t) => t.id)).toEqual(['T01']);
    });

    it('?page&limit хуудаслалт', async () => {
      const p1 = await get('?limit=2&page=1');
      const p2 = await get('?limit=2&page=2');
      expect(p1.body.tasks.map((t) => t.id)).toEqual(['T02', 'T01']);
      expect(p2.body.tasks.map((t) => t.id)).toEqual(['T03']);
      expect(p2.body).toMatchObject({ page: 2, limit: 2, total: 3 });
    });
  });

  describe('алдаа', () => {
    it('x-user-id header байхгүй -> 401', async () => {
      const res = await get('', null);
      expect(res.status).toBe(401);
      expect(res.body).toEqual({ message: 'Нэвтрээгүй байна' });
    });

    it('хоосон x-user-id -> 401', async () => {
      const res = await get('', '   ');
      expect(res.status).toBe(401);
    });

    it.each([
      ['?status=done', 'status'],
      ['?status=', 'status'],
      ['?page=0', 'page'],
      ['?page=-1', 'page'],
      ['?page=abc', 'page'],
      ['?page=1.5', 'page'],
      ['?limit=0', 'limit'],
      ['?limit=101', 'limit'],
      ['?from=2026-13-01', 'from'],
      ['?to=yesterday', 'to'],
      ['?from=2026-10-25&to=2026-10-20', 'to'],
      ['?status=pending&status=completed', 'status'],
      ['?sort=title', 'sort'],
    ])('буруу query %s -> 422 field=%s', async (query, field) => {
      const res = await get(query);
      expect(res.status).toBe(422);
      expect(res.body.field).toBe(field);
      expect(typeof res.body.message).toBe('string');
    });

    it('буруу query өгөгдлийг өөрчлөхгүй (дараагийн хүсэлт хэвийн)', async () => {
      await get('?status=done');
      const res = await get();
      expect(res.body.total).toBe(3);
    });
  });
});
